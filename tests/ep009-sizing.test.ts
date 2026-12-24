import { describe, expect, it } from "vitest";
import {
  dailyFromMonthly,
  dailySolarKwh,
  loadEnergyKwh,
  loadFromShape,
  LOAD_SHAPES,
  netYieldOf,
  panelCount,
  preliminaryArrayKwp,
  pvPowerPerKwp,
  roundedArrayKwp,
  simulateDay,
  sizeArray,
  type YieldMethod,
} from "../src/engine/energy-flow/sizing";

const Y4: YieldMethod = { method: "net-yield", kwhPerKwpDay: 4 };
const DAY_A = loadFromShape([...LOAD_SHAPES.dayHeavy], 15, 5);
const NIGHT_B = loadFromShape([...LOAD_SHAPES.nightHeavy], 5, 15);
const flat = (kw: number) => Array.from({ length: 24 }, () => kw);

describe("EP009 sizing maths", () => {
  it("monthly → daily: 600 kWh / 30 days = 20 kWh/day", () => {
    expect(dailyFromMonthly(600)).toBe(20);
    expect(dailyFromMonthly(620, 31)).toBe(20);
    expect(() => dailyFromMonthly(600, 0)).toThrow();
  });

  it("net yield: 3 / 5 / 10 kWp × 4 = 12 / 20 / 40 kWh/day", () => {
    expect([3, 5, 10].map((k) => dailySolarKwh(k, Y4))).toEqual([12, 20, 40]);
  });

  it("peak sun hours × PR is applied once: 5 h × 0.8 = 4 kWh/kWp/day", () => {
    expect(netYieldOf({ method: "peak-sun-hours", peakSunHours: 5, performanceRatio: 0.8 })).toBeCloseTo(4, 12);
    expect(dailySolarKwh(5, { method: "peak-sun-hours", peakSunHours: 5, performanceRatio: 0.8 })).toBeCloseTo(20, 12);
  });

  it("refuses to double-count losses or mix methods", () => {
    expect(() => netYieldOf({ method: "net-yield", kwhPerKwpDay: 4, performanceRatio: 0.8 } as unknown as YieldMethod)).toThrow(/already includes losses/);
    expect(() => netYieldOf({ method: "peak-sun-hours", peakSunHours: 5, performanceRatio: 0.8, kwhPerKwpDay: 4 } as unknown as YieldMethod)).toThrow(/not both/);
    expect(() => netYieldOf({ method: "peak-sun-hours", peakSunHours: 5, performanceRatio: 1.2 })).toThrow();
    expect(() => netYieldOf({ method: "peak-sun-hours", peakSunHours: 25, performanceRatio: 0.8 })).toThrow();
  });

  it("preliminary sizing: 15 kWh ÷ 4 = 3.75 kWp → 7.5 → 8 panels × 500 Wp = 4 kWp → 16 kWh/day", () => {
    expect(preliminaryArrayKwp(15, 4)).toBe(3.75);
    expect(panelCount(3.75, 500)).toBe(8);
    expect(roundedArrayKwp(8, 500)).toBe(4);
    expect(sizeArray(15, Y4, 500)).toEqual({ targetKwh: 15, netYield: 4, preliminaryKwp: 3.75, panelWp: 500, panels: 8, arrayKwp: 4, estimatedDailyKwh: 16 });
  });

  it("panel rounding: exact multiples stay exact, anything above rounds up", () => {
    expect(panelCount(4, 500)).toBe(8);
    expect(panelCount(5, 500)).toBe(10);
    expect(panelCount(10, 500)).toBe(20);
    expect(panelCount(4.001, 500)).toBe(9);
    expect(panelCount(0, 500)).toBe(0);
    expect(() => panelCount(4, 0)).toThrow();
  });
});

describe("EP009 load profiles", () => {
  it("both houses use 20 kWh/day; A = 15 day + 5 night, B = 5 day + 15 night (06:00–18:00)", () => {
    expect(loadEnergyKwh(DAY_A)).toBeCloseTo(20, 9);
    expect(loadEnergyKwh(DAY_A, 6, 18)).toBeCloseTo(15, 9);
    expect(loadEnergyKwh(NIGHT_B)).toBeCloseTo(20, 9);
    expect(loadEnergyKwh(NIGHT_B, 6, 18)).toBeCloseTo(5, 9);
  });
});

