import { describe, expect, it } from "vitest";
import { batteryGaugeAt, dayPartTh } from "../src/components/BatteryOverlays";
import { energyBalanceAt } from "../src/components/EnergyBalance";
import { pointAlong, SHOTS } from "../src/engine/cameras/shots";
import { resolveBatterySoc } from "../src/engine/energy-flow/soc";
import { Scene } from "../src/schemas/episode";

const scen = (pv: number, load: number, soc: number) => ({
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: pv / 5, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: 0, exportPermitted: false,
  battery: { present: true, capacityKwh: 10, stateOfCharge: soc, maxPowerKw: 5, minSoc: 0.2 },
});
const night = resolveBatterySoc(Scene.parse({ id: "n", durationInFrames: 300, environment: { id: "energy-cutaway-house" }, lighting: { preset: "night" }, camera: {}, electrical: [{ frame: 0, scenario: scen(0, 2, 0.24), transitionFrames: 0 }], clock: [{ frame: 0, time: "20:30" }, { frame: 300, time: "21:00" }] }));

describe("storage overlays (derived values)", () => {
  it("battery gauge: discharging at the start, reserve state after the limit, never below 20 %", () => {
    const a = batteryGaugeAt(night, 0)!;
    expect(a).toMatchObject({ status: "discharging", capacityKwh: 10, minSoc: 0.2 });
    expect(a.kw).toBeCloseTo(2);
    expect(a.kwh).toBeCloseTo(2.4, 5);
    const b = batteryGaugeAt(night, 299)!;
    expect(b.status).toBe("reserve");
    expect(b.soc).toBeCloseTo(0.2, 6);
  });
  it("balance panel battery rows follow the engine (discharge 2 kW, then grid import 2 kW)", () => {
    expect(energyBalanceAt(night, 0)).toMatchObject({ batteryDischarge: 2, gridImport: 0, batteryCharge: 0 });
    expect(energyBalanceAt(night, 299)).toMatchObject({ batteryDischarge: 0, gridImport: 2 });
  });
  it("clock badge day part", () => {
    expect(dayPartTh(10)).toBe("กลางวัน");
    expect(dayPartTh(17.9)).toBe("กลางวัน");
    expect(dayPartTh(19)).toBe("กลางคืน");
    expect(dayPartTh(25)).toBe("กลางคืน");
  });
  it("follow-path camera travels along the route by arc length", () => {
    const path: [number, number, number][] = [[0, 0, 0], [2, 0, 0], [2, 0, 2]];
    expect(pointAlong(path, 0)).toEqual([0, 0, 0]);
    expect(pointAlong(path, 0.5)).toEqual([2, 0, 0]);
    expect(pointAlong(path, 1)).toEqual([2, 0, 2]);
    const c = (frame: number) => SHOTS["follow-path"]!({ frame, durationInFrames: 101, aspect: 9 / 16, subject: () => [0, 0, 0], params: {}, path });
    expect(c(0).target[0]).toBeLessThan(c(100).target[0] + 1e-9);
    expect(c(100).position[2]).toBeGreaterThan(c(0).position[2]);
  });
});
