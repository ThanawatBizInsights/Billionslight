/**
 * Electrical scenario → energy-flow state.
 *
 * This is the single source of truth for WHAT the visualisation shows. It is a
 * simplified EDUCATIONAL model (power balance at one instant). It is not a
 * design tool and does not represent installation or wiring instructions.
 *
 * Encoded rules (see docs/electrical-accuracy.md):
 *  - Grid-tied inverters stop exporting/supplying during a grid outage
 *    (anti-islanding protection). Sunlight on the panels does not change this.
 *  - A hybrid inverter supplies backup ONLY when a backup output is
 *    configured, the system is isolated from the grid, and the loads are on
 *    the backup circuit. Only those backup loads are supplied — not the whole
 *    house — and only within inverter/battery power limits.
 *  - When solar is insufficient and the grid is available, the house imports.
 *  - Export only if exportPermitted (depends on equipment configuration and
 *    utility requirements — never assumed).
 *  - kW (power) and kWh (energy) are separate quantities.
 *  - Battery (hybrid): charge only from PV surplus, below maxSoc, within maxChargeKw; discharge only in
 *    "self-use" mode, above minSoc, within maxDischargeKw and the inverter limit. Never both at once.
 *    At the reserve the battery simply stops (normal state, not a fault); the grid covers the rest.
 */
import type { z } from "zod";
import type { ElectricalScenario as ParsedScenario } from "../../schemas/episode";
import type { ElectricalScenario as ScenarioSchema } from "../../schemas/episode";
import { simulateArray } from "./pv-array";

/** Battery as authored (new limits optional); see batteryParams for the defaults. */
export type BatteryInput = NonNullable<z.input<typeof ScenarioSchema>["battery"]>;
/** A scenario as the engine accepts it: parsed, or hand-written with the older battery shape. */
export type ElectricalScenario = Omit<ParsedScenario, "battery"> & { battery: BatteryInput };

export interface BatteryParams {
  present: boolean;
  capacityKwh: number;
  stateOfCharge: number;
  maxChargeKw: number;
  maxDischargeKw: number;
  minSoc: number;
  maxSoc: number;
  chargeEfficiency: number;
  dischargeEfficiency: number;
  mode: "self-use" | "charge-only";
}

/** Battery parameters with defaults that reproduce the earlier behaviour (reserve 20 %, one power limit). */
export function batteryParams(b: BatteryInput | undefined): BatteryParams {
  const p = b?.maxPowerKw ?? 5;
  return {
    present: b?.present ?? false,
    capacityKwh: b?.capacityKwh ?? 10,
    stateOfCharge: b?.stateOfCharge ?? 0.8,
    maxChargeKw: b?.maxChargeKw ?? p,
    maxDischargeKw: b?.maxDischargeKw ?? p,
    minSoc: b?.minSoc ?? 0.2,
    maxSoc: b?.maxSoc ?? 1,
    chargeEfficiency: b?.chargeEfficiency ?? 0.95,
    dischargeEfficiency: b?.dischargeEfficiency ?? 0.95,
    mode: b?.mode ?? "self-use",
  };
}

/** Tolerance for SOC comparisons (simulated SOC is clamped exactly to the limits). */
const SOC_EPS = 1e-6;

export type FlowId =
  | "pv-to-inverter"
  | "inverter-to-house"
  | "inverter-to-backup"
  | "grid-to-house"
  | "inverter-to-grid"
  | "inverter-to-battery"
  | "battery-to-inverter";

export type EnergyKind = "solar" | "grid" | "battery" | "load";

export interface Flow {
  id: FlowId;
  active: boolean;
  /** Power in kW (illustrative). */
  kw: number;
  kind: EnergyKind;
}

export type InverterMode = "off" | "grid-tied" | "backup" | "standby" | "fault";

export interface EnergyState {
  flows: Record<FlowId, Flow>;
  pvAvailableKw: number;
  pvUsedKw: number;
  inverterMode: InverterMode;
  gridConnected: boolean;
  /** Whole-house loads (lights, AC …) are powered. */
  houseLoadsPowered: boolean;
  /** Loads on the backup circuit are powered. */
  backupLoadsPowered: boolean;
  unservedLoadKw: number;
  warnings: string[];
  // ---- extended outputs (EP004; additive) ----
  /** Utility power is present (connected or restoring). */
  gridAvailable: boolean;
  /** The system is isolated from the utility grid and runs on its own backup output. */
  gridIsolated: boolean;
  /** Demand the household asks for right now (kW) and what is actually supplied. */
  requestedDemandKw: number;
  servedDemandKw: number;
  /** Unserved demand on the backup circuit (essential) and on the other circuits (non-essential). */
  unservedEssentialKw: number;
  unservedNonEssentialKw: number;
  /** PV that was available but not used (no load, battery full, export not permitted). */
  pvCurtailedKw: number;
  /**
   * Net power at the grid connection point (where a CT / smart meter measures), kW: + = import from the utility,
   * − = export to the utility, 0 = balanced (zero export holds this at or above 0).
   */
  gridPointKw: number;
  /** Effective backup output limit (kW). */
  backupLimitKw: number;
  backupStatus: BackupStatus;
}