describe("EP009 day simulation", () => {
  it("a 5 kWp array never produces 5 kW all day: peak < rated, daily energy = kWp × yield", () => {
    expect(pvPowerPerKwp(12, 4)).toBeLessThan(1);
    expect(pvPowerPerKwp(3, 4)).toBe(0);
    const r = simulateDay({ arrayKwp: 5, yield: Y4, load: flat(0) });
    expect(r.totals.pvAvailableKwh).toBeCloseTo(20, 9);
    expect(Math.max(...r.steps.map((s) => s.pvAvailableKw))).toBeLessThan(5);
  });

  it("power balance holds at every step", () => {
    const battery = { capacityKwh: 10, startSoc: 0.3, minSoc: 0.2, maxChargeKw: 3, maxDischargeKw: 3, chargeEfficiency: 0.95, dischargeEfficiency: 0.95 };
    for (const input of [
      { arrayKwp: 4, yield: Y4, load: DAY_A },
      { arrayKwp: 10, yield: Y4, load: NIGHT_B, exportLimitKw: 0 },
      { arrayKwp: 10, yield: Y4, load: DAY_A, exportLimitKw: 1, inverterAcKw: 5 },
      { arrayKwp: 6, yield: Y4, load: NIGHT_B, exportLimitKw: 0, battery },
    ]) {
      for (const s of simulateDay(input).steps) {
        expect(s.directKw + s.chargeKw + s.exportKw + s.curtailedKw).toBeCloseTo(s.pvAvailableKw, 9);
        expect(s.directKw + s.dischargeKw + s.importKw).toBeCloseTo(s.loadKw, 9);
        expect(s.pvActualKw).toBeCloseTo(s.directKw + s.chargeKw + s.exportKw, 9);
      }
    }
  });

  it("direct use is time-resolved: 16 kWh from 4 kWp does NOT cover 15 kWh of daytime load", () => {
    const t = simulateDay({ arrayKwp: 4, yield: Y4, load: DAY_A }).totals;
    expect(t.pvActualKwh).toBeCloseTo(16, 9);
    expect(t.directKwh).toBeLessThan(15);
    expect(t.importKwh).toBeGreaterThan(5);
    expect(t.exportKwh).toBeGreaterThan(0);
  });

  it("same 20 kWh/day, same array: the daytime-heavy house uses far more solar directly", () => {
    const a = simulateDay({ arrayKwp: 4, yield: Y4, load: DAY_A }).totals;
    const b = simulateDay({ arrayKwp: 4, yield: Y4, load: NIGHT_B }).totals;
    expect(a.loadKwh).toBeCloseTo(b.loadKwh, 9);
    expect(a.directKwh).toBeGreaterThan(2.5 * b.directKwh);
    expect(a.selfSufficiency).toBeGreaterThan(b.selfSufficiency);
    expect(a.importKwh).toBeLessThan(b.importKwh);
  });

  it("zero export: surplus becomes curtailed potential, not generation", () => {
    const free = simulateDay({ arrayKwp: 10, yield: Y4, load: DAY_A }).totals;
    const zero = simulateDay({ arrayKwp: 10, yield: Y4, load: DAY_A, exportLimitKw: 0 }).totals;
    expect(zero.exportKwh).toBe(0);
    expect(zero.curtailedKwh).toBeCloseTo(free.exportKwh, 9);
    expect(zero.pvActualKwh + zero.curtailedKwh).toBeCloseTo(zero.pvAvailableKwh, 9);
    expect(zero.importKwh).toBeCloseTo(free.importKwh, 9);
  });

  it("export limit caps export and curtails the rest", () => {
    const t = simulateDay({ arrayKwp: 10, yield: Y4, load: DAY_A, exportLimitKw: 1 });
    expect(Math.max(...t.steps.map((s) => s.exportKw))).toBeLessThanOrEqual(1 + 1e-9);
    expect(t.totals.curtailedKwh).toBeGreaterThan(0);
  });

  it("oversizing: 3 → 5 → 10 kWp reduces import less and less while surplus grows", () => {
    const r = [3, 5, 10].map((k) => simulateDay({ arrayKwp: k, yield: Y4, load: DAY_A, exportLimitKw: 0 }).totals);
    expect(r[0]!.importKwh).toBeGreaterThan(r[1]!.importKwh);
    expect(r[1]!.importKwh).toBeGreaterThan(r[2]!.importKwh);
    expect(r[0]!.importKwh - r[1]!.importKwh).toBeGreaterThan(r[1]!.importKwh - r[2]!.importKwh);
    expect(r[2]!.curtailedKwh).toBeGreaterThan(3 * r[1]!.curtailedKwh);
  });

  it("inverter clipping is tracked separately from curtailment", () => {
    const t = simulateDay({ arrayKwp: 10, yield: Y4, load: flat(20), inverterAcKw: 4 }).totals;
    expect(t.clippedKwh).toBeGreaterThan(0);
    expect(t.curtailedKwh).toBe(0);
    expect(t.pvAvailableKwh + t.clippedKwh).toBeCloseTo(t.pvPotentialKwh, 9);
    expect(simulateDay({ arrayKwp: 10, yield: Y4, load: flat(20) }).totals.clippedKwh).toBe(0);
  });

  it("battery: charges from surplus, discharges at night within SOC limits and efficiencies", () => {
    const battery = { capacityKwh: 10, startSoc: 0.2, minSoc: 0.2, maxChargeKw: 3, maxDischargeKw: 3, chargeEfficiency: 0.95, dischargeEfficiency: 0.95 };
    const r = simulateDay({ arrayKwp: 6, yield: Y4, load: NIGHT_B, exportLimitKw: 0, battery });
    const t = r.totals;
    expect(t.chargeKwh).toBeGreaterThan(0);
    expect(t.dischargeKwh).toBeGreaterThan(0);
    expect(t.dischargeKwh).toBeLessThanOrEqual(t.chargeKwh * 0.95 * 0.95 + 1e-9);
    for (const s of r.steps) {
      expect(s.soc!).toBeGreaterThanOrEqual(0.2 - 1e-9);
      expect(s.soc!).toBeLessThanOrEqual(1 + 1e-9);
      expect(s.chargeKw).toBeLessThanOrEqual(3 + 1e-9);
    }
    const without = simulateDay({ arrayKwp: 6, yield: Y4, load: NIGHT_B, exportLimitKw: 0 }).totals;
    expect(t.selfSufficiency).toBeGreaterThan(without.selfSufficiency);
    expect(t.importKwh).toBeLessThan(without.importKwh);
  });

  it("self-consumption and self-sufficiency use their stated denominators", () => {
    const t = simulateDay({ arrayKwp: 4, yield: Y4, load: DAY_A }).totals;
    expect(t.selfConsumption).toBeCloseTo((t.directKwh + t.chargeKwh) / t.pvActualKwh, 12);
    expect(t.selfSufficiency).toBeCloseTo((t.directKwh + t.dischargeKwh) / t.loadKwh, 12);
  });

  it("zero load and zero generation are safe", () => {
    const noLoad = simulateDay({ arrayKwp: 5, yield: Y4, load: flat(0), exportLimitKw: 0 }).totals;
    expect(noLoad.selfSufficiency).toBe(0);
    expect(noLoad.pvActualKwh).toBe(0);
    expect(noLoad.selfConsumption).toBe(0);
    expect(noLoad.curtailedKwh).toBeCloseTo(20, 9);
    const noPv = simulateDay({ arrayKwp: 0, yield: Y4, load: DAY_A }).totals;
    expect(noPv.selfConsumption).toBe(0);
    expect(noPv.selfSufficiency).toBe(0);
    expect(noPv.importKwh).toBeCloseTo(20, 9);
  });
});

