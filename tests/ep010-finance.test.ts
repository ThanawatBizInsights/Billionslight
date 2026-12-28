import { describe, expect, it } from "vitest";
import {
  baht,
  billBeforeAfter,
  cashFlow,
  compareUtilisation,
  energyOnlyBill,
  irrOf,
  loanSchedule,
  monthlyBill,
  npvOf,
  progressiveEnergyCharge,
  simpleSavings,
  TH_RESIDENTIAL_2026_09,
  type TouTariff,
} from "../src/engine/energy-flow/finance";
import { dailySolarKwh } from "../src/engine/energy-flow/sizing";

// The brief's standard scenario: 5 kWp (10 × 500 Wp), 4 kWh/kWp/day, ฿150,000, ฿4.50/kWh, ฿1,500/yr, 70 %
const BASE = { solarKwhPerDay: dailySolarKwh(5, { method: "net-yield", kwhPerKwpDay: 4 }), avoidedRate: 4.5, investment: 150000, maintenancePerYear: 1500 };

describe("EP010 finance · Mode A (standard scenario)", () => {
  const r = simpleSavings({ ...BASE, utilisation: 0.7 });
  it("5 kWp × 4 = 20 kWh/day; 70 % used = 14, unused 6", () => {
    expect(BASE.solarKwhPerDay).toBe(20);
    expect(r.usedKwhPerDay).toBeCloseTo(14, 9);
    expect(r.unusedKwhPerDay).toBeCloseTo(6, 9);
  });
  it("daily ฿63, annual 5,110 kWh, gross ฿22,995, monthly ฿1,916.25, net ฿21,495", () => {
    expect(baht(r.dailySavings)).toBe(63);
    expect(Math.round(r.annualUsedKwh)).toBe(5110);
    expect(baht(r.annualGross)).toBe(22995);
    expect(baht(r.monthlyAverage)).toBe(1916.25);
    expect(baht(r.annualNet)).toBe(21495);
  });
  it("payback gross 6.52 yr, with maintenance 6.98 yr ≈ 7", () => {
    expect(r.paybackGrossYears!).toBeCloseTo(6.52, 2);
    expect(r.paybackNetYears!).toBeCloseTo(6.98, 2);
    expect(Math.round(r.paybackNetYears!)).toBe(7);
  });
  it("export is never assumed: revenue 0 by default; eligible export cannot exceed unused energy", () => {
    expect(r.annualExportRevenue).toBe(0);
    expect(() => simpleSavings({ ...BASE, utilisation: 0.7, eligibleExportKwhPerDay: 7, exportRate: 2.2 })).toThrow();
    const x = simpleSavings({ ...BASE, utilisation: 0.7, eligibleExportKwhPerDay: 6, exportRate: 2.2 });
    expect(baht(x.annualExportRevenue)).toBe(baht(6 * 365 * 2.2));
    expect(baht(x.annualGross)).toBe(baht(22995 + 6 * 365 * 2.2));
  });
  it("payback not reached when net ≤ 0", () => {
    const z = simpleSavings({ ...BASE, utilisation: 0.01, maintenancePerYear: 5000 });
    expect(z.annualNet).toBeLessThan(0);
    expect(z.paybackNetYears).toBeNull();
    expect(simpleSavings({ ...BASE, utilisation: 0 }).paybackGrossYears).toBeNull();
  });
  it("rejects invalid inputs", () => {
    expect(() => simpleSavings({ ...BASE, utilisation: 1.2 })).toThrow();
    expect(() => simpleSavings({ ...BASE, utilisation: 0.7, avoidedRate: -1 })).toThrow();
    expect(() => simpleSavings({ ...BASE, utilisation: 0.7, investment: NaN })).toThrow();
  });
});

describe("EP010 finance · S04 before/after (energy-charge-only simplification)", () => {
  it("600 kWh, 420 replaced, 180 remain: ฿2,700 → ฿810, saving ฿1,890", () => {
    expect(energyOnlyBill(600, 4.5)).toBe(2700);
    expect(energyOnlyBill(180, 4.5)).toBe(810);
    expect(energyOnlyBill(600, 4.5) - energyOnlyBill(180, 4.5)).toBe(1890);
    expect(30 * 14).toBe(420);
  });
});

describe("EP010 finance · S06 three houses (same system, cost, sun)", () => {
  const rows = compareUtilisation(BASE, [0.4, 0.7, 1]);
  it("A 40 % · B 70 % · C 100 %", () => {
    expect(rows.map((x) => Math.round(x.usedKwhPerDay))).toEqual([8, 14, 20]);
    expect(rows.map((x) => baht(x.annualGross))).toEqual([13140, 22995, 32850]);
    expect(rows.map((x) => baht(x.annualNet))).toEqual([11640, 21495, 31350]);
    expect(rows.map((x) => Number(x.paybackNetYears!.toFixed(2)))).toEqual([12.89, 6.98, 4.78]);
  });
  it("higher utilisation never lengthens payback (same cost, same sun)", () => {
    const pb = compareUtilisation(BASE, [0.2, 0.4, 0.6, 0.8, 1]).map((x) => x.paybackNetYears!);
    for (let k = 1; k < pb.length; k++) expect(pb[k]!).toBeLessThan(pb[k - 1]!);
  });
});

