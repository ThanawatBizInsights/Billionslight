/**
 * Solar-sizing overlays (EP009, reusable). Every number is COMPUTED by src/engine/energy-flow/sizing.ts from the
 * overlay's `sizing` input (illustrative clear-day curve, net specific yield, hourly load shape); labels are the only
 * hand-typed text.
 *
 *  - "day-profile":    one house over 24 h — solar curve (yellow), household use (white bars), the part used directly
 *                      (min of solar and use per 15 min) shaded. With `countdown` + `clockStart` a cursor sweeps the
 *                      simulated clock and the counters accumulate up to it; without, the full day is shown.
 *                      `sizing.showLoad: false` draws the solar curve only, with its peak (e.g. "5 kWp ≠ 5 kW all day").
 *  - "sizing-compare": the same load and sun on 2–4 array sizes: available vs actually generated (curtailed part
 *                      hatched, never counted as generation), bought from the grid, and self-sufficiency
 *                      (= direct ÷ use, denominator stated).
 *
 * Colours only from the approved tokens (ENERGY_FLOW_COLORS).
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { LOAD_SHAPES, loadFromShape, simulateDay, type DayResult } from "../engine/energy-flow/sizing";
import { formatClock, parseClock } from "../engine/energy-flow/soc";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";
import { countdownHoursAt } from "./SizingOverlays";

type Overlay = Scene["overlays"][number];
type SizingInput = NonNullable<Overlay["sizing"]>;
const PANEL = "rgba(14,26,51,0.88)";
const ink = "#F8FAFC";
const muted = "#94A3B8";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const STEP = 0.25;

// ------------------------------------------------------------------ pure helpers (tested)
/** Thai-style 1-decimal number ("12.3"). */
export const n1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** Simulate the overlay's day (or one case of it) with the engine. */
export function sizingDay(s: SizingInput, arrayKwp = s.arrayKwp): DayResult {
  const load = loadFromShape([...LOAD_SHAPES[s.shape ?? "dayHeavy"]], s.dayKwh ?? 0, s.nightKwh ?? 0);
  return simulateDay({ arrayKwp, yield: { method: "net-yield", kwhPerKwpDay: s.netYield }, load, exportLimitKw: s.exportLimitKw, stepH: STEP });
}

/** Clock hour shown by a day-profile at a frame: clockStart + simulated hours (null = whole day, no cursor). */
export function dayCursorAt(o: Pick<Overlay, "from" | "countdown" | "clockStart">, frame: number): number | null {
  if (!o.countdown || !o.clockStart) return null;
  return Math.min(24, parseClock(o.clockStart) + countdownHoursAt(o, frame));
}

/** Totals accumulated from midnight up to clock hour `upTo` (null = the whole day). */
export function totalsUpTo(r: DayResult, upTo: number | null) {
  const end = upTo ?? 24;
  const t = { pv: 0, direct: 0, load: 0, export: 0, import: 0, curtailed: 0, actual: 0 };
  for (const s of r.steps) {
    const f = Math.max(0, Math.min(1, (end - s.h) / STEP));
    if (f <= 0) break;
    t.pv += s.pvAvailableKw * STEP * f;
    t.direct += s.directKw * STEP * f;
    t.load += s.loadKw * STEP * f;
    t.export += s.exportKw * STEP * f;
    t.import += s.importKw * STEP * f;
    t.curtailed += s.curtailedKw * STEP * f;
    t.actual += s.pvActualKw * STEP * f;
  }
  return t;
}

/** sizing-compare rows (all computed). */
export function compareRows(s: SizingInput) {
  return (s.cases ?? []).map((c) => {
    const T = sizingDay(s, c.arrayKwp).totals;
    return { label: c.label, arrayKwp: c.arrayKwp, available: T.pvAvailableKwh, actual: T.pvActualKwh, curtailed: T.curtailedKwh, import: T.importKwh, direct: T.directKwh, load: T.loadKwh, selfSufficiency: T.selfSufficiency };
  });
}