export type BackupStatus =
  | "grid-normal"
  | "grid-checking"
  | "not-backup-capable"
  | "backup-active"
  | "overload"
  | "overload-recovering"
  | "reserve-reached"
  | "insufficient"
  | "off";

export interface BackupParams {
  maxOutputKw: number;
  reserveSoc: number;
  wiring: "essential" | "whole-house";
  pvWithoutBattery: boolean;
  tripped: boolean;
}

/** Legacy backup discharge floor (the engine stopped at 5 % before reserveSoc existed). */
export const LEGACY_BACKUP_FLOOR = 0.05;

export function backupParams(s: Pick<ElectricalScenario, "backup" | "inverterRatedKw">): BackupParams {
  const b = s.backup as ElectricalScenario["backup"] | undefined;
  return {
    maxOutputKw: Math.min(s.inverterRatedKw, b?.maxOutputKw ?? s.inverterRatedKw),
    reserveSoc: b?.reserveSoc ?? LEGACY_BACKUP_FLOOR,
    wiring: b?.wiring ?? "essential",
    pvWithoutBattery: b?.pvWithoutBattery ?? true,
    tripped: b?.tripped ?? false,
  };
}

const ALL_FLOWS: [FlowId, EnergyKind][] = [
  ["pv-to-inverter", "solar"],
  ["inverter-to-house", "solar"],
  ["inverter-to-backup", "solar"],
  ["grid-to-house", "grid"],
  ["inverter-to-grid", "solar"],
  ["inverter-to-battery", "solar"],
  ["battery-to-inverter", "battery"],
];

const round = (v: number) => Math.round(v * 100) / 100;