describe("EP010 finance · Mode B tariffs", () => {
  const T = TH_RESIDENTIAL_2026_09;
  it("progressive blocks are cumulative (crossing 200 kWh does not reprice earlier units)", () => {
    expect(progressiveEnergyCharge(T.blocks, 200)).toBeCloseTo(600, 9);
    expect(progressiveEnergyCharge(T.blocks, 201)).toBeCloseTo(604.1584, 9);
    expect(progressiveEnergyCharge(T.blocks, 600)).toBeCloseTo(600 + 831.68 + 871.66, 6);
    expect(() => progressiveEnergyCharge([{ upTo: 100, rate: 3 }], 150)).toThrow();
  });
  it("bill = (energy + Ft + service) × (1 + VAT)", () => {
    const b = monthlyBill(T, 600);
    expect(b.ft).toBeCloseTo(600 * 0.1623, 9);
    expect(b.beforeVat).toBeCloseTo(2303.34 + 97.38 + 24.62, 6);
    expect(baht(b.total)).toBe(2595.11);
    expect(baht(monthlyBill(T, 0).total)).toBe(baht(24.62 * 1.07)); // service charge stays: the bill never disappears
  });
  it("before/after: removing the top blocks saves more per kWh than the average rate", () => {
    const c = billBeforeAfter(T, 600, 420);
    expect(baht(c.before.total)).toBe(2595.11);
    expect(baht(c.after.total)).toBe(635.4);
    expect(c.savingPerKwh).toBeGreaterThan(4.5);
    expect(() => billBeforeAfter(T, 600, 700)).toThrow();
  });
  it("TOU bill splits on- and off-peak energy", () => {
    const tou: TouTariff = { kind: "tou", label: "TOU (test)", onPeakRate: 5.7982, offPeakRate: 2.6369, ftPerKwh: 0.1623, serviceCharge: 24.62, vat: 0.07 };
    const b = monthlyBill(tou, { onPeakKwh: 300, offPeakKwh: 300 });
    expect(b.energy).toBeCloseTo(300 * 5.7982 + 300 * 2.6369, 6);
    expect(() => monthlyBill(tou, 600)).toThrow();
    expect(() => monthlyBill(T, { onPeakKwh: 1, offPeakKwh: 1 })).toThrow();
  });
});

describe("EP010 finance · Mode B cash flow", () => {
  it("constant savings reproduce Mode A payback exactly", () => {
    const c = cashFlow({ investment: 150000, year1Savings: 22995, maintenancePerYear: 1500, years: 25 });
    expect(c.simplePaybackYears!).toBeCloseTo(150000 / 21495, 9);
    expect(c.rows[0]!.net).toBe(21495);
    expect(c.rows[24]!.cumulative).toBeCloseTo(25 * 21495 - 150000, 6);
    expect(c.npv).toBeCloseTo(25 * 21495 - 150000, 6); // discount rate 0
  });
  it("degradation, replacement and discounting lengthen payback; discounted ≥ simple", () => {
    const c = cashFlow({
      investment: 150000, year1Savings: 22995, maintenancePerYear: 1500, years: 25, degradation: 0.005, discountRate: 0.05,
      replacements: [{ year: 12, cost: 30000, label: "inverter" }],
    });
    expect(c.rows[1]!.savings).toBeCloseTo(22995 * 0.995, 6);
    expect(c.rows[11]!.replacement).toBe(30000);
    expect(c.simplePaybackYears!).toBeGreaterThan(150000 / 21495);
    expect(c.discountedPaybackYears!).toBeGreaterThan(c.simplePaybackYears!);
    expect(c.irr!).toBeGreaterThan(0.05);
    expect(c.npv).toBeGreaterThan(0);
    expect(npvOf(c.irr!, 150000, c.rows.map((x) => x.net))).toBeCloseTo(0, 3);
  });
  it("payback not reached within the period → null", () => {
    const c = cashFlow({ investment: 150000, year1Savings: 5000, maintenancePerYear: 1500, years: 25 });
    expect(c.simplePaybackYears).toBeNull();
    expect(c.discountedPaybackYears).toBeNull();
    expect(c.roi).toBeLessThan(0);
    expect(irrOf(150000, [-1, -1])).toBeNull();
  });
  it("financing is separate: a loan never changes the project's NPV or payback", () => {
    const base = { investment: 150000, year1Savings: 22995, maintenancePerYear: 1500, years: 20, discountRate: 0.05 };
    const a = cashFlow(base);
    const b = cashFlow({ ...base, financing: { principal: 150000, annualRate: 0.06, years: 5 } });
    expect(b.npv).toBe(a.npv);
    expect(b.simplePaybackYears).toBe(a.simplePaybackYears);
    expect(b.loan!.length).toBe(5);
    expect(b.loan![4]!.balance).toBeCloseTo(0, 6);
    expect(loanSchedule({ principal: 1200, annualRate: 0, years: 12 })[0]!.payment).toBe(100);
  });
  it("deterministic and validated", () => {
    const i = { investment: 150000, year1Savings: 22995, years: 25, degradation: 0.005, escalation: 0.02, discountRate: 0.05 };
    expect(cashFlow(i)).toEqual(cashFlow(i));
    expect(() => cashFlow({ ...i, years: 0 })).toThrow();
    expect(() => cashFlow({ ...i, degradation: 2 })).toThrow();
    expect(() => cashFlow({ ...i, replacements: [{ year: 0, cost: 1, label: "x" }] })).toThrow();
  });
});