// ------------------------------------------------------------------ shared pieces
const Panel = ({ u, children, width }: { u: number; children: React.ReactNode; width: number }) => (
  <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${16 * u}px ${22 * u}px`, display: "flex", flexDirection: "column", gap: 8 * u, width: width * u }}>{children}</div>
);

// ------------------------------------------------------------------ day profile
export function DayProfile({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const s = o.sizing;
  if (!s) return null;
  const r = sizingDay(s);
  const cursor = dayCursorAt(o, frame);
  const t = totalsUpTo(r, cursor);
  const compact = o.style === "compact";
  const w = (compact ? 880 : 940) * u;
  const h = (compact ? 230 : 330) * u;
  const L = 56 * u, R = 14 * u, T = 26 * u, B = 34 * u;
  const W = w - L - R, H = h - T - B;
  const peak = Math.max(...r.steps.map((q) => q.pvAvailableKw));
  const maxKw = o.maxKw ?? Math.max(1, Math.ceil(Math.max(peak, s.showLoad ? Math.max(...r.steps.map((q) => q.loadKw)) : 0)));
  const x = (hr: number) => L + (hr / 24) * W;
  const y = (kw: number) => T + H - (Math.min(kw, maxKw) / maxKw) * H;
  const shown = (hr: number) => cursor === null || hr < cursor;
  const bw = (STEP / 24) * W;
  const fs = 19 * u;
  let path = "";
  r.steps.forEach((q, i) => { path += `${i ? "L" : "M"}${x(q.h + STEP / 2).toFixed(1)} ${y(q.pvAvailableKw).toFixed(1)}`; });
  const peakStep = r.steps.reduce((a, b) => (b.pvAvailableKw > a.pvAvailableKw ? b : a), r.steps[0]!);
  return (
    <Panel u={u} width={compact ? 920 : 980}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 14 * u }}>
        <span style={{ color: "#CBD5E1", fontSize: (compact ? 26 : 28) * u, fontWeight: 700 }}>{o.text ?? `ระบบ ${n1(s.arrayKwp)} kWp`}</span>
        {cursor !== null ? <span style={{ color: C.solarDC, fontSize: 28 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{formatClock(cursor)}</span> : null}
      </div>
      <svg width={w} height={h} style={{ display: "block" }}>
        <rect x={x(6)} y={T} width={x(18) - x(6)} height={H} fill={C.solarDC} fillOpacity={0.08} />
        <line x1={L} y1={T + H} x2={L + W} y2={T + H} stroke={muted} strokeWidth={2 * u} />
        <line x1={L} y1={T} x2={L} y2={T + H} stroke={muted} strokeWidth={2 * u} />
        <text x={L - 8 * u} y={T + 6 * u} fill={muted} fontSize={fs} textAnchor="end">{maxKw}</text>
        <text x={L - 8 * u} y={T + H} fill={muted} fontSize={fs} textAnchor="end">0</text>
        <text x={L + 6 * u} y={T - 8 * u} fill={muted} fontSize={fs}>kW</text>
        {[0, 6, 12, 18, 24].map((k) => (
          <text key={k} x={x(k)} y={T + H + 26 * u} fill={muted} fontSize={fs} textAnchor={k === 0 ? "start" : k === 24 ? "end" : "middle"}>{formatClock(k % 24 === 0 && k ? 24 : k)}</text>
        ))}
        {s.showLoad
          ? r.steps.map((q, i) => (shown(q.h) ? (
              <g key={i}>
                <rect x={x(q.h)} y={y(q.loadKw)} width={bw + 0.3} height={T + H - y(q.loadKw)} fill={C.householdLoad} fillOpacity={0.3} />
                {q.directKw > 0 ? <rect x={x(q.h)} y={y(q.directKw)} width={bw + 0.3} height={T + H - y(q.directKw)} fill={C.solarDC} fillOpacity={0.85} /> : null}
              </g>
            ) : null))
          : r.steps.map((q, i) => (shown(q.h) && q.pvAvailableKw > 0 ? <rect key={i} x={x(q.h)} y={y(q.pvAvailableKw)} width={bw + 0.3} height={T + H - y(q.pvAvailableKw)} fill={C.solarDC} fillOpacity={0.35} /> : null))}
        <path d={path} fill="none" stroke={C.solarDC} strokeWidth={3.5 * u} strokeDasharray={cursor === null ? undefined : `${6 * u} ${0}`} />
        {!s.showLoad && (cursor === null || cursor > peakStep.h) ? (
          <text x={x(peakStep.h)} y={y(peak) - 10 * u} fill={ink} fontSize={fs * 1.1} fontWeight={800} textAnchor="middle">{`สูงสุด ≈ ${n1(peak)} kW`}</text>
        ) : null}
        {cursor !== null && cursor < 24 ? <line x1={x(cursor)} y1={T} x2={x(cursor)} y2={T + H} stroke={ink} strokeWidth={3 * u} /> : null}
      </svg>
      {s.showLoad ? (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 * u, fontVariantNumeric: "tabular-nums", fontSize: (compact ? 25 : 28) * u, fontWeight: 800 }}>
          <span style={{ color: C.solarDC }}>ใช้ไฟโซลาร์โดยตรง {n1(t.direct)} หน่วย</span>
          <span style={{ color: ink }}>ใช้ไฟทั้งหมด {n1(t.load)} หน่วย</span>
        </div>
      ) : (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 * u, fontVariantNumeric: "tabular-nums", fontSize: 28 * u, fontWeight: 800 }}>
          <span style={{ color: C.solarDC }}>ผลิตได้ {n1(t.pv)} หน่วย</span>
          <span style={{ color: muted, fontSize: 22 * u, fontWeight: 600, alignSelf: "center" }}>ตัวอย่างสมมติ · วันแดดดี</span>
        </div>
      )}
    </Panel>
  );
}

// ------------------------------------------------------------------ sizing compare
export function SizingCompare({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const s = o.sizing;
  if (!s?.cases?.length) return null;
  const rows = compareRows(s);
  const max = Math.max(...rows.map((r) => r.available), 1);
  const barW = 560 * u;
  return (
    <Panel u={u} width={960}>
      <span style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 700 }}>{o.text ?? "ใช้ไฟเท่ากัน แดดเท่ากัน · ต่อวัน (ตัวอย่างสมมติ)"}</span>
      {rows.map((r, i) => {
        const a = interpolate(frame - o.from, [i * 14, i * 14 + 12], [0, 1], clamp);
        return (
          <div key={i} style={{ opacity: a, display: "flex", flexDirection: "column", gap: 4 * u, borderTop: i ? `${2 * u}px solid rgba(148,163,184,0.25)` : "none", paddingTop: i ? 8 * u : 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 * u }}>
              <span style={{ color: ink, fontSize: 32 * u, fontWeight: 800, width: 150 * u, flex: "none" }}>{r.label}</span>
              <div style={{ position: "relative", width: barW, height: 30 * u, borderRadius: 8 * u, border: `${2.5 * u}px solid ${C.solarDC}`, overflow: "hidden", flex: "none" }} >
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(r.available / max) * 100}%`, background: `repeating-linear-gradient(135deg, rgba(100,116,139,0.55) 0 ${6 * u}px, transparent ${6 * u}px ${12 * u}px)` }} />
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(r.actual / max) * 100}%`, background: C.solarDC }} />
              </div>
              <span style={{ color: muted, fontSize: 22 * u, fontWeight: 700, whiteSpace: "nowrap" }}>มีให้ใช้ {n1(r.available)}</span>
            </div>
            <div style={{ display: "flex", gap: 22 * u, fontSize: 24 * u, fontWeight: 700, fontVariantNumeric: "tabular-nums", paddingLeft: 166 * u, flexWrap: "wrap" }}>
              <span style={{ color: C.solarDC }}>ผลิตจริง {n1(r.actual)}</span>
              <span style={{ color: muted }}>ไม่ได้ใช้ {n1(r.curtailed)}</span>
              <span style={{ color: C.utilityGridAC }}>ซื้อไฟ {n1(r.import)}</span>
            </div>
          </div>
        );
      })}
      <span style={{ color: muted, fontSize: 20 * u, fontWeight: 600, lineHeight: 1.3 }}>หน่วย/วัน · ไม่มีแบตเตอรี่{s.exportLimitKw === 0 ? " · Zero Export: ไฟส่วนเกินที่ไม่ได้ใช้ ไม่ถูกผลิต" : ""}</span>
    </Panel>
  );
}
