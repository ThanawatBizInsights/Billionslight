/** EP004 visual helpers: transfer gap, cutaway extras, overlay maths (power cards, runtime, grid status). */
import { describe, expect, it } from "vitest";
import { transferGain, sampleElectrical, type ElectricalKey } from "../src/engine/energy-flow/timeline";
import { cutawayAppliances } from "../src/engine/environments/CutawayHouse";
import { backupRuntime, powerCardsAt } from "../src/components/BackupOverlays";
import type { ElectricalScenario } from "../src/schemas/episode";

const sc = (grid: ElectricalScenario["gridStatus"]): ElectricalScenario => ({
  inverterType: "hybrid", gridStatus: grid, solarIrradiance: 0.6, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 4, backupLoadKw: 1,
  exportPermitted: false, inverterFault: false,
  battery: { present: true, capacityKwh: 10, stateOfCharge: 0.5, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" },
  backup: { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2 },
} as ElectricalScenario);

describe("transfer gap (grid → backup)", () => {
  const keys: ElectricalKey[] = [
    { frame: 0, scenario: sc("connected"), transitionFrames: 0 },
    { frame: 100, scenario: sc("outage"), transitionFrames: 0, transferFrames: 20 },
  ];
  it("dark first, one brief flicker, then backup up; 1 outside the gap", () => {
    expect(transferGain(keys, 50)).toBe(1);
    expect(transferGain(keys, 100)).toBe(0);
    expect(transferGain(keys, 110)).toBeCloseTo(0.7);
    expect(transferGain(keys, 112)).toBeCloseTo(0.05);
    expect(transferGain(keys, 120)).toBe(1);
  });
  it("the grid is isolated during the whole gap — nothing flows to or from the dead grid", () => {
    for (const fr of [100, 105, 110, 115]) {
      const v = sampleElectrical(keys, fr)!;
      expect(v.state.gridConnected).toBe(false);
      expect(v.state.flows["grid-to-house"].kw).toBe(0);
      expect(v.state.flows["inverter-to-grid"].kw).toBe(0);
    }
  });
  it("no gap without transferFrames (legacy keys unchanged)", () => {
    const legacy = keys.map((k) => ({ ...k, transferFrames: undefined }));
    expect(transferGain(legacy, 100)).toBe(1);
  });
});

describe("cutaway extras", () => {
  it("router and water heater only when enabled", () => {
    const ids = (o: Record<string, unknown>) => cutawayAppliances(o).map((a) => a.id);
    expect(ids({})).not.toContain("router");
    expect(ids({ extraAppliances: ["router", "water-heater"] })).toEqual(expect.arrayContaining(["router", "water-heater"]));
  });
});

describe("overlay maths", () => {
  it("runtime example: 10 kWh × (100 % − 20 %) × 0.95 ÷ 1 kW = 7.6 h", () => {
    const r = backupRuntime({ capacityKwh: 10, startSoc: 1, reserveSoc: 0.2, dischargeEfficiency: 0.95, loadKw: 1 });
    expect(r.storedKwh).toBeCloseTo(8);
    expect(r.deliverableKwh).toBeCloseTo(7.6);
    expect(r.hours).toBeCloseTo(7.6);
  });
  it("power cards: whole-house example sums to 6 kW, 2.5 kW after the heater is switched off", () => {
    const o = { from: 0, items: [{ label: "จำเป็น", kw: 1, from: 0 }, { label: "แอร์", kw: 1.5, from: 10 }, { label: "เครื่องทำน้ำอุ่น", kw: 3.5, from: 20, off: 80 }] };
    const sum = (fr: number) => powerCardsAt(o, fr).filter((c) => c.on).reduce((a, c) => a + c.kw, 0);
    expect(sum(30)).toBe(6);
    expect(sum(90)).toBe(2.5);
  });
});
