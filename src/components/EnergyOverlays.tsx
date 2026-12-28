/**
 * Power-and-energy overlays (EP006, reusable). Every number is COMPUTED from the overlay's power profile(s) or
 * appliance items with src/engine/energy-flow/energy.ts on a SIMULATED clock (overlay `countdown`: story hours
 * mapped onto frames, independent of video time). Labels are the only hand-typed text.
 *
 *  - "power-meter":       instantaneous power — the sum of the active `items` (appliances switching on/off) or the
 *                         first profile at the simulated time; readout + bar up to `maxKw`.
 *  - "energy-counter":    accumulated energy of the first profile (Σ P × Δt) + simulated clock; never resets.
 *  - "power-time-graph":  step graph of the first profile with a moving cursor; the shaded area equals the counter
 *                         (style "bars": interval bars with each interval's kWh, e.g. a solar day).
 *  - "equal-energy":      2–3 profiles on COMMON axes (so areas compare) with independent simulated clocks that
 *                         all finish together; each shows its own elapsed time and energy.
 *  - "bill-card":         illustrative bill: kW × h/day → kWh/day → × days → kWh (หน่วย) → × ASSUMED rate; footnote.
 *
 * Colours only from the approved tokens (ENERGY_FLOW_COLORS); the overlay `color` picks the category.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { consumption, energyAt, fmt, formatPower, illustrativeCost, powerAt, profileHours, segmentEnergies, type PowerProfile } from "../engine/energy-flow/energy";
import { formatClock, parseClock } from "../engine/energy-flow/soc";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";
import { countdownHoursAt } from "./SizingOverlays";

type Overlay = Scene["overlays"][number];
const PANEL = "rgba(14,26,51,0.88)";
const ink = "#F8FAFC";
const muted = "#94A3B8";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const colorOf = (o: Pick<Overlay, "color">, fallback: string) => (o.color ? C[o.color] : fallback);

// ------------------------------------------------------------------ pure helpers (tested)
export const profileOf = (o: Pick<Overlay, "profiles">, i = 0): PowerProfile => (o.profiles?.[i]?.segments ?? []) as PowerProfile;

/** Simulated hours elapsed for the overlay at a frame (0 … countdown.hours). */
export const simHoursAt = (o: Pick<Overlay, "from" | "countdown">, frame: number) => countdownHoursAt(o, frame);

/** Clock text for the simulated time (clockStart + elapsed), or null when the overlay has no start time. */
export const simClockText = (o: Pick<Overlay, "clockStart">, hours: number): string | null =>
  o.clockStart ? formatClock(parseClock(o.clockStart) + hours) : null;

/** power-meter value (kW) at a frame: active items (relative frames) or the first profile at the simulated time. */
export function meterKwAt(o: Pick<Overlay, "from" | "items" | "profiles" | "countdown">, frame: number): number {
  if (o.items?.length) {
    const rel = frame - o.from;
    return o.items.reduce((s, it) => (rel >= it.from && (it.off === undefined || rel < it.off) ? s + it.kw : s), 0);
  }
  return powerAt(profileOf(o), simHoursAt(o, frame));
}

/** energy-counter / power-time-graph state at a frame. */
export function energyStateAt(o: Pick<Overlay, "from" | "profiles" | "countdown">, frame: number, i = 0) {
  const p = profileOf(o, i);
  const t = Math.min(simHoursAt(o, frame), profileHours(p));
  return { hours: t, kw: powerAt(p, t === profileHours(p) && t > 0 ? t - 1e-9 : t), kwh: energyAt(p, t), totalKwh: energyAt(p, profileHours(p)) };
}

/** equal-energy: each profile runs on its own clock; all finish when the shared countdown finishes. */
export function equalEnergyAt(o: Pick<Overlay, "from" | "profiles" | "countdown">, frame: number) {
  const f = o.countdown ? simHoursAt(o, frame) / o.countdown.hours : 1;
  return (o.profiles ?? []).map((pr, i) => {
    const p = profileOf(o, i);
    const total = profileHours(p);
    const t = total * f;
    return { label: pr.label, sublabel: pr.sublabel, profile: p, totalHours: total, hours: t, kwh: energyAt(p, t), totalKwh: energyAt(p, total) };
  });
}

