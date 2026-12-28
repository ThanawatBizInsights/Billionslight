/**
 * Solar sizing + 24-hour energy balance (EP009 Solar_Sizing, generic and reusable). Pure, deterministic functions.
 *
 * Yield — two SEPARATE methods; never combine them (that would count system losses twice):
 *   A · net specific yield : E_day (kWh) = array (kWp) × net yield (kWh/kWp/day)        — losses already included
 *   B · peak sun hours     : E_day (kWh) = array (kWp) × peak sun hours (h/day) × PR     — PR applied once
 * Peak sun hours are the daily irradiation expressed as hours at 1 kW/m² — NOT the length of daylight.
 *
 * Preliminary sizing (an energy-matching estimate, not an optimised design):
 *   array (kWp)  = target daily solar energy ÷ net yield
 *   panels       = ceil(array W ÷ panel W)            rounded array = panels × panel W
 *
 * Day simulation (fixed time step, power in kW, energy = Σ P × Δt):
 *   PV available = generation shape × array, clipped at the inverter AC limit (clipping tracked separately)
 *   direct use   = min(PV, load) at every step     (never from daily totals)
 *   surplus      → battery charge (if any, within power and SOC limits) → export (within the export limit)
 *                  → curtailed (zero export / limit reached: potential that was never generated)
 *   deficit      → battery discharge (if any) → grid import
 * The battery here is charged from PV surplus only, so all discharged energy is solar energy.
 *
 * Ratios (denominators stated explicitly; 0 when the denominator is 0):
 *   self-consumption = (direct + battery charge) ÷ PV actually generated
 *   self-sufficiency = (direct + battery discharge) ÷ household load
 * Illustrative only: real generation depends on weather, orientation, tilt, temperature, shading and equipment.
 */