export function deriveEnergyState(s: ElectricalScenario): EnergyState {
  const flows = Object.fromEntries(ALL_FLOWS.map(([id, kind]) => [id, { id, kind, active: false, kw: 0 }])) as Record<FlowId, Flow>;
  const set = (id: FlowId, kw: number, kind?: EnergyKind) => {
    const f = flows[id];
    f.kw = round(Math.max(0, kw));
    f.active = f.kw > 0.005;
    if (kind) f.kind = kind;
  };
  const warnings: string[] = [];
  const gridConnected = s.gridStatus === "connected";
  const battery = batteryParams(s.battery);
  const hasBattery = s.inverterType === "hybrid" && battery.present;
  const pvAvailableKw =
    s.inverterType === "none" ? 0 : s.pvArray ? simulateArray(s.pvArray, s.solarIrradiance).acW / 1000 : Math.min(s.pvRatedKw * s.solarIrradiance, s.pvRatedKw);
  const inv = s.inverterRatedKw;

  const bk = backupParams(s);
  const gridAvailable = s.gridStatus !== "outage";
  const essentialKw = Math.min(s.backupLoadKw, s.householdLoadKw);
  const base0: Omit<EnergyState, "flows"> = {
    pvAvailableKw: round(pvAvailableKw),
    pvUsedKw: 0,
    inverterMode: "off",
    gridConnected,
    houseLoadsPowered: false,
    backupLoadsPowered: false,
    unservedLoadKw: 0,
    warnings,
    gridAvailable,
    gridIsolated: false,
    requestedDemandKw: round(s.householdLoadKw),
    servedDemandKw: 0,
    unservedEssentialKw: round(essentialKw),
    unservedNonEssentialKw: round(s.householdLoadKw - essentialKw),
    pvCurtailedKw: 0,
    gridPointKw: 0,
    backupLimitKw: round(bk.maxOutputKw),
    backupStatus: "off",
  };
  const base = base0;
  if (s.gridStatus === "restoring") warnings.push("grid-restoring");
  /** Fills the extended outputs from the legacy result (single place, so every branch stays consistent). */
  const finish = (r: EnergyState): EnergyState => {
    const pvCurtailedKw = round(Math.max(0, pvAvailableKw - r.pvUsedKw));
    r = { ...r, gridPointKw: round(r.flows["grid-to-house"].kw - r.flows["inverter-to-grid"].kw) };
    if (r.houseLoadsPowered) return { ...r, servedDemandKw: round(s.householdLoadKw), unservedEssentialKw: 0, unservedNonEssentialKw: 0, pvCurtailedKw };
    if (r.backupLoadsPowered) return { ...r, servedDemandKw: round(essentialKw), unservedEssentialKw: 0, unservedNonEssentialKw: round(s.householdLoadKw - essentialKw), pvCurtailedKw };
    return { ...r, pvCurtailedKw };
  };

  // ---- fault ---------------------------------------------------------------
  if (s.inverterType !== "none" && s.inverterFault) {
    warnings.push("inverter-fault");
    if (gridConnected) set("grid-to-house", s.householdLoadKw);
    return finish({ ...base, flows, inverterMode: "fault", houseLoadsPowered: gridConnected, backupLoadsPowered: gridConnected, unservedLoadKw: gridConnected ? 0 : round(s.householdLoadKw), backupStatus: gridConnected ? "grid-normal" : "off" });
  }

  // ---- grid available ------------------------------------------------------
  if (gridConnected) {
    let mode: InverterMode = s.inverterType === "none" ? "off" : "grid-tied";
    const solarToHouse = Math.min(pvAvailableKw, inv, s.householdLoadKw);
    let surplus = Math.min(pvAvailableKw, inv) - solarToHouse;
    let batteryCharge = 0;
    let batteryDischarge = 0;
    if (hasBattery && surplus > 0) {
      if (battery.stateOfCharge < battery.maxSoc - SOC_EPS) {
        batteryCharge = Math.min(surplus, battery.maxChargeKw);
        surplus -= batteryCharge;
      } else warnings.push("battery-full");
    }
    const remaining = s.householdLoadKw - solarToHouse;
    // a shortfall only exists when there is no PV surplus, so charge and discharge never coincide
    if (hasBattery && remaining > 0 && batteryCharge === 0) {
      if (battery.mode !== "self-use") warnings.push("battery-discharge-disabled");
      else if (battery.stateOfCharge <= battery.minSoc + SOC_EPS) warnings.push("battery-reserve-reached");
      else batteryDischarge = Math.min(remaining, battery.maxDischargeKw, inv - solarToHouse);
    }
    const gridImport = s.householdLoadKw - solarToHouse - batteryDischarge;
    // export only when permitted, and never above a configured export limit at the grid connection point
    const exportKw = s.exportPermitted ? Math.min(surplus, s.exportLimitKw ?? Infinity) : 0;
    if (!s.exportPermitted && surplus > 0.05) warnings.push("pv-curtailed-no-export");
    if (s.exportPermitted && surplus - exportKw > 0.05) warnings.push("export-limited");

    const pvUsed = solarToHouse + batteryCharge + exportKw;
    set("pv-to-inverter", pvUsed);
    set("inverter-to-house", solarToHouse + batteryDischarge, solarToHouse > 0 ? "solar" : "battery");
    set("grid-to-house", gridImport);
    set("inverter-to-grid", exportKw);
    set("inverter-to-battery", batteryCharge);
    set("battery-to-inverter", batteryDischarge);
    if (s.inverterType !== "none" && pvUsed <= 0.005 && batteryDischarge <= 0) mode = "standby";
    return finish({ ...base, flows, pvUsedKw: round(pvUsed), inverterMode: mode, houseLoadsPowered: true, backupLoadsPowered: true, backupStatus: "grid-normal" });
  }

  // ---- grid outage ---------------------------------------------------------
  if (s.inverterType === "none") {
    return finish({ ...base, flows, unservedLoadKw: round(s.householdLoadKw), backupStatus: gridAvailable ? "grid-checking" : "not-backup-capable" });
  }
  if (s.inverterType === "grid-tied") {
    // Anti-islanding: the inverter disconnects and stops supplying power.
    warnings.push("anti-islanding-shutdown");
    return finish({ ...base, flows, inverterMode: "off", unservedLoadKw: round(s.householdLoadKw), backupStatus: gridAvailable ? "grid-checking" : "not-backup-capable" });
  }

  // hybrid
  const b = s.backup;
  const backupReady = b.backupOutputConfigured && b.gridIsolationDevice && b.loadsOnBackupCircuit;
  if (!backupReady) {
    warnings.push("hybrid-without-backup-configuration");
    return finish({ ...base, flows, inverterMode: "off", unservedLoadKw: round(s.householdLoadKw), backupStatus: "not-backup-capable" });
  }
  // isolated from the utility: nothing is ever sent towards the grid while it is down or being checked
  const isolated = { ...base, gridIsolated: true };
  const atReserve = hasBattery && battery.stateOfCharge <= bk.reserveSoc + SOC_EPS;
  const depleted = hasBattery && battery.stateOfCharge <= LEGACY_BACKUP_FLOOR;
  if (depleted) warnings.push("battery-depleted");
  else if (atReserve) warnings.push("backup-reserve-reached");
  const batteryUsable = hasBattery && !atReserve && !depleted;
  const batteryAvail = batteryUsable ? battery.maxDischargeKw : 0;
  const wholeHouse = bk.wiring === "whole-house";
  const demand = wholeHouse ? s.householdLoadKw : s.backupLoadKw;
  const nonBackupKw = wholeHouse ? 0 : Math.max(0, s.householdLoadKw - s.backupLoadKw);
  const off = (st: BackupStatus, mode: InverterMode = "standby", extra: Partial<EnergyState> = {}) => {
    // grid back but not yet reconnected: the system is waiting for the grid check, not for the battery
    const status: BackupStatus = gridAvailable && (st === "reserve-reached" || st === "insufficient") ? "grid-checking" : st;
    const charge = mode !== "fault" && hasBattery && battery.stateOfCharge < battery.maxSoc - SOC_EPS ? Math.max(0, Math.min(pvAvailableKw, battery.maxChargeKw, inv)) : 0;
    set("pv-to-inverter", charge);
    set("inverter-to-battery", charge);
    return finish({ ...isolated, flows, inverterMode: charge > 0 ? "backup" : mode, pvUsedKw: round(charge), unservedLoadKw: round(s.householdLoadKw), unservedEssentialKw: round(wholeHouse ? s.householdLoadKw : essentialKw), unservedNonEssentialKw: round(nonBackupKw), backupStatus: status, ...extra });
  };
  // Overload: demand above the configured backup output limit → the backup output stops (protection);
  // no partial supply is shown. A latched trip keeps it off until the recovery conditions are met.
  if (demand > bk.maxOutputKw + 0.005) {
    warnings.push("inverter-overload");
    return off("overload", "fault");
  }
  if (bk.tripped) {
    warnings.push("backup-overload-recovering");
    return off("overload-recovering", "fault");
  }
  if (!batteryUsable && !bk.pvWithoutBattery) {
    if (demand > 0) warnings.push("backup-capacity-insufficient");
    return off(atReserve ? "reserve-reached" : "insufficient");
  }
  const supplyLimit = Math.min(bk.maxOutputKw, pvAvailableKw + batteryAvail);
  // Not enough PV + battery power for the backup circuit → the output cannot be
  // sustained; it is shown as off rather than as a partial, contradictory flow.
  const sufficient = demand > 0 && supplyLimit >= demand - 0.005;
  if (!sufficient && demand > 0) {
    // at the reserve the stop is a normal, configured state, not a capacity fault
    if (!atReserve || depleted) warnings.push("backup-capacity-insufficient");
    return off(atReserve && !depleted ? "reserve-reached" : "insufficient");
  }
  const served = sufficient ? demand : 0;
  const solarToBackup = Math.min(pvAvailableKw, served);
  const fromBattery = served - solarToBackup;
  const charge = hasBattery && battery.stateOfCharge < battery.maxSoc - SOC_EPS ? Math.max(0, Math.min(pvAvailableKw - solarToBackup, battery.maxChargeKw, inv - served)) : 0;
  const backupPowered = sufficient;

  set("pv-to-inverter", solarToBackup + charge);
  set(wholeHouse ? "inverter-to-house" : "inverter-to-backup", served, solarToBackup > 0 ? "solar" : "battery");
  set("battery-to-inverter", fromBattery);
  set("inverter-to-battery", charge);
  return finish({
    ...isolated,
    flows,
    pvUsedKw: round(solarToBackup + charge),
    inverterMode: served > 0 || charge > 0 ? "backup" : "standby",
    houseLoadsPowered: wholeHouse && backupPowered,
    backupLoadsPowered: backupPowered,
    // Non-backup household circuits remain unpowered during the outage.
    unservedLoadKw: round(nonBackupKw + (demand - served)),
    backupStatus: backupPowered ? "backup-active" : "off",
  });
}