/** bill-card numbers (all computed). */
export function billAt(o: Pick<Overlay, "bill">) {
  if (!o.bill) return null;
  const { kw, hoursPerDay, days, rate } = o.bill;
  const c = consumption(kw, hoursPerDay, days);
  return { ...o.bill, ...c, cost: illustrativeCost(c.monthlyKwh, rate) };
}

// ------------------------------------------------------------------ shared pieces
const Panel = ({ u, children, width }: { u: number; children: React.ReactNode; width?: number }) => (
  <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${18 * u}px ${24 * u}px`, display: "flex", flexDirection: "column", gap: 10 * u, ...(width ? { width: width * u } : {}) }}>{children}</div>
);
const Title = ({ text, u }: { text?: string; u: number }) => (text ? <span style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600, lineHeight: 1.25 }}>{text}</span> : null);
const hoursText = (h: number) => {
  const m = Math.round(h * 60);
  if (m < 60) return `${m} นาที`;
  return m % 60 === 0 ? `${m / 60} ชม.` : `${Math.floor(m / 60)} ชม. ${m % 60} นาที`;
};

// ------------------------------------------------------------------ power meter
export function PowerMeter({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const kw = meterKwAt(o, frame);
  const max = o.maxKw ?? 5;
  const col = colorOf(o, C.householdLoad);
  return (
    <Panel u={u} width={o.style === "compact" ? 420 : 620}>
      <Title text={o.text ?? "กำลังไฟฟ้าขณะนี้"} u={u} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 * u }}>
        <span style={{ color: col, fontSize: 74 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{fmt(kw, 2)}</span>
        <span style={{ color: ink, fontSize: 36 * u, fontWeight: 700 }}>kW</span>
        {o.unit === "W" ? <span style={{ color: muted, fontSize: 28 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>= {fmt(kw * 1000, 0)} W</span> : null}
      </div>
      <div style={{ height: 18 * u, borderRadius: 9 * u, background: "rgba(255,255,255,0.12)", overflow: "hidden", border: `${2 * u}px solid rgba(15,39,71,0.9)` }}>
        <div style={{ width: `${Math.min(kw / max, 1) * 100}%`, height: "100%", background: col }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", color: muted, fontSize: 20 * u, fontWeight: 600 }}>
        <span>0</span>
        <span>{fmt(max, 1)} kW</span>
      </div>
    </Panel>
  );
}

// ------------------------------------------------------------------ energy counter
export function EnergyCounter({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const s = energyStateAt(o, frame);
  const clock = simClockText(o, s.hours);
  const col = colorOf(o, C.batteryDC);
  return (
    <Panel u={u} width={o.style === "compact" ? 420 : 620}>
      <Title text={o.text ?? "พลังงานไฟฟ้าสะสม"} u={u} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 * u }}>
        <span style={{ color: col, fontSize: 74 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{fmt(s.kwh, 2)}</span>
        <span style={{ color: ink, fontSize: 36 * u, fontWeight: 700 }}>kWh</span>
      </div>
      <span style={{ color: ink, fontSize: 26 * u, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {clock ? `เวลาจำลอง ${clock}` : "เวลาจำลอง"} · ผ่านไป {hoursText(s.hours)}
      </span>
    </Panel>
  );
}

// ------------------------------------------------------------------ power-time graph
function Graph({ p, t, maxKw, maxH, col, bars, u, w, h, clockStart }: { p: PowerProfile; t: number; maxKw: number; maxH: number; col: string; bars: boolean; u: number; w: number; h: number; clockStart?: string }) {
  const L = 70 * u, B = 44 * u, T = 34 * u, R = 16 * u;
  const W = w - L - R, H = h - T - B;
  const x = (hr: number) => L + (hr / maxH) * W;
  const y = (kw: number) => T + H - (kw / maxKw) * H;
  const segs: { a: number; b: number; kw: number; e: number }[] = [];
  let a = 0;
  const es = segmentEnergies(p);
  p.forEach((s, i) => { segs.push({ a, b: a + s.hours, kw: s.kw, e: es[i]! }); a += s.hours; });
  const tickStep = maxH <= 4 ? 1 : 2;
  const ticks: number[] = [];
  for (let k = 0; k <= maxH + 1e-9; k += tickStep) ticks.push(k);
  const fs = 20 * u;
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <line x1={L} y1={T + H} x2={L + W} y2={T + H} stroke={muted} strokeWidth={2 * u} />
      <line x1={L} y1={T} x2={L} y2={T + H} stroke={muted} strokeWidth={2 * u} />
      <text x={L - 10 * u} y={T + 6 * u} fill={muted} fontSize={fs} textAnchor="end">{fmt(maxKw, 1)}</text>
      <text x={L - 10 * u} y={T + H} fill={muted} fontSize={fs} textAnchor="end">0</text>
      <text x={L + 4 * u} y={T - 10 * u} fill={muted} fontSize={fs}>kW</text>
      {ticks.map((k) => (
        <text key={k} x={x(k)} y={T + H + 30 * u} fill={muted} fontSize={fs} textAnchor={k === 0 ? "start" : k >= maxH - 1e-9 ? "end" : "middle"}>{clockStart ? formatClock(parseClock(clockStart) + k) : `${k}`}</text>
      ))}
      {segs.map((s, i) => {
        const filled = Math.max(0, Math.min(t, s.b) - s.a);
        const gap = bars ? 4 * u : 0;
        return (
          <g key={i}>
            <rect x={x(s.a) + gap} y={y(s.kw)} width={Math.max(0, x(s.b) - x(s.a) - 2 * gap)} height={T + H - y(s.kw)} fill="none" stroke={col} strokeOpacity={0.45} strokeWidth={2 * u} strokeDasharray={`${6 * u} ${5 * u}`} />
            {filled > 0 ? <rect x={x(s.a) + gap} y={y(s.kw)} width={Math.max(0, x(s.a + filled) - x(s.a) - (filled >= s.b - s.a ? 2 * gap : gap))} height={T + H - y(s.kw)} fill={col} fillOpacity={0.7} /> : null}
            {bars && t >= s.b - 1e-9 ? <text x={(x(s.a) + x(s.b)) / 2} y={y(s.kw) - 8 * u} fill={ink} fontSize={fs} fontWeight={700} textAnchor="middle">{fmt(s.e, 2)} kWh</text> : null}
          </g>
        );
      })}
      {!bars && t > 0 ? (
        <text x={Math.min(t, a) > maxH * 0.55 ? x(Math.min(t, a)) - 10 * u : x(Math.min(t, a)) + 10 * u} textAnchor={Math.min(t, a) > maxH * 0.55 ? "end" : "start"} y={Math.max(y(powerAt(p, Math.min(t, a) - 1e-9)) - 10 * u, T + 18 * u)} fill={ink} fontSize={fs * 1.15} fontWeight={800}>{`พื้นที่ = ${fmt(energyAt(p, t), 2)} kWh`}</text>
      ) : null}
      {t > 0 && t < a ? <line x1={x(t)} y1={T} x2={x(t)} y2={T + H} stroke={ink} strokeWidth={3 * u} /> : null}
    </svg>
  );
}

export function PowerTimeGraph({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const p = profileOf(o);
  const s = energyStateAt(o, frame);
  const col = colorOf(o, C.inverterAC);
  const maxKw = o.maxKw ?? Math.max(1, Math.ceil(Math.max(...p.map((q) => q.kw), 0)));
  const maxH = Math.max(profileHours(p), o.countdown?.hours ?? 0);
  const clock = simClockText(o, s.hours);
  return (
    <Panel u={u}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 * u, alignItems: "baseline" }}>
        <Title text={o.text ?? "กำลังไฟ × เวลา = พลังงาน"} u={u} />
        <span style={{ color: ink, fontSize: 26 * u, fontWeight: 700, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{clock ? `เวลาจำลอง ${clock}` : `เวลาจำลอง ${hoursText(s.hours)}`}</span>
      </div>
      <Graph p={p} t={s.hours} maxKw={maxKw} maxH={maxH} col={col} bars={o.style === "bars"} u={u} w={900 * u} h={360 * u} clockStart={o.clockStart} />
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 * u, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color: col, fontSize: 34 * u, fontWeight: 800 }}>{o.style === "bars" ? "กำลังไฟเฉลี่ย " : "กำลังไฟ "}{formatPower(s.kw, "kW")}</span>
        <span style={{ color: ink, fontSize: 34 * u, fontWeight: 800 }}>พลังงาน {fmt(s.kwh, 2)} kWh</span>
      </div>
    </Panel>
  );
}

// ------------------------------------------------------------------ equal energy
export function EqualEnergy({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const rows = equalEnergyAt(o, frame);
  if (!rows.length) return null;
  const maxKw = o.maxKw ?? Math.max(...rows.flatMap((r) => r.profile.map((s) => s.kw)), 0.1);
  const maxH = Math.max(...rows.map((r) => r.totalHours));
  const col = colorOf(o, C.inverterAC);
  return (
    <Panel u={u}>
      <Title text={o.text ?? "กำลังไฟต่างกัน · พลังงานเท่ากัน (เวลาจำลอง)"} u={u} />
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", gap: 2 * u, opacity: interpolate(frame - o.from, [i * 10, i * 10 + 12], [0, 1], clamp) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 * u, fontVariantNumeric: "tabular-nums" }}>
            <span style={{ color: ink, fontSize: 30 * u, fontWeight: 800 }}>{r.label}{r.sublabel ? <span style={{ color: muted, fontSize: 24 * u, fontWeight: 600 }}> · {r.sublabel}</span> : null}</span>
            <span style={{ color: col, fontSize: 30 * u, fontWeight: 800, whiteSpace: "nowrap" }}>{hoursText(r.hours)} · {fmt(r.kwh, 2)} kWh</span>
          </div>
          <Graph p={r.profile} t={r.hours} maxKw={maxKw} maxH={maxH} col={col} bars={false} u={u} w={900 * u} h={150 * u} />
        </div>
      ))}
    </Panel>
  );
}

// ------------------------------------------------------------------ bill card
export function BillCard({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const b = billAt(o);
  if (!b) return null;
  const rel = frame - o.from;
  const at = (i: number) => (o.steps?.[i] ? interpolate(rel, [o.steps[i]!.from, o.steps[i]!.from + 10], [0, 1], clamp) : 1);
  const row = (i: number, label: string, value: string, strong = false) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16 * u, opacity: at(i), borderTop: i ? `${2 * u}px solid rgba(148,163,184,0.25)` : "none", paddingTop: i ? 8 * u : 0 }}>
      <span style={{ color: muted, fontSize: 26 * u, fontWeight: 600 }}>{label}</span>
      <span style={{ color: strong ? C.solarDC : ink, fontSize: (strong ? 36 : 30) * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
  return (
    <Panel u={u} width={760}>
      <Title text={o.text ?? "ตัวอย่างสมมติ · ไม่ใช่บิลค่าไฟจริง"} u={u} />
      {row(0, `${fmt(b.kw, 2)} kW × ${fmt(b.hoursPerDay, 1)} ชม./วัน`, `${fmt(b.dailyKwh, 2)} kWh/วัน`)}
      {row(1, `× ${b.days} วัน`, `${fmt(b.monthlyKwh, 1)} kWh = ${fmt(b.monthlyKwh, 1)} หน่วย`)}
      {row(2, `× ${fmt(b.rate, 2)} บาท/หน่วย (สมมติ)`, `${fmt(b.cost, 0)} บาท`, true)}
      <span style={{ color: muted, fontSize: 21 * u, fontWeight: 600, lineHeight: 1.3, opacity: at(2) }}>
        {o.footnote ?? "*คิดเฉพาะค่าพลังงานแบบสมมติ · บิลจริงคิดอัตราขั้นบันได และมีค่า Ft ค่าบริการรายเดือน และ VAT"}
      </span>
    </Panel>
  );
}
