/**
 * EP004 engine extensions (generic): backup output limit, reserve, overload trip + recovery, essential vs
 * whole-house wiring, PV-only backup, grid restoring + reconnection delay, served / unserved demand, curtailment.
 */
import { describe, expect, it } from "vitest";
import { deriveEnergyState, type ElectricalScenario } from "../src/engine/energy-flow/scenario";
import { deriveFlowLinks } from "../src/engine/energy-flow/links";
import { reconnectRemainingMinutes, resolveGridReconnect, resolveOverloadRecovery } from "../src/engine/energy-flow/transitions";
import { prepareScene } from "../src/engine/scene/anchors";
import { simulateBattery } from "../src/engine/energy-flow/soc";
import { Scene } from "../src/schemas/episode";

const BACKUP = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2 };
const sys = (o: { grid?: ElectricalScenario["gridStatus"]; pv: number; house: number; backupKw?: number; soc: number; backup?: Partial<ElectricalScenario["backup"]>; reconnect?: number }): ElectricalScenario => ({
  inverterType: "hybrid",
  gridStatus: o.grid ?? "outage",
  solarIrradiance: o.pv / 5,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: o.house,
  backupLoadKw: o.backupKw ?? 1,
  exportPermitted: false,
  inverterFault: false,
  battery: { present: true, capacityKwh: 10, stateOfCharge: o.soc, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" },
  backup: { ...BACKUP, ...o.backup } as ElectricalScenario["backup"],
  ...(o.reconnect !== undefined ? { reconnectDelayMinutes: o.reconnect } : {}),
});
const f = (s: ElectricalScenario) => {
  const st = deriveEnergyState(s);
  const x = st.flows;
  return { st, pv: x["pv-to-inverter"].kw, backup: x["inverter-to-backup"].kw, house: x["inverter-to-house"].kw, charge: x["inverter-to-battery"].kw, discharge: x["battery-to-inverter"].kw, imp: x["grid-to-house"].kw, exp: x["inverter-to-grid"].kw };
};

describe("normal operation and outage", () => {
  it("S02 normal: PV 3, house 4 → battery 1, grid 0, nothing curtailed", () => {
    const r = f(sys({ grid: "connected", pv: 3, house: 4, soc: 0.5 }));
    expect(r).toMatchObject({ pv: 3, discharge: 1, imp: 0, exp: 0 });
    expect(r.st).toMatchObject({ backupStatus: "grid-normal", gridIsolated: false, servedDemandKw: 4, pvCurtailedKw: 0 });
  });
  it("outage detected: hybrid isolates; anti-islanding → no power ever towards the grid", () => {
    const r = f(sys({ pv: 3, house: 4, soc: 0.5 }));
    expect(r.imp).toBe(0);
    expect(r.exp).toBe(0);
    expect(r.st).toMatchObject({ gridConnected: false, gridAvailable: false, gridIsolated: true, backupStatus: "backup-active" });
    const links = deriveFlowLinks(r.st, sys({ pv: 3, house: 4, soc: 0.5 }));
    expect(links.grid).toMatchObject({ active: false, warning: true, category: "inactive" });
  });
  it("grid-tied inverter in an outage: anti-islanding shutdown, not backup capable", () => {
    const st = deriveEnergyState({ ...sys({ pv: 4, house: 2, soc: 0.5 }), inverterType: "grid-tied" });
    expect(st).toMatchObject({ inverterMode: "off", backupStatus: "not-backup-capable", servedDemandKw: 0 });
    expect(st.warnings).toContain("anti-islanding-shutdown");
  });
  it("hybrid without a backup configuration supplies nothing", () => {
    const st = deriveEnergyState(sys({ pv: 4, house: 2, soc: 0.5, backup: { backupOutputConfigured: false } }));
    expect(st).toMatchObject({ backupStatus: "not-backup-capable", servedDemandKw: 0, unservedNonEssentialKw: 1, unservedEssentialKw: 1 });
  });
});

describe("essential-load backup", () => {
  it("S04: PV 3, essential 1 → served 1, charging 2; non-essential 3 kW unserved by design (no red warning)", () => {
    const r = f(sys({ pv: 3, house: 4, soc: 0.5 }));
    expect(r).toMatchObject({ backup: 1, charge: 2, discharge: 0, house: 0 });
    expect(r.st).toMatchObject({ requestedDemandKw: 4, servedDemandKw: 1, unservedEssentialKw: 0, unservedNonEssentialKw: 3, houseLoadsPowered: false, backupLoadsPowered: true });
    const links = deriveFlowLinks(r.st, sys({ pv: 3, house: 4, soc: 0.5 }));
    expect(links["inverter-backup"].warning).toBe(false);
    expect(links["inverter-house"].warning).toBe(false);
  });
  it("solar-supported backup with charging, then battery full → 1 kW PV curtailed", () => {
    expect(f(sys({ pv: 2, house: 4, soc: 0.9 }))).toMatchObject({ backup: 1, charge: 1 });
    const full = f(sys({ pv: 2, house: 4, soc: 1 }));
    expect(full).toMatchObject({ backup: 1, charge: 0, pv: 1 });
    expect(full.st.pvCurtailedKw).toBe(1);
  });
  it("battery-only backup at night", () => {
    const r = f(sys({ pv: 0, house: 4, soc: 0.8 }));
    expect(r).toMatchObject({ backup: 1, discharge: 1, pv: 0 });
    expect(deriveFlowLinks(r.st, sys({ pv: 0, house: 4, soc: 0.8 })).battery).toMatchObject({ direction: -1, category: "batteryDC" });
  });
  it("reserve SOC: at 20 % backup stops as a normal state (no red battery warning)", () => {
    const s = sys({ pv: 0, house: 4, soc: 0.2 });
    const r = f(s);
    expect(r).toMatchObject({ backup: 0, discharge: 0 });
    expect(r.st).toMatchObject({ backupStatus: "reserve-reached", backupLoadsPowered: false, unservedEssentialKw: 1 });
    expect(r.st.warnings).not.toContain("backup-capacity-insufficient");
    const links = deriveFlowLinks(r.st, s);
    expect(links.battery.warning).toBe(false);
    expect(links["inverter-backup"].warning).toBe(false);
  });
  it("PV-only backup is a model option: without it, an empty battery means no backup even in sunlight", () => {
    expect(f(sys({ pv: 3, house: 4, soc: 0.2 })).backup).toBe(1);
    const r = f(sys({ pv: 3, house: 4, soc: 0.2, backup: { pvWithoutBattery: false } }));
    expect(r.backup).toBe(0);
    expect(r.charge).toBe(3);
  });
});

describe("whole-house backup and the backup output limit", () => {
  const whole = (house: number, extra: Partial<ElectricalScenario["backup"]> = {}) => sys({ pv: 2, house, soc: 0.9, backup: { wiring: "whole-house", ...extra } });
  it("2.5 kW within the 5 kW limit: the whole house is supplied (PV 2 + battery 0.5)", () => {
    const r = f(whole(2.5));
    expect(r).toMatchObject({ house: 2.5, backup: 0, discharge: 0.5, pv: 2 });
    expect(r.st).toMatchObject({ houseLoadsPowered: true, servedDemandKw: 2.5, unservedNonEssentialKw: 0, backupStatus: "backup-active" });
  });
  it("S05: 6 kW requested > 5 kW limit → backup output stops (overload), red on the house output only", () => {
    const s = whole(6);
    const r = f(s);
    expect(r).toMatchObject({ house: 0, backup: 0, discharge: 0, charge: 0 });
    expect(r.st).toMatchObject({ backupStatus: "overload", requestedDemandKw: 6, servedDemandKw: 0, backupLimitKw: 5, inverterMode: "fault" });
    const links = deriveFlowLinks(r.st, s);
    expect(links["inverter-house"].warning).toBe(true);
    expect(links["inverter-backup"].warning).toBe(false);
    expect(links.battery.warning).toBe(false);
  });
  it("the backup output limit is separate from the battery power limit", () => {
    // battery could deliver 5 kW, but the configured backup output is only 3 kW
    expect(f(whole(3.5, { maxOutputKw: 3 })).st.backupStatus).toBe("overload");
    expect(f(whole(2.9, { maxOutputKw: 3 })).house).toBe(2.9);
  });
  it("overload recovery: off while demand is still too high, restores after the configured delay", () => {
    const keys = [
      { frame: 0, scenario: whole(2.5, { overloadRecoveryFrames: 40 }), transitionFrames: 0 },
      { frame: 30, scenario: whole(6, { overloadRecoveryFrames: 40 }), transitionFrames: 0 },
      { frame: 100, scenario: whole(2.5, { overloadRecoveryFrames: 40 }), transitionFrames: 0 },
    ];
    const scene = Scene.parse({ id: "o", durationInFrames: 200, environment: { id: "living-room" }, lighting: { preset: "midday-sun" }, camera: {}, electrical: keys });
    const r = resolveOverloadRecovery(scene).electrical;
    expect(r.map((k) => k.frame)).toEqual([0, 30, 100, 140]);
    expect(deriveEnergyState(r[2]!.scenario).backupStatus).toBe("overload-recovering");
    expect(deriveEnergyState(r[3]!.scenario).backupStatus).toBe("backup-active");
  });
  it("without overloadRecoveryFrames the legacy behaviour holds (no latch)", () => {
    const scene = Scene.parse({ id: "o", durationInFrames: 200, environment: { id: "living-room" }, lighting: { preset: "midday-sun" }, camera: {}, electrical: [{ frame: 0, scenario: whole(6) }, { frame: 50, scenario: whole(2.5) }] });
    expect(resolveOverloadRecovery(scene)).toBe(scene);
  });
});

describe("grid restoration and reconnection delay", () => {
  const scene = () =>
    Scene.parse({
      id: "g",
      durationInFrames: 300,
      environment: { id: "energy-cutaway-house" },
      lighting: { preset: "night" },
      camera: {},
      clock: [{ frame: 0, time: "02:55" }, { frame: 300, time: "03:15" }],
      electrical: [
        { frame: 0, scenario: sys({ pv: 0, house: 1.5, soc: 0.2 }), transitionFrames: 0 },
        { frame: 75, scenario: sys({ grid: "restoring", pv: 0, house: 1.5, soc: 0.2, reconnect: 5 }), transitionFrames: 0 },
      ],
    });
  it("restoring: utility present but the system stays isolated (no import, no red warning)", () => {
    const s = sys({ grid: "restoring", pv: 0, house: 1.5, soc: 0.2, reconnect: 5 });
    const st = deriveEnergyState(s);
    expect(st).toMatchObject({ gridAvailable: true, gridConnected: false, gridIsolated: true });
    expect(st.flows["grid-to-house"].kw).toBe(0);
    expect(deriveFlowLinks(st, s).grid).toMatchObject({ warning: false, active: false });
  });
  it("reconnects after 5 story minutes: 03:00 → 03:05 = frame 150, then the grid supplies the house", () => {
    const r = resolveGridReconnect(scene()).electrical;
    expect(r.map((k) => [k.frame, k.scenario.gridStatus])).toEqual([[0, "outage"], [75, "restoring"], [150, "connected"]]);
    const st = deriveEnergyState(r[2]!.scenario);
    expect(st.flows["grid-to-house"].kw).toBe(1.5);
    expect(st.backupStatus).toBe("grid-normal");
    expect(reconnectRemainingMinutes(scene(), 75)).toBeCloseTo(5, 5);
    expect(reconnectRemainingMinutes(scene(), 112.5)).toBeCloseTo(2.5, 5);
    expect(reconnectRemainingMinutes(r.length ? { ...scene(), electrical: r } : scene(), 160)).toBeNull();
  });
  it("after reconnection the battery at its reserve is not charged from the grid (no grid charging configured)", () => {
    const st = deriveEnergyState({ ...sys({ grid: "connected", pv: 0, house: 1.5, soc: 0.2 }) });
    expect(st.flows["inverter-to-battery"].kw).toBe(0);
    expect(st.flows["battery-to-inverter"].kw).toBe(0);
  });
});

describe("SOC and runtime over story time", () => {
  it("1 kW backup from 100 % reaches the 20 % reserve after 7.6 h (8 kWh × 0.95), then stops", () => {
    // 18:00 → 02:00 over 480 frames (1 frame = 1 story minute)
    const scene = Scene.parse({ id: "n", durationInFrames: 480, environment: { id: "energy-cutaway-house" }, lighting: { preset: "night" }, camera: {}, clock: [{ frame: 0, time: "18:00" }, { frame: 480, time: "02:00" }], electrical: [{ frame: 0, scenario: sys({ pv: 0, house: 1, soc: 1 }), transitionFrames: 0 }] });
    const sim = simulateBattery(scene)!;
    const stop = sim.findIndex((s) => s.dischargeKw === 0);
    expect(stop).toBeGreaterThanOrEqual(455);
    expect(stop).toBeLessThanOrEqual(457); // 7.6 h = 456 min → 01:36
    expect(sim[480]!.soc).toBeCloseTo(0.2, 6);
    const prepared = prepareScene(scene, "9:16");
    const last = prepared.electrical[prepared.electrical.length - 1]!;
    expect(deriveEnergyState(last.scenario).backupStatus).toBe("reserve-reached");
  });
  it("charging in backup: PV 3, essential 1 → +2 kW × 0.95 for 2 h raises SOC 50 % → 88 %", () => {
    const scene = Scene.parse({ id: "c", durationInFrames: 120, environment: { id: "energy-cutaway-house" }, lighting: { preset: "midday-sun" }, camera: {}, clock: [{ frame: 0, time: "13:00" }, { frame: 120, time: "15:00" }], electrical: [{ frame: 0, scenario: sys({ pv: 3, house: 4, soc: 0.5 }), transitionFrames: 0 }] });
    expect(simulateBattery(scene)![120]!.soc).toBeCloseTo(0.88, 6);
  });
  it("energy conservation in every backup state: PV used + discharge = served + charge", () => {
    const cases = [sys({ pv: 3, house: 4, soc: 0.5 }), sys({ pv: 2, house: 4, soc: 1 }), sys({ pv: 0, house: 4, soc: 0.6 }), sys({ pv: 2, house: 2.5, soc: 0.9, backup: { wiring: "whole-house" } }), sys({ pv: 2, house: 6, soc: 0.9, backup: { wiring: "whole-house" } })];
    for (const s of cases) {
      const r = f(s);
      expect(r.pv + r.discharge).toBeCloseTo(r.st.servedDemandKw + r.charge, 6);
      expect(r.st.pvUsedKw + r.st.pvCurtailedKw).toBeCloseTo(r.st.pvAvailableKw, 6);
    }
  });
});

describe("schema", () => {
  it("accepts the new optional fields and the restoring state", () => {
    const s = Scene.parse({ id: "x", durationInFrames: 30, environment: { id: "living-room" }, lighting: { preset: "midday-sun" }, camera: {}, electrical: [{ frame: 0, scenario: sys({ grid: "restoring", pv: 0, house: 1, soc: 0.3, reconnect: 5, backup: { wiring: "whole-house", overloadRecoveryFrames: 30, pvWithoutBattery: false } }) }] });
    expect(s.electrical[0]!.scenario.backup.wiring).toBe("whole-house");
    expect(() => Scene.parse({ id: "x", durationInFrames: 30, environment: { id: "living-room" }, lighting: { preset: "midday-sun" }, camera: {}, electrical: [{ frame: 0, scenario: { ...sys({ pv: 0, house: 1, soc: 0.3 }), gridStatus: "flickering" } }] })).toThrow();
  });
});