describe("EP009 roof layouts (triple-solar-houses)", async () => {
  const { solarHouseRacks, rackPanelCount } = await import("../src/engine/environments/ModernSolarHouse");
  it("6 / 10 / 20 modules = 3 / 5 / 10 kWp with 500 Wp panels", () => {
    expect([6, 10, 20].map((n) => rackPanelCount(solarHouseRacks(n)))).toEqual([6, 10, 20]);
    expect([6, 10, 20].map((n) => roundedArrayKwp(rackPanelCount(solarHouseRacks(n)), 500))).toEqual([3, 5, 10]);
    expect(() => solarHouseRacks(7)).toThrow();
  });
  it("every rack fits on its roof surface (module 1.0 m wide at 1.08 m pitch, rows 1.75 m apart)", () => {
    const roofs = [
      { x0: -4.2, x1: 2.4, z0: -4, z1: 0.6 }, // upper roof
      { x0: 2.4, x1: 5, z0: -4, z1: 0.6 }, // lower roof beside the upper floor
      { x0: 5, x1: 9, z0: -4, z1: 3 }, // garage roof
    ];
    for (const r of solarHouseRacks(20)) {
      const halfW = ((r.cols - 1) / 2) * 1.08 + 0.5;
      const z0 = r.cz - 1.0 - 0.85, z1 = r.cz + 0.75 + 0.85;
      expect(roofs.some((f) => r.cx - halfW >= f.x0 && r.cx + halfW <= f.x1 && z0 >= f.z0 - 0.05 && z1 <= f.z1 + 0.05)).toBe(true);
    }
  });
});
