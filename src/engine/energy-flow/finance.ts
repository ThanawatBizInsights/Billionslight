/**
 * Solar savings, payback and investment maths (EP010 Solar_Savings_Payback, generic and reusable).
 * Pure, deterministic functions — no rendering, no clock, no randomness. Money in THB, energy in kWh.
 *
 * Mode A · simplified (what the episode narrates):
 *   used (kWh/day)        = solar available (kWh/day) × utilisation
 *   unused (kWh/day)      = available − used   (zero export: potential the inverter never produces — "curtailed")
 *   gross savings / year  = used × days × avoided rate + eligible export × days × export rate (default 0)
 *   net savings / year    = gross − incremental operating cost (maintenance)
 *   simple payback        = investment ÷ net savings   — only when net > 0 (otherwise "not reached")
 *   Constant savings, no degradation, no price changes, no replacements, no discounting.
 *
 * Mode B · detailed (calculator + plan; the episode only quotes Mode A):
 *   - full monthly bill before/after: progressive blocks or TOU, Ft per kWh, monthly service charge, VAT
 *   - year-by-year cash flow: degradation, electricity price escalation, maintenance (+ its escalation),
 *     equipment replacements (e.g. inverter), export revenue, analysis period, discount rate
 *   - outputs: annual + cumulative cash flow, simple + discounted payback (interpolated within the year),
 *     NPV, ROI, IRR (bisection), "payback not reached"
 *   - financing is kept SEPARATE (its own loan schedule); it never changes the system's own savings or NPV
 *
 * Avoided cost is NEVER double counted: each kWh used directly avoids one purchased kWh once; a battery only
 * moves energy in time (its round-trip losses reduce, not add, savings), and exported kWh are not also "avoided".
 * Illustrative only: tariffs change every Ft period; real savings depend on the bill, usage pattern and equipment.
 */

