import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { deriveEnergyState, type ElectricalScenario } from "../src/engine/energy-flow/scenario";
import { deriveFlowLinks } from "../src/engine/energy-flow/links";
import { clockHoursAt, formatClock, resolveBatterySoc, simulateBattery, socAt } from "../src/engine/energy-flow/soc";
import { prepareScene } from "../src/engine/scene/anchors";
import { Episode, Scene } from "../src/schemas/episode";

// D2 (owner, 2026-12-01): 10 kWh nominal, SOC 20–100 %, 5 kW / 5 kW, 95 % / 95 %, self-use, export disabled
const hybrid = (pvKw: number, loadKw: number, soc: number, extra: Partial<ElectricalScenario["battery"]> = {}, exportPermitted = false): ElectricalScenario => ({
  inverterType: "hybrid",
  gridStatus: "connected",
  solarIrradiance: pvKw / 5,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: loadKw,
  backupLoadKw: 0,
  exportPermitted,
  inverterFault: false,
  battery: { present: true, capacityKwh: 10, stateOfCharge: soc, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use", ...extra },
  backup: { backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false },
});
const flows = (s: ElectricalScenario) => {
  const f = deriveEnergyState(s).flows;
  return { solarHouse: f["inverter-to-house"].kind === "solar" ? f["inverter-to-house"].kw : 0, pv: f["pv-to-inverter"].kw, charge: f["inverter-to-battery"].kw, discharge: f["battery-to-inverter"].kw, imp: f["grid-to-house"].kw, exp: f["inverter-to-grid"].kw };
};

describe("hybrid + battery operating states (rules engine)", () => {
  it("daytime: 5 kW solar, 3 kW house → 2 kW charges the battery, grid 0", () => {
    expect(flows(hybrid(5, 3, 0.3))).toMatchObject({ pv: 5, charge: 2, discharge: 0, imp: 0, exp: 0 });
    expect(deriveEnergyState(hybrid(5, 3, 0.3)).flows["inverter-to-house"].kw).toBe(3);
  });
  it("cloud: 1 kW solar, 3 kW house → battery discharges 2 kW, grid 0", () => {
    expect(flows(hybrid(1, 3, 0.87))).toMatchObject({ pv: 1, charge: 0, discharge: 2, imp: 0 });
  });
  it("night: no solar, 2 kW house → battery supplies 2 kW through the inverter", () => {
    const st = deriveEnergyState(hybrid(0, 2, 0.55));
    expect(st.flows["battery-to-inverter"].kw).toBe(2);
    expect(st.flows["inverter-to-house"]).toMatchObject({ kw: 2, kind: "battery" });
    expect(st.flows["pv-to-inverter"].active).toBe(false);
  });
  it("minimum reserve: at 20 % the battery stops; the grid imports 2 kW; not shown as a fault", () => {
    const s = hybrid(0, 2, 0.2);
    const st = deriveEnergyState(s);
    expect(flows(s)).toMatchObject({ discharge: 0, imp: 2 });
    expect(st.warnings).toContain("battery-reserve-reached");
    const l = deriveFlowLinks(st, s);
    expect(l.battery.active).toBe(false);
    expect(l.battery.warning).toBeFalsy();
    expect(l.grid).toMatchObject({ active: true, category: "utilityGridAC" });
  });
  it("full battery: no charging at maxSoc; surplus is curtailed (zero export) or exported if permitted", () => {
    expect(flows(hybrid(5, 3, 1))).toMatchObject({ charge: 0, exp: 0, pv: 3 });
    expect(deriveEnergyState(hybrid(5, 3, 1)).warnings).toEqual(expect.arrayContaining(["battery-full", "pv-curtailed-no-export"]));
    expect(flows(hybrid(5, 3, 1, {}, true))).toMatchObject({ charge: 0, exp: 2, pv: 5 });
    expect(flows(hybrid(5, 3, 0.95, { maxSoc: 0.9 }))).toMatchObject({ charge: 0 });
  });
  it("battery power limits: charge and discharge are capped separately", () => {
    expect(flows(hybrid(5, 1, 0.5, { maxChargeKw: 1.5 }))).toMatchObject({ charge: 1.5, exp: 0 });
    expect(flows(hybrid(5, 1, 0.5, { maxChargeKw: 1.5 }, true))).toMatchObject({ charge: 1.5, exp: 2.5 });
    expect(flows(hybrid(0, 3, 0.8, { maxDischargeKw: 2 }))).toMatchObject({ discharge: 2, imp: 1 });
  });
  it("inverter limit caps solar + battery AC output; the grid covers the rest", () => {
    const s = { ...hybrid(4, 7, 0.8), inverterRatedKw: 5 };
    expect(flows(s)).toMatchObject({ discharge: 1, imp: 2 });
  });
  it("grid import when the battery cannot cover the house", () => {
    expect(flows(hybrid(0, 6, 0.8))).toMatchObject({ discharge: 5, imp: 1 });
  });
  it("export only when permitted; zero export never sends power to the grid", () => {
    expect(flows(hybrid(5, 1, 1, {}, true)).exp).toBe(4);
    expect(flows(hybrid(5, 1, 1, {}, false)).exp).toBe(0);
  });
  it("charge-only mode stores surplus but does not discharge", () => {
    expect(flows(hybrid(0, 2, 0.9, { mode: "charge-only" }))).toMatchObject({ discharge: 0, imp: 2 });
    expect(flows(hybrid(5, 3, 0.5, { mode: "charge-only" }))).toMatchObject({ charge: 2 });
  });
  it("energy balance holds and charge/discharge never coincide (sweep)", () => {
    for (const pv of [0, 0.5, 1, 2.5, 3, 4, 5]) for (const load of [0, 1, 2, 3, 4.5, 7]) for (const soc of [0, 0.2, 0.21, 0.5, 0.99, 1]) for (const exp of [false, true]) {
      const f = flows(hybrid(pv, load, soc, {}, exp));
      expect(f.charge > 0 && f.discharge > 0).toBe(false);
      expect(f.pv + f.discharge + f.imp).toBeCloseTo(load + f.charge + f.exp, 6);
      if (soc <= 0.2) expect(f.discharge).toBe(0);
      if (soc >= 1) expect(f.charge).toBe(0);
    }
  });
  it("flow direction: charging runs inverter → battery, discharging battery → inverter (same green path)", () => {
    const c = hybrid(5, 3, 0.3);
    const d = hybrid(1, 3, 0.8);
    const lc = deriveFlowLinks(deriveEnergyState(c), c).battery;
    const ld = deriveFlowLinks(deriveEnergyState(d), d).battery;
    expect(lc).toMatchObject({ category: "batteryDC", label: "batteryCharging" });
    expect(ld).toMatchObject({ category: "batteryDC", label: "batteryDischarging" });
    expect(lc.direction).toBe(-ld.direction);
  });
  it("on-grid anti-islanding is unchanged", () => {
    const s: ElectricalScenario = { ...hybrid(5, 3, 0.8), inverterType: "grid-tied", gridStatus: "outage" };
    const st = deriveEnergyState(s);
    expect(st.warnings).toContain("anti-islanding-shutdown");
    expect(Object.values(st.flows).every((f) => !f.active)).toBe(true);
  });
});

// ---------------------------------------------------------------- SOC over story time
const scene = (keys: { frame: number; s: ElectricalScenario }[], clock: { frame: number; time: string }[], duration = 300) =>
  Scene.parse({ id: "t", durationInFrames: duration, environment: { id: "energy-cutaway-house" }, lighting: { preset: "midday-sun" }, camera: {}, electrical: keys.map((k) => ({ frame: k.frame, scenario: k.s, transitionFrames: 0 })), clock });

describe("battery SOC over simulated time", () => {
  it("clock: linear story time between keys, holds outside, unwraps past midnight", () => {
    const c = [{ frame: 0, time: "10:00" }, { frame: 300, time: "13:00" }] as Scene["clock"];
    expect(clockHoursAt(c, 150)).toBeCloseTo(11.5);
    expect(clockHoursAt(c, 400)).toBe(13);
    expect(clockHoursAt([{ frame: 0, time: "23:00" }, { frame: 100, time: "01:00" }] as Scene["clock"], 50)).toBeCloseTo(24);
    expect(formatClock(20.69)).toBe("20:41");
  });
  it("charging 2 kW for 3 h at 95 % → +5.7 kWh → 30 % to 87 % of 10 kWh", () => {
    const sim = simulateBattery(scene([{ frame: 0, s: hybrid(5, 3, 0.3) }], [{ frame: 0, time: "10:00" }, { frame: 300, time: "13:00" }]))!;
    expect(sim[0]!.soc).toBeCloseTo(0.3, 6);
    expect(sim[300]!.soc).toBeCloseTo(0.87, 3);
  });
  it("discharging 2 kW for 1.5 h at 95 % → −3.16 kWh → 87 % to 55.4 %", () => {
    const sim = simulateBattery(scene([{ frame: 0, s: hybrid(1, 3, 0.87) }], [{ frame: 0, time: "16:00" }, { frame: 300, time: "17:30" }]))!;
    expect(sim[300]!.soc).toBeCloseTo(0.87 - 3 / 0.95 / 10, 3);
  });
  it("D2: 8 kWh between 100 % and 20 % delivers ≈ 7.6 kWh to the house", () => {
    // 2 kW until the reserve: delivered energy = 2 kW × hours until SOC 0.2
    const sim = simulateBattery(scene([{ frame: 0, s: hybrid(0, 2, 1) }], [{ frame: 0, time: "18:00" }, { frame: 600, time: "23:00" }], 600))!;
    const hit = sim.findIndex((x) => x.dischargeKw === 0);
    const hours = (hit / 600) * 5;
    expect(2 * hours).toBeCloseTo(7.6, 1);
  });
  it("stops exactly at the reserve, then the grid takes over (keyframe inserted at that moment)", () => {
    const sc = scene([{ frame: 0, s: hybrid(0, 2, 0.24) }], [{ frame: 0, time: "20:30" }, { frame: 300, time: "21:00" }]);
    const r = resolveBatterySoc(sc);
    expect(Math.min(...r.socTrack!)).toBeCloseTo(0.2, 6);
    expect(r.socTrack!.every((v) => v >= 0.2 - 1e-9)).toBe(true);
    expect(r.electrical.length).toBe(2);
    const switchAt = r.electrical[1]!.frame;
    expect(switchAt).toBeGreaterThan(0);
    const after = deriveEnergyState(r.electrical[1]!.scenario);
    expect(after.flows["battery-to-inverter"].kw).toBe(0);
    expect(after.flows["grid-to-house"].kw).toBe(2);
    // ≈ 20:41 in story time
    expect(formatClock(clockHoursAt(r.clock, switchAt)!)).toBe("20:41");
  });
  it("never charges above maxSoc", () => {
    const r = resolveBatterySoc(scene([{ frame: 0, s: hybrid(5, 0, 0.9) }], [{ frame: 0, time: "10:00" }, { frame: 300, time: "14:00" }]));
    expect(Math.max(...r.socTrack!)).toBeLessThanOrEqual(1);
    expect(r.socTrack!.at(-1)).toBe(1);
    expect(deriveEnergyState(r.electrical.at(-1)!.scenario).flows["inverter-to-battery"].kw).toBe(0);
    expect(socAt(r, 0)).toBeCloseTo(0.9);
  });
  it("scenes without a clock are unchanged (earlier episodes)", () => {
    const sc = scene([{ frame: 0, s: hybrid(5, 3, 0.3) }], []);
    expect(resolveBatterySoc(sc)).toBe(sc);
  });
  it("EP001 and EP002 render data are unchanged by the SOC step", () => {
    for (const id of ["phase5-blackout-sunny-day", "ep002-ongrid-basics"]) {
      const ep = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src/episodes", `${id}.episode.json`), "utf8")));
      for (const s of ep.scenes) {
        const p = prepareScene(s, ep.aspectRatio);
        expect(p.socTrack).toBeUndefined();
        expect(p.electrical.length).toBe(s.electrical.length);
      }
    }
  });
});