const nonNeg = (v: number, name: string) => {
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a finite, non-negative number (got ${v})`);
  return v;
};

/** Monthly → average daily energy (kWh). */
export const dailyFromMonthly = (kwhPerMonth: number, days = 30): number => {
  nonNeg(kwhPerMonth, "monthly energy");
  if (!(days > 0)) throw new Error("days must be > 0");
  return kwhPerMonth / days;
};

export type YieldMethod =
  | { method: "net-yield"; kwhPerKwpDay: number }
  | { method: "peak-sun-hours"; peakSunHours: number; performanceRatio: number };

/** Net specific yield (kWh/kWp/day) of a yield method. Method B applies its PR exactly once. */
export function netYieldOf(y: YieldMethod): number {
  const o = y as Record<string, unknown>;
  if (y.method === "net-yield") {
    if ("performanceRatio" in o || "peakSunHours" in o) throw new Error("net-yield already includes losses: do not add peak sun hours or a performance ratio");
    return nonNeg(y.kwhPerKwpDay, "net yield");
  }
  if (y.method === "peak-sun-hours") {
    if ("kwhPerKwpDay" in o) throw new Error("use either a net yield or peak sun hours × PR, not both");
    const pr = nonNeg(y.performanceRatio, "performance ratio");
    if (pr > 1) throw new Error("performance ratio must be ≤ 1");
    if (y.peakSunHours > 24) throw new Error("peak sun hours cannot exceed 24 h");
    return nonNeg(y.peakSunHours, "peak sun hours") * pr;
  }
  throw new Error(`unknown yield method ${(o as { method?: unknown }).method}`);
}

/** Daily PV energy (kWh) of an array under one yield method. */
export const dailySolarKwh = (arrayKwp: number, y: YieldMethod): number => nonNeg(arrayKwp, "array kWp") * netYieldOf(y);

/** Preliminary array capacity (kWp) for a daily solar-energy target. */
export function preliminaryArrayKwp(targetKwhPerDay: number, netYield: number): number {
  nonNeg(targetKwhPerDay, "target energy");
  if (!(netYield > 0)) throw new Error("net yield must be > 0");
  return targetKwhPerDay / netYield;
}

/** Panel count = ceil(array W ÷ panel W) (a tiny tolerance keeps exact multiples exact). */
export function panelCount(arrayKwp: number, panelWp: number): number {
  nonNeg(arrayKwp, "array kWp");
  if (!(panelWp > 0)) throw new Error("panel Wp must be > 0");
  return Math.max(0, Math.ceil((arrayKwp * 1000) / panelWp - 1e-9)) + 0;
}

export const roundedArrayKwp = (panels: number, panelWp: number): number => (nonNeg(panels, "panels") * nonNeg(panelWp, "panel Wp")) / 1000;

export interface SizingResult {
  targetKwh: number;
  netYield: number;
  preliminaryKwp: number;
  panelWp: number;
  panels: number;
  arrayKwp: number;
  estimatedDailyKwh: number;
}

/** The whole preliminary chain: target → kWp → panels → rounded kWp → estimated daily energy. */
export function sizeArray(targetKwhPerDay: number, y: YieldMethod, panelWp: number): SizingResult {
  const netYield = netYieldOf(y);
  const preliminaryKwp = preliminaryArrayKwp(targetKwhPerDay, netYield);
  const panels = panelCount(preliminaryKwp, panelWp);
  const arrayKwp = roundedArrayKwp(panels, panelWp);
  return { targetKwh: targetKwhPerDay, netYield, preliminaryKwp, panelWp, panels, arrayKwp, estimatedDailyKwh: arrayKwp * netYield };
}

// ── generation shape ──────────────────────────────────────────────────────────────────────────────────────────

export interface SunWindow {
  /** Clock hours (0–24) of the first and last non-zero generation (illustrative clear-day shape). */
  sunrise: number;
  sunset: number;
  /** Shape exponent of sin(π x)^k: 1 = broad, 2 = peaky. */
  sharpness: number;
}
export const DEFAULT_SUN: SunWindow = { sunrise: 6, sunset: 18, sharpness: 1.5 };

const shapeAt = (h: number, sun: SunWindow) => {
  if (h <= sun.sunrise || h >= sun.sunset) return 0;
  return Math.sin((Math.PI * (h - sun.sunrise)) / (sun.sunset - sun.sunrise)) ** sun.sharpness;
};

/** Integral of the unit shape over a day (h), by the same midpoint rule the simulation uses. */
function shapeIntegral(sun: SunWindow, stepH: number): number {
  let s = 0;
  for (let t = stepH / 2; t < 24; t += stepH) s += shapeAt(t, sun) * stepH;
  return s;
}

/** PV power per kWp (kW/kWp) at clock hour h, scaled so the day integrates to `netYield` kWh/kWp. */
export function pvPowerPerKwp(h: number, netYield: number, sun: SunWindow = DEFAULT_SUN, stepH = 0.25): number {
  const total = shapeIntegral(sun, stepH);
  return total > 0 ? (shapeAt(((h % 24) + 24) % 24, sun) * netYield) / total : 0;
}

// ── household load ───────────────────────────────────────────────────────────────────────────────────────────

/** 24 hourly average powers (kW), index = clock hour. Energy per day = Σ values × 1 h. */
export type HourlyLoad = number[];

export const loadEnergyKwh = (load: HourlyLoad, from = 0, to = 24): number => {
  let e = 0;
  for (let h = Math.max(0, Math.floor(from)); h < Math.min(24, Math.ceil(to)); h++) e += nonNeg(load[h] ?? 0, "load kW");
  return e;
};

/**
 * Scale a 24-hour shape so daytime (dayFrom–dayTo) and night-time totals hit the given kWh exactly.
 * Hour weights inside each period keep their relative shape (e.g. an evening peak).
 */
export function loadFromShape(shape: number[], dayKwh: number, nightKwh: number, dayFrom = 6, dayTo = 18): HourlyLoad {
  if (shape.length !== 24) throw new Error("a load shape needs 24 hourly weights");
  const isDay = (h: number) => h >= dayFrom && h < dayTo;
  const sum = (pred: (h: number) => boolean) => shape.reduce((s, w, h) => s + (pred(h) ? nonNeg(w, "weight") : 0), 0);
  const dW = sum(isDay);
  const nW = sum((h) => !isDay(h));
  if ((dayKwh > 0 && dW === 0) || (nightKwh > 0 && nW === 0)) throw new Error("load shape has no weight in a period with energy");
  return shape.map((w, h) => (isDay(h) ? (dW ? (w * dayKwh) / dW : 0) : nW ? (w * nightKwh) / nW : 0));
}

/** Illustrative EP009 shapes (relative weights per clock hour). */
export const LOAD_SHAPES = {
  /** Working from home / shop / air-conditioning in the day: broad daytime plateau, modest evening. */
  dayHeavy: [0.5, 0.45, 0.45, 0.45, 0.45, 0.5, 0.8, 1.2, 1.6, 1.9, 2.0, 2.0, 2.0, 2.0, 2.0, 1.9, 1.7, 1.4, 1.2, 1.1, 1.0, 0.9, 0.7, 0.6],
  /** Out in the day, home in the evening: low daytime base, evening and night air-conditioning. */
  nightHeavy: [1.4, 1.3, 1.2, 1.1, 1.0, 0.9, 0.7, 0.5, 0.35, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.35, 0.45, 0.8, 1.6, 2.0, 2.0, 1.9, 1.8, 1.6],
} as const;

// ── day simulation ───────────────────────────────────────────────────────────────────────────────────────────

export interface DayBattery {
  capacityKwh: number;
  /** SOC 0–1 at 00:00, minimum SOC, maximum SOC. */
  startSoc: number;
  minSoc: number;
  maxSoc?: number;
  maxChargeKw: number;
  maxDischargeKw: number;
  chargeEfficiency: number;
  dischargeEfficiency: number;
}

export interface DayInput {
  arrayKwp: number;
  yield: YieldMethod;
  load: HourlyLoad;
  /** Inverter AC output limit (kW); omit = no clipping. */
  inverterAcKw?: number;
  /** Export allowed at the grid point (kW): undefined = no limit, 0 = zero export. */
  exportLimitKw?: number;
  battery?: DayBattery;
  sun?: SunWindow;
  /** Simulation step in hours (default 0.25 h = 15 min). */
  stepH?: number;
}

export interface DayStep {
  /** Clock hour at the start of the step. */
  h: number;
  pvAvailableKw: number;
  clippedKw: number;
  pvActualKw: number;
  loadKw: number;
  directKw: number;
  chargeKw: number;
  dischargeKw: number;
  exportKw: number;
  importKw: number;
  curtailedKw: number;
  soc: number | null;
}

export interface DayTotals {
  /** Generation potential before clipping. */
  pvPotentialKwh: number;
  clippedKwh: number;
  /** Generation potential after clipping (what the inverter could deliver). */
  pvAvailableKwh: number;
  /** Energy actually generated (= direct + charge + export). */
  pvActualKwh: number;
  curtailedKwh: number;
  loadKwh: number;
  directKwh: number;
  chargeKwh: number;
  dischargeKwh: number;
  exportKwh: number;
  importKwh: number;
  selfConsumption: number;
  selfSufficiency: number;
  endSoc: number | null;
}

export interface DayResult {
  steps: DayStep[];
  totals: DayTotals;
}

const ratio = (a: number, b: number) => (b > 1e-9 ? a / b : 0);

export function simulateDay(input: DayInput): DayResult {
  const stepH = input.stepH ?? 0.25;
  if (!(stepH > 0) || 24 % stepH > 1e-9) throw new Error("stepH must divide 24 h");
  if (input.load.length !== 24) throw new Error("load must have 24 hourly values");
  const netYield = netYieldOf(input.yield);
  const sun = input.sun ?? DEFAULT_SUN;
  const integral = shapeIntegral(sun, stepH);
  const acMax = input.inverterAcKw ?? Infinity;
  const exportMax = input.exportLimitKw ?? Infinity;
  const b = input.battery;
  let socKwh = b ? b.capacityKwh * b.startSoc : 0;
  const steps: DayStep[] = [];
  const T = { pvPotentialKwh: 0, clippedKwh: 0, pvAvailableKwh: 0, pvActualKwh: 0, curtailedKwh: 0, loadKwh: 0, directKwh: 0, chargeKwh: 0, dischargeKwh: 0, exportKwh: 0, importKwh: 0 };
  const n = Math.round(24 / stepH);
  for (let i = 0; i < n; i++) {
    const h = i * stepH;
    const mid = h + stepH / 2;
    const potential = integral > 0 ? (shapeAt(mid, sun) * netYield * nonNeg(input.arrayKwp, "array kWp")) / integral : 0;
    const pv = Math.min(potential, acMax);
    const load = nonNeg(input.load[Math.floor(h)] ?? 0, "load kW");
    const direct = Math.min(pv, load);
    let surplus = pv - direct;
    let deficit = load - direct;
    let charge = 0;
    let discharge = 0;
    if (b) {
      const room = b.capacityKwh * (b.maxSoc ?? 1) - socKwh;
      charge = Math.max(0, Math.min(surplus, b.maxChargeKw, room / (b.chargeEfficiency * stepH)));
      surplus -= charge;
      socKwh += charge * b.chargeEfficiency * stepH;
      const avail = socKwh - b.capacityKwh * b.minSoc;
      discharge = Math.max(0, Math.min(deficit, b.maxDischargeKw, (avail * b.dischargeEfficiency) / stepH));
      deficit -= discharge;
      socKwh -= (discharge / b.dischargeEfficiency) * stepH;
    }
    const exp = Math.min(surplus, exportMax);
    const curtailed = surplus - exp;
    const actual = direct + charge + exp;
    steps.push({ h, pvAvailableKw: pv, clippedKw: potential - pv, pvActualKw: actual, loadKw: load, directKw: direct, chargeKw: charge, dischargeKw: discharge, exportKw: exp, importKw: deficit, curtailedKw: curtailed, soc: b ? socKwh / b.capacityKwh : null });
    T.pvPotentialKwh += potential * stepH;
    T.clippedKwh += (potential - pv) * stepH;
    T.pvAvailableKwh += pv * stepH;
    T.pvActualKwh += actual * stepH;
    T.curtailedKwh += curtailed * stepH;
    T.loadKwh += load * stepH;
    T.directKwh += direct * stepH;
    T.chargeKwh += charge * stepH;
    T.dischargeKwh += discharge * stepH;
    T.exportKwh += exp * stepH;
    T.importKwh += deficit * stepH;
  }
  return {
    steps,
    totals: {
      ...T,
      selfConsumption: ratio(T.directKwh + T.chargeKwh, T.pvActualKwh),
      selfSufficiency: ratio(T.directKwh + T.dischargeKwh, T.loadKwh),
      endSoc: b ? socKwh / b.capacityKwh : null,
    },
  };
}