const nonNeg = (v: number, name: string): number => {
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a finite, non-negative number (got ${v})`);
  return v;
};
const fraction = (v: number, name: string): number => {
  nonNeg(v, name);
  if (v > 1) throw new Error(`${name} must be between 0 and 1 (got ${v})`);
  return v;
};

/** Round to satang (2 decimals) without binary drift (e.g. 1916.25). */
export const baht = (v: number): number => Math.round((v + Number.EPSILON) * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------
// Mode A
// ---------------------------------------------------------------------------------------------------------------

export interface SimpleInput {
  /** Solar energy available per day (kWh), e.g. 5 kWp × 4 kWh/kWp/day = 20. */
  solarKwhPerDay: number;
  /** Share of the available solar energy the household uses directly (0–1). */
  utilisation: number;
  /** Avoided purchase cost per kWh (THB). Illustrative unless taken from a real bill. */
  avoidedRate: number;
  /** Installed cost (THB). */
  investment: number;
  /** Incremental operating cost per year (THB), e.g. cleaning + inspection. */
  maintenancePerYear?: number;
  /** Unused energy that is actually exported AND paid (kWh/day). Default 0 — export is never assumed. */
  eligibleExportKwhPerDay?: number;
  /** Export compensation (THB/kWh). Default 0. */
  exportRate?: number;
  daysPerYear?: number;
  monthsPerYear?: number;
}

export interface SimpleResult {
  usedKwhPerDay: number;
  unusedKwhPerDay: number;
  annualUsedKwh: number;
  dailySavings: number;
  annualExportRevenue: number;
  annualGross: number;
  monthlyAverage: number;
  annualNet: number;
  /** Years; null when net savings ≤ 0 (payback not reached). */
  paybackGrossYears: number | null;
  paybackNetYears: number | null;
}

export function simpleSavings(i: SimpleInput): SimpleResult {
  const avail = nonNeg(i.solarKwhPerDay, "solar kWh/day");
  const u = fraction(i.utilisation, "utilisation");
  const rate = nonNeg(i.avoidedRate, "avoided rate");
  const inv = nonNeg(i.investment, "investment");
  const maint = nonNeg(i.maintenancePerYear ?? 0, "maintenance");
  const days = i.daysPerYear ?? 365;
  const months = i.monthsPerYear ?? 12;
  if (!(days > 0) || !(months > 0)) throw new Error("days and months per year must be > 0");
  const used = avail * u;
  const unused = avail - used;
  const exportKwh = nonNeg(i.eligibleExportKwhPerDay ?? 0, "eligible export");
  if (exportKwh > unused + 1e-9) throw new Error("eligible export cannot exceed the unused solar energy (no double counting)");
  const exportRate = nonNeg(i.exportRate ?? 0, "export rate");
  const annualUsedKwh = used * days;
  const annualExportRevenue = exportKwh * days * exportRate;
  const annualGross = annualUsedKwh * rate + annualExportRevenue;
  const annualNet = annualGross - maint;
  return {
    usedKwhPerDay: used,
    unusedKwhPerDay: unused,
    annualUsedKwh,
    dailySavings: used * rate,
    annualExportRevenue,
    annualGross,
    monthlyAverage: annualGross / months,
    annualNet,
    paybackGrossYears: annualGross > 0 ? inv / annualGross : null,
    paybackNetYears: annualNet > 0 ? inv / annualNet : null,
  };
}

/** Several utilisation levels under the same system, cost and sun (S06 three-house comparison). */
export const compareUtilisation = (base: Omit<SimpleInput, "utilisation">, levels: number[]): (SimpleResult & { utilisation: number })[] =>
  levels.map((utilisation) => ({ utilisation, ...simpleSavings({ ...base, utilisation }) }));

/** Energy-charge-only monthly bill (the episode's simplification: kWh × one illustrative rate). */
export const energyOnlyBill = (kwh: number, rate: number): number => nonNeg(kwh, "kWh") * nonNeg(rate, "rate");

// ---------------------------------------------------------------------------------------------------------------
// Mode B · tariffs and bills
// ---------------------------------------------------------------------------------------------------------------

export interface TariffBlock {
  /** Upper bound of the block in kWh per month (inclusive); null = no upper bound. */
  upTo: number | null;
  rate: number;
}
export interface ProgressiveTariff {
  kind: "progressive";
  label: string;
  blocks: TariffBlock[];
  /** Ft (THB/kWh), applied to every kWh. */
  ftPerKwh: number;
  /** Monthly service charge (THB). */
  serviceCharge: number;
  /** VAT rate, e.g. 0.07. */
  vat: number;
}
export interface TouTariff {
  kind: "tou";
  label: string;
  onPeakRate: number;
  offPeakRate: number;
  ftPerKwh: number;
  serviceCharge: number;
  vat: number;
}
export type Tariff = ProgressiveTariff | TouTariff;

export interface BillBreakdown {
  kwh: number;
  energy: number;
  ft: number;
  service: number;
  beforeVat: number;
  vat: number;
  total: number;
}

export function progressiveEnergyCharge(blocks: TariffBlock[], kwh: number): number {
  nonNeg(kwh, "kWh");
  let charge = 0;
  let lower = 0;
  for (const b of blocks) {
    const upper = b.upTo ?? Infinity;
    if (upper < lower) throw new Error("tariff blocks must be in ascending order");
    const inBlock = Math.max(0, Math.min(kwh, upper) - lower);
    charge += inBlock * nonNeg(b.rate, "block rate");
    lower = upper;
    if (kwh <= upper) break;
  }
  if (kwh > lower) throw new Error("the last tariff block must have no upper bound");
  return charge;
}

/** Monthly bill. For TOU pass { onPeakKwh, offPeakKwh }. */
export function monthlyBill(t: Tariff, use: number | { onPeakKwh: number; offPeakKwh: number }): BillBreakdown {
  let kwh: number;
  let energy: number;
  if (t.kind === "progressive") {
    if (typeof use !== "number") throw new Error("a progressive tariff takes total kWh");
    kwh = nonNeg(use, "kWh");
    energy = progressiveEnergyCharge(t.blocks, kwh);
  } else {
    if (typeof use === "number") throw new Error("a TOU tariff takes { onPeakKwh, offPeakKwh }");
    const on = nonNeg(use.onPeakKwh, "on-peak kWh");
    const off = nonNeg(use.offPeakKwh, "off-peak kWh");
    kwh = on + off;
    energy = on * t.onPeakRate + off * t.offPeakRate;
  }
  const ft = kwh * t.ftPerKwh; // Ft can be negative in some periods; it is applied as published
  const service = nonNeg(t.serviceCharge, "service charge");
  const beforeVat = energy + ft + service;
  const vat = beforeVat * nonNeg(t.vat, "VAT");
  return { kwh, energy, ft, service, beforeVat, vat, total: beforeVat + vat };
}

export interface BillComparison {
  before: BillBreakdown;
  after: BillBreakdown;
  saving: number;
  /** Saving per avoided kWh (THB/kWh) — the real marginal value of solar on this bill. */
  savingPerKwh: number;
}

/** Bill before and after solar replaces `offsetKwh` of purchased energy in the month (progressive tariff). */
export function billBeforeAfter(t: ProgressiveTariff, monthlyKwh: number, offsetKwh: number): BillComparison {
  nonNeg(offsetKwh, "offset kWh");
  if (offsetKwh > monthlyKwh) throw new Error("solar cannot replace more energy than the house buys");
  const before = monthlyBill(t, monthlyKwh);
  const after = monthlyBill(t, monthlyKwh - offsetKwh);
  const saving = before.total - after.total;
  return { before, after, saving, savingPerKwh: offsetKwh > 0 ? saving / offsetKwh : 0 };
}

/**
 * Residential tariff after the September 2026 revision (household using > 150 kWh/month), as published by PEA on
 * 11 Sep 2026 (energy blocks, excl. service charge, Ft and VAT). Ft = 0.1623 THB/kWh (ERC, Sep–Dec 2026 billing).
 * Service charge 24.62 THB/month is a third-party figure NOT confirmed on the utility page → needs human review.
 * Reference data for the calculator; the episode never shows it as "the official tariff".
 */
export const TH_RESIDENTIAL_2026_09: ProgressiveTariff = {
  kind: "progressive",
  label: "บ้านอยู่อาศัย ใช้เกิน 150 หน่วย/เดือน (ก.ย. 2569, ตรวจสอบก่อนใช้)",
  blocks: [
    { upTo: 200, rate: 3.0 },
    { upTo: 400, rate: 4.1584 },
    { upTo: null, rate: 4.3583 },
  ],
  ftPerKwh: 0.1623,
  serviceCharge: 24.62,
  vat: 0.07,
};

// ---------------------------------------------------------------------------------------------------------------
// Mode B · cash flow
// ---------------------------------------------------------------------------------------------------------------

export interface Replacement {
  year: number;
  cost: number;
  label: string;
}
export interface Financing {
  principal: number;
  /** Annual interest rate, e.g. 0.06. */
  annualRate: number;
  years: number;
}
export interface CashFlowInput {
  investment: number;
  /** Savings (THB) in year 1 at today's prices, before maintenance (e.g. Mode A annual gross, or 12 × bill saving). */
  year1Savings: number;
  /** Export revenue in year 1 (THB); default 0. Degrades with production; not escalated with retail prices. */
  year1ExportRevenue?: number;
  years: number;
  /** Production degradation per year, e.g. 0.005. Savings are assumed to scale with production (conservative). */
  degradation?: number;
  /** Electricity price escalation per year (can be 0 or negative). */
  escalation?: number;
  maintenancePerYear?: number;
  maintenanceEscalation?: number;
  replacements?: Replacement[];
  /** Discount rate for NPV / discounted payback, e.g. 0.05. */
  discountRate?: number;
  /** Kept separate from the project cash flow. */
  financing?: Financing;
}
export interface CashFlowRow {
  year: number;
  savings: number;
  exportRevenue: number;
  maintenance: number;
  replacement: number;
  net: number;
  cumulative: number;
  discountedNet: number;
  cumulativeDiscounted: number;
}
export interface LoanRow {
  year: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}
export interface CashFlowResult {
  rows: CashFlowRow[];
  /** Fractional years, interpolated inside the crossing year; null = not reached within the analysis period. */
  simplePaybackYears: number | null;
  discountedPaybackYears: number | null;
  totalNet: number;
  npv: number;
  /** (Σ net cash flow − investment) ÷ investment over the analysis period. */
  roi: number;
  irr: number | null;
  loan: LoanRow[] | null;
}

function paybackFrom(start: number, nets: number[]): number | null {
  let cum = start;
  for (let y = 0; y < nets.length; y++) {
    const n = nets[y]!;
    const next = cum + n;
    if (next >= 0 && cum < 0) return n > 0 ? y + -cum / n : y + 1;
    cum = next;
  }
  return start >= 0 ? 0 : null;
}

export function npvOf(rate: number, investment: number, nets: number[]): number {
  return nets.reduce((s, n, i) => s + n / Math.pow(1 + rate, i + 1), -investment);
}

/** IRR by bisection on [-0.99, 1]; null when NPV does not change sign. */
export function irrOf(investment: number, nets: number[]): number | null {
  let lo = -0.99, hi = 1;
  let flo = npvOf(lo, investment, nets), fhi = npvOf(hi, investment, nets);
  if (flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const f = npvOf(mid, investment, nets);
    if (Math.abs(f) < 1e-7) return mid;
    if (f * flo < 0) { hi = mid; fhi = f; } else { lo = mid; flo = f; }
  }
  return (lo + hi) / 2;
}

export function loanSchedule(f: Financing): LoanRow[] {
  const P = nonNeg(f.principal, "principal");
  const r = nonNeg(f.annualRate, "loan rate");
  const n = f.years;
  if (!(Number.isInteger(n) && n > 0)) throw new Error("loan years must be a positive integer");
  const payment = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
  const rows: LoanRow[] = [];
  let balance = P;
  for (let y = 1; y <= n; y++) {
    const interest = balance * r;
    const principal = payment - interest;
    balance = Math.max(0, balance - principal);
    rows.push({ year: y, payment, interest, principal, balance });
  }
  return rows;
}

export function cashFlow(i: CashFlowInput): CashFlowResult {
  const inv = nonNeg(i.investment, "investment");
  const s1 = nonNeg(i.year1Savings, "year-1 savings");
  const x1 = nonNeg(i.year1ExportRevenue ?? 0, "year-1 export revenue");
  const n = i.years;
  if (!(Number.isInteger(n) && n > 0 && n <= 50)) throw new Error("analysis period must be 1–50 whole years");
  const d = fraction(i.degradation ?? 0, "degradation");
  const e = i.escalation ?? 0;
  if (!Number.isFinite(e) || e <= -1) throw new Error("escalation must be > -100 %");
  const m = nonNeg(i.maintenancePerYear ?? 0, "maintenance");
  const me = i.maintenanceEscalation ?? 0;
  const r = i.discountRate ?? 0;
  if (!Number.isFinite(r) || r <= -1) throw new Error("discount rate must be > -100 %");
  for (const rep of i.replacements ?? []) {
    if (!(Number.isInteger(rep.year) && rep.year >= 1)) throw new Error("replacement year must be a whole year ≥ 1");
    nonNeg(rep.cost, "replacement cost");
  }
  const rows: CashFlowRow[] = [];
  let cum = -inv, cumD = -inv;
  for (let y = 1; y <= n; y++) {
    const prod = Math.pow(1 - d, y - 1);
    const savings = s1 * prod * Math.pow(1 + e, y - 1);
    const exportRevenue = x1 * prod;
    const maintenance = m * Math.pow(1 + me, y - 1);
    const replacement = (i.replacements ?? []).filter((rep) => rep.year === y).reduce((s, rep) => s + rep.cost, 0);
    const net = savings + exportRevenue - maintenance - replacement;
    const discountedNet = net / Math.pow(1 + r, y);
    cum += net;
    cumD += discountedNet;
    rows.push({ year: y, savings, exportRevenue, maintenance, replacement, net, cumulative: cum, discountedNet, cumulativeDiscounted: cumD });
  }
  const nets = rows.map((x) => x.net);
  const totalNet = nets.reduce((a, b) => a + b, 0);
  return {
    rows,
    simplePaybackYears: paybackFrom(-inv, nets),
    discountedPaybackYears: paybackFrom(-inv, rows.map((x) => x.discountedNet)),
    totalNet,
    npv: npvOf(r, inv, nets),
    roi: inv > 0 ? (totalNet - inv) / inv : 0,
    irr: inv > 0 ? irrOf(inv, nets) : null,
    loan: i.financing ? loanSchedule(i.financing) : null,
  };
}
