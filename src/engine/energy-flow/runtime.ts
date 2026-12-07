/**
 * Battery runtime estimates (generic, pure, deterministic — EP005 and later).
 *
 * A simplified CONSTANT-load model used by the battery-sizing overlays. It follows the same rules as the
 * SOC engine (soc.ts): energy taken from the battery = AC load ÷ discharge efficiency, and discharge stops
 * at the reserve SOC (the reserve stays in the battery — it is not lost). Power is checked against the
 * lower of the battery's maximum discharge power and the backup output limit; above it there is no valid
 * runtime (the system trips, see the overload behaviour in scenario.ts).
 *
 *   stored available = capacity × (start SOC − reserve SOC)
 *   deliverable AC   = stored available × discharge efficiency
 *   losses           = stored available − deliverable AC
 *   runtime (h)      = deliverable AC ÷ average AC load
 *
 * Illustrative only: real runtime depends on the load profile, settings, temperature and battery age.
 */

export interface RuntimeInput {
  /** Nominal capacity in kWh. */
  capacityKwh: number;
  /** Start state of charge 0–1. */
  startSoc: number;
  /** Discharge stops at this SOC 0–1 (minimum / backup reserve). */
  reserveSoc: number;
  /** Battery → AC efficiency 0–1. */
  dischargeEfficiency: number;
  /** Average AC load in kW (constant). */
  loadKw: number;
  /** Maximum continuous AC output in kW (battery and inverter backup limit). Omit for no limit. */
  maxOutputKw?: number;
}

export type RuntimeStatus = "ok" | "no-load" | "empty" | "over-limit";

export interface RuntimeEstimate {
  status: RuntimeStatus;
  /** Energy above the reserve, inside the battery (kWh). */
  storedKwh: number;
  /** Energy kept in the battery at the reserve (kWh). */
  reserveKwh: number;
  /** Conversion losses while delivering the stored energy (kWh). */
  lossesKwh: number;
  /** Energy delivered to AC loads (kWh). */
  deliverableKwh: number;
  /** Runtime in hours — null when there is no valid runtime (over-limit / no load). 0 when empty. */
  hours: number | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function estimateRuntime(p: RuntimeInput): RuntimeEstimate {
  const cap = Math.max(0, p.capacityKwh);
  const start = clamp01(p.startSoc);
  const reserve = clamp01(p.reserveSoc);
  const eff = clamp01(p.dischargeEfficiency);
  const storedKwh = cap * Math.max(0, start - reserve);
  const reserveKwh = cap * Math.min(start, reserve);
  const deliverableKwh = storedKwh * eff;
  const base = { storedKwh, reserveKwh, lossesKwh: storedKwh - deliverableKwh, deliverableKwh };
  if (p.maxOutputKw !== undefined && p.loadKw > p.maxOutputKw + 0.005) return { ...base, status: "over-limit", hours: null };
  if (!(p.loadKw > 0)) return { ...base, status: "no-load", hours: null };
  if (deliverableKwh <= 1e-9) return { ...base, status: "empty", hours: 0 };
  return { ...base, status: "ok", hours: deliverableKwh / p.loadKw };
}

export interface RuntimeProgress {
  /** SOC after `elapsedHours` (never below the reserve). */
  soc: number;
  /** Remaining runtime in hours (0 once the reserve is reached; null without a valid runtime). */
  remainingHours: number | null;
  /** AC energy delivered so far (kWh). */
  deliveredKwh: number;
  reachedReserve: boolean;
}

/** State after a constant load ran for `elapsedHours` (story time). */
export function runtimeProgress(p: RuntimeInput, elapsedHours: number): RuntimeProgress {
  const e = estimateRuntime(p);
  const start = clamp01(p.startSoc);
  if (e.hours === null) return { soc: start, remainingHours: null, deliveredKwh: 0, reachedReserve: false };
  const t = Math.min(Math.max(0, elapsedHours), e.hours);
  const deliveredKwh = p.loadKw * t;
  const drawn = p.dischargeEfficiency > 0 ? deliveredKwh / p.dischargeEfficiency : 0;
  const soc = p.capacityKwh > 0 ? Math.max(clamp01(p.reserveSoc), start - drawn / p.capacityKwh) : start;
  return { soc, remainingHours: e.hours - t, deliveredKwh, reachedReserve: elapsedHours >= e.hours - 1e-9 };
}

/** Hours → whole hours and minutes (rounded to the nearest minute). */
export function splitHours(hours: number): { h: number; m: number } {
  const total = Math.round(hours * 60);
  return { h: Math.floor(total / 60), m: total % 60 };
}

/** Thai duration text, e.g. 15.2 → "15 ชั่วโมง 12 นาที" (short: "15 ชม. 12 นาที"). */
export function formatDurationTh(hours: number, short = false): string {
  const { h, m } = splitHours(hours);
  const hu = short ? "ชม." : "ชั่วโมง";
  if (h === 0) return `${m} นาที`;
  return m === 0 ? `${h} ${hu}` : `${h} ${hu} ${m} นาที`;
}
