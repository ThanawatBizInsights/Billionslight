/**
 * Power and energy maths (EP006 Power_vs_Energy, reusable). Pure, deterministic functions — no rendering.
 *
 *  - Units: power in kW, time in hours, energy in kWh. W → kW ÷ 1,000; s → h ÷ 3,600; min → h ÷ 60.
 *  - Constant power: E (kWh) = P (kW) × t (h).
 *  - Changing power: a profile is a list of segments with a constant (average) power; the energy up to a simulated
 *    time t is Σ Pᵢ × Δtᵢ over the elapsed part of each segment (piecewise-constant integration).
 *  - Simulated (story) time is independent of video time: overlays map frames → hours with countdownHoursAt().
 *  - Costs use an ASSUMED rate supplied by the episode; never an official tariff.
 */

export interface PowerSegment {
  /** Constant (or interval-average) power in kW during this segment. */
  kw: number;
  /** Segment length in hours. */
  hours: number;
}
export type PowerProfile = PowerSegment[];

const check = (v: number, name: string) => {
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a finite, non-negative number (got ${v})`);
  return v;
};

export const wToKw = (w: number): number => check(w, "power (W)") / 1000;
export const kwToW = (kw: number): number => check(kw, "power (kW)") * 1000;
export const secondsToHours = (s: number): number => check(s, "time (s)") / 3600;
export const minutesToHours = (m: number): number => check(m, "time (min)") / 60;

/** Energy of a constant load: kW × h. */
export const energyKwh = (kw: number, hours: number): number => check(kw, "power (kW)") * check(hours, "time (h)");

export const profileHours = (p: PowerProfile): number => p.reduce((t, s) => t + check(s.hours, "segment hours"), 0);
export const profileEnergyKwh = (p: PowerProfile): number => p.reduce((e, s) => e + energyKwh(s.kw, s.hours), 0);

/** Instantaneous power at simulated time t (h). 0 outside the profile (before 0 or after its end). */
export function powerAt(p: PowerProfile, t: number): number {
  if (!(t >= 0)) return 0;
  let start = 0;
  for (const s of p) {
    if (t < start + s.hours) return s.kw;
    start += s.hours;
  }
  return 0;
}

/** Accumulated energy (kWh) from 0 to t: Σ Pᵢ × elapsed Δtᵢ. Monotonic, clamps at the profile end, never resets. */
export function energyAt(p: PowerProfile, t: number): number {
  if (!(t > 0)) return 0;
  let start = 0;
  let e = 0;
  for (const s of p) {
    const dt = Math.min(Math.max(t - start, 0), s.hours);
    e += energyKwh(s.kw, dt);
    start += s.hours;
    if (t <= start) break;
  }
  return e;
}

/** Energy of each segment (kWh), e.g. the solar-day intervals. */
export const segmentEnergies = (p: PowerProfile): number[] => p.map((s) => energyKwh(s.kw, s.hours));

/** A constant-load profile. */
export const constantProfile = (kw: number, hours: number): PowerProfile => [{ kw, hours }];

/** Average power over the profile (kW). */
export const averageKw = (p: PowerProfile): number => {
  const h = profileHours(p);
  return h > 0 ? profileEnergyKwh(p) / h : 0;
};

export interface Consumption {
  dailyKwh: number;
  monthlyKwh: number;
}
/** Daily and monthly energy of a load used `hoursPerDay` for `days` days. */
export function consumption(kw: number, hoursPerDay: number, days: number): Consumption {
  if (hoursPerDay > 24) throw new Error(`hoursPerDay must be ≤ 24 (got ${hoursPerDay})`);
  const dailyKwh = energyKwh(kw, hoursPerDay);
  return { dailyKwh, monthlyKwh: dailyKwh * check(days, "days") };
}

/** Illustrative energy-only cost at an ASSUMED flat rate (baht per kWh = per "หน่วย"). */
export const illustrativeCost = (kwh: number, ratePerKwh: number): number => check(kwh, "energy (kWh)") * check(ratePerKwh, "rate");

/** Thai/English number text with up to `d` decimals and thousands separators (e.g. 1,080 · 0.05 · 4.5). */
export const fmt = (v: number, d = 2): string => {
  const r = Math.round(v * 10 ** d) / 10 ** d;
  return r.toLocaleString("en-US", { maximumFractionDigits: d });
};
/** Power text: below 1 kW in W ("50 W"), otherwise kW ("3.5 kW"); `unit` forces one. */
export const formatPower = (kw: number, unit?: "W" | "kW"): string =>
  (unit ?? (kw < 1 && kw > 0 ? "W" : "kW")) === "W" ? `${fmt(kw * 1000, 0)} W` : `${fmt(kw, 2)} kW`;
