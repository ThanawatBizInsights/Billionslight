/**
 * Solar savings & payback overlays (EP010, reusable). Every number is COMPUTED by src/engine/energy-flow/finance.ts
 * (Mode A) from the overlay's `finance` input — labels are the only hand-typed text.
 *
 *  - "use-bar":          solar available per day vs used directly; the remainder is drawn grey + hatched and labelled
 *                        as limited output ("กำลังผลิตที่ถูกจำกัด"), never as wasted energy.
 *  - "savings-calc":     a worked calculation, one value at a time (`financeRows`, reveal times in `steps`).
 *  - "bill-compare":     the same monthly use before / after solar, ENERGY CHARGE ONLY (rate × kWh), with the note.
 *  - "payback-timeline": cumulative net cash flow from −investment, one bar per year, crossing marked; `countdown`
 *                        sweeps the years (countdown.hours = years).
 *  - "payback-compare":  the same system, cost and sun at 2–4 utilisation levels: use/day, net/year, payback.
 *
 * Colours only from the approved tokens (ENERGY_FLOW_COLORS): solar = yellow, grid purchases = blue,
 * limited output = inactive grey; red only for "not reached".
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { energyOnlyBill, simpleSavings, type SimpleResult } from "../engine/energy-flow/finance";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";
import { countdownHoursAt } from "./SizingOverlays";

type Overlay = Scene["overlays"][number];
type FinanceInput = NonNullable<Overlay["finance"]>;
type FinanceRow = NonNullable<Overlay["financeRows"]>[number];
const PANEL = "rgba(14,26,51,0.88)";
const ink = "#F8FAFC";
const muted = "#94A3B8";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ------------------------------------------------------------------ pure helpers (tested)
/** Thousands separators without Intl (deterministic): 22995 → "22,995"; keeps up to `dp` decimals, trims ".00". */
export function thb(v: number, dp = 2): string {
  const neg = v < 0;
  const r = Math.round(Math.abs(v) * 10 ** dp) / 10 ** dp;
  let [i, f = ""] = r.toFixed(dp).split(".");
  i = i!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  f = f.replace(/0+$/, "");
  return `${neg ? "−" : ""}${i}${f ? `.${f}` : ""}`;
}
/** Rates with satang: 4.5 → "4.50", 3 → "3". */
export const rate = (v: number) => (Number.isInteger(v) ? thb(v, 0) : `${thb(Math.floor(v), 0)}.${v.toFixed(2).slice(-2)}`);
/** Years with one decimal ("6.98" → "7.0"). */
export const yr1 = (y: number) => (Math.round(y * 10) / 10).toFixed(1);

/** Mode A result for an overlay input (optionally at another utilisation). */
export function financeOf(f: FinanceInput, utilisation = f.utilisation): SimpleResult {
  return simpleSavings({
    solarKwhPerDay: f.solarKwhPerDay, utilisation, avoidedRate: f.avoidedRate, investment: f.investment,
    maintenancePerYear: f.maintenancePerYear, eligibleExportKwhPerDay: f.eligibleExportKwhPerDay, exportRate: f.exportRate,
  });
}

/** savings-calc rows: label, formula, value (all computed). */
export function savingsRows(f: FinanceInput, keys: FinanceRow[]) {
  const r = financeOf(f);
  const pct = Math.round(f.utilisation * 100);
  const row = (k: FinanceRow): { key: FinanceRow; label: string; formula: string; value: string; emphasis?: boolean } => {
    switch (k) {
      case "available": return { key: k, label: "ไฟโซลาร์ที่ผลิตได้", formula: "", value: `${thb(f.solarKwhPerDay, 1)} หน่วย/วัน` };
      case "used": return { key: k, label: `ใช้ได้จริง ${pct}%`, formula: `${thb(f.solarKwhPerDay, 1)} × ${pct}%`, value: `${thb(r.usedKwhPerDay, 1)} หน่วย/วัน` };
      case "daily": return { key: k, label: "ประหยัดต่อวัน", formula: `${thb(r.usedKwhPerDay, 1)} หน่วย × ${rate(f.avoidedRate)} บาท`, value: `${thb(r.dailySavings)} บาท/วัน`, emphasis: true };
      case "annualKwh": return { key: k, label: "ไฟที่ใช้ได้ต่อปี", formula: `${thb(r.usedKwhPerDay, 1)} × 365`, value: `${thb(r.annualUsedKwh, 0)} หน่วย/ปี` };
      case "annual": return { key: k, label: "ประหยัดต่อปี", formula: `${thb(r.dailySavings)} × 365`, value: `${thb(r.annualGross)} บาท/ปี`, emphasis: true };
      case "monthly": return { key: k, label: "เฉลี่ยต่อเดือน", formula: `${thb(r.annualGross)} ÷ 12`, value: `≈ ${thb(r.monthlyAverage, 0)} บาท/เดือน` };
      case "maintenance": return { key: k, label: "ค่าดูแลรักษา", formula: "", value: `− ${thb(f.maintenancePerYear)} บาท/ปี` };
      case "net": return { key: k, label: "ประหยัดสุทธิต่อปี", formula: `${thb(r.annualGross)} − ${thb(f.maintenancePerYear)}`, value: `${thb(r.annualNet)} บาท/ปี`, emphasis: true };
      case "payback":
        return r.paybackNetYears === null
          ? { key: k, label: "ระยะเวลาคืนทุน", formula: "", value: "ยังไม่คืนทุน" }
          : { key: k, label: "ระยะเวลาคืนทุน", formula: `${thb(f.investment)} ÷ ${thb(r.annualNet)}`, value: `≈ ${yr1(r.paybackNetYears)} ปี`, emphasis: true };
    }
  };
  return keys.map(row);
}

/** bill-compare numbers: energy charge only. */
export function billCompareOf(f: FinanceInput) {
  const r = financeOf(f);
  const monthly = f.monthlyKwh ?? 0;
  const offset = Math.min(monthly, r.usedKwhPerDay * f.daysPerMonth);
  const remaining = monthly - offset;
  const before = energyOnlyBill(monthly, f.avoidedRate);
  const after = energyOnlyBill(remaining, f.avoidedRate);
  return { monthly, offset, remaining, before, after, saving: before - after };
}

/** Cumulative net cash flow per year (year 0 = −investment), constant Mode A savings. */
export function timelineOf(f: FinanceInput) {
  const r = financeOf(f);
  const cum = Array.from({ length: f.years + 1 }, (_, y) => -f.investment + r.annualNet * y);
  return { cumulative: cum, payback: r.paybackNetYears, net: r.annualNet };
}

/** payback-compare rows (same system, cost and sun). */
export function paybackCases(f: FinanceInput) {
  return (f.cases ?? []).map((c) => {
    const r = financeOf(f, c.utilisation);
    return { label: c.label, note: c.note, utilisation: c.utilisation, used: r.usedKwhPerDay, net: r.annualNet, payback: r.paybackNetYears };
  });
}

const Panel = ({ u, children, width }: { u: number; children: React.ReactNode; width: number }) => (
  <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${18 * u}px ${24 * u}px`, display: "flex", flexDirection: "column", gap: 10 * u, width: width * u }}>{children}</div>
);
const Head = ({ u, text }: { u: number; text?: string }) => (text ? <span style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 700 }}>{text}</span> : null);
const hatch = (u: number) => `repeating-linear-gradient(135deg, rgba(100,116,139,0.75) 0 ${6 * u}px, rgba(100,116,139,0.25) ${6 * u}px ${12 * u}px)`;

// ------------------------------------------------------------------ use bar
export function UseBar({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const f = o.finance;
  if (!f) return null;
  const r = financeOf(f);
  const grow = interpolate(frame - o.from, [6, 30], [0, 1], clamp);
  const split = interpolate(frame - o.from - (o.steps?.[1]?.from ?? 40), [0, 18], [0, 1], clamp);
  const usedPct = f.solarKwhPerDay > 0 ? (r.usedKwhPerDay / f.solarKwhPerDay) * 100 : 0;
  return (
    <Panel u={u} width={900}>
      <Head u={u} text={o.text} />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30 * u, fontWeight: 800, color: C.solarDC, fontVariantNumeric: "tabular-nums" }}>
        <span>ผลิตได้ {thb(f.solarKwhPerDay, 1)} หน่วย/วัน</span>
      </div>
      <div style={{ position: "relative", height: 64 * u, borderRadius: 12 * u, border: `${3 * u}px solid ${C.solarDC}`, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${grow * 100}%`, background: C.solarDC, opacity: 1 - split }} />
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${grow * usedPct}%`, background: C.solarDC, opacity: split }} />
        <div style={{ position: "absolute", left: `${usedPct}%`, right: 0, top: 0, bottom: 0, background: hatch(u), opacity: split, borderLeft: `${3 * u}px dashed ${ink}` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 * u, opacity: split, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color: ink, fontSize: 30 * u, fontWeight: 800 }}>ใช้ได้จริง {thb(r.usedKwhPerDay, 1)} หน่วย ({Math.round(f.utilisation * 100)}%)</span>
        <span style={{ color: muted, fontSize: 26 * u, fontWeight: 700, textAlign: "right" }}>กำลังผลิตที่ถูกจำกัด {thb(r.unusedKwhPerDay, 1)}</span>
      </div>
      {(f.eligibleExportKwhPerDay ?? 0) === 0 ? <span style={{ color: muted, fontSize: 21 * u, fontWeight: 600 }}>Zero Export · ไม่มีรายได้จากการขายไฟ · ตัวอย่างสมมติ</span> : null}
    </Panel>
  );
}

// ------------------------------------------------------------------ savings calc
export function SavingsCalc({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const f = o.finance;
  if (!f) return null;
  const rows = savingsRows(f, o.financeRows ?? ["daily", "annual", "monthly"]);
  return (
    <Panel u={u} width={860}>
      <Head u={u} text={o.text} />
      {rows.map((r, i) => {
        const t = interpolate(frame - o.from - (o.steps?.[i]?.from ?? 0), [0, 12], [0, 1], clamp);
        return (
          <div key={r.key} style={{ opacity: t, transform: `translateY(${(1 - t) * 14 * u}px)`, display: "flex", flexDirection: "column", borderTop: i ? `${2 * u}px solid rgba(148,163,184,0.22)` : "none", paddingTop: i ? 8 * u : 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 * u }}>
              <span style={{ color: muted, fontSize: 24 * u, fontWeight: 600 }}>{r.label}</span>
              {r.formula ? <span style={{ color: muted, fontSize: 24 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{r.formula}</span> : null}
            </div>
            <span style={{ color: r.emphasis ? C.solarDC : ink, fontSize: (r.emphasis ? 46 : 36) * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{r.value}</span>
          </div>
        );
      })}
    </Panel>
  );
}

// ------------------------------------------------------------------ bill compare
export function BillCompare({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const f = o.finance;
  if (!f) return null;
  const b = billCompareOf(f);
  const at = (i: number) => interpolate(frame - o.from - (o.steps?.[i]?.from ?? i * 30), [0, 12], [0, 1], clamp);
  const card = (title: string, kwh: number, amount: number, color: string, a: number, sub: string) => (
    <div style={{ opacity: a, flex: 1, minWidth: 0, borderRadius: 18 * u, border: `${3 * u}px solid ${color}`, padding: `${12 * u}px ${16 * u}px`, display: "flex", flexDirection: "column", gap: 4 * u }}>
      <span style={{ color: ink, fontSize: 27 * u, fontWeight: 800 }}>{title}</span>
      <span style={{ color: muted, fontSize: 23 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{sub}</span>
      <span style={{ color: muted, fontSize: 23 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{thb(kwh, 0)} × {rate(f.avoidedRate)}</span>
      <span style={{ color, fontSize: 48 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>฿{thb(amount)}</span>
    </div>
  );
  return (
    <Panel u={u} width={920}>
      <Head u={u} text={o.text ?? `ใช้ไฟเดือนละ ${thb(b.monthly, 0)} หน่วย`} />
      <div style={{ display: "flex", gap: 16 * u }}>
        {card("ก่อนติดโซลาร์", b.monthly, b.before, C.utilityGridAC, at(0), `ซื้อไฟ ${thb(b.monthly, 0)} หน่วย`)}
        {card("หลังติดโซลาร์", b.remaining, b.after, C.utilityGridAC, at(1), `โซลาร์แทน ${thb(b.offset, 0)} · ซื้อ ${thb(b.remaining, 0)}`)}
      </div>
      <div style={{ opacity: at(2), display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ color: ink, fontSize: 30 * u, fontWeight: 800 }}>ประหยัด</span>
        <span style={{ color: C.solarDC, fontSize: 52 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>฿{thb(b.saving)}/เดือน</span>
      </div>
      <span style={{ color: muted, fontSize: 21 * u, fontWeight: 600 }}>คิดเฉพาะค่าพลังงาน (ไม่รวมค่าบริการ ค่า Ft และ VAT) · ตัวอย่างสมมติ</span>
    </Panel>
  );
}

// ------------------------------------------------------------------ payback timeline
export function PaybackTimeline({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const f = o.finance;
  if (!f) return null;
  const t = timelineOf(f);
  const shownYears = o.countdown ? countdownHoursAt(o, frame) : f.years;
  const w = 900 * u, h = 380 * u;
  const L = 96 * u, R = 16 * u, T = 20 * u, B = 44 * u;
  const W = w - L - R, H = h - T - B;
  const lo = -f.investment;
  const hi = Math.max(f.investment * 0.2, t.cumulative[t.cumulative.length - 1]!);
  const y = (v: number) => T + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo)) * H;
  const slot = W / (f.years + 1);
  const x = (yr: number) => L + (yr + 0.5) * slot;
  const bw = slot * 0.7;
  const fs = 20 * u;
  const crossed = t.payback !== null && shownYears >= t.payback;
  const current = -f.investment + t.net * Math.min(shownYears, f.years);
  const ticks = [lo, 0, ...(hi > f.investment * 0.5 ? [Math.round(hi / 50000) * 50000] : [])];
  return (
    <Panel u={u} width={950}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 * u }}>
        <Head u={u} text={o.text ?? "เงินสะสม (ประหยัดสุทธิ − ต้นทุน)"} />
        <span style={{ color: current >= 0 ? C.solarDC : C.utilityGridAC, fontSize: 32 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
          ปีที่ {Math.floor(Math.min(shownYears, f.years))} · ฿{thb(current, 0)}
        </span>
      </div>
      <svg width={w} height={h} style={{ display: "block" }}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={L + W} y1={y(v)} y2={y(v)} stroke={v === 0 ? ink : muted} strokeOpacity={v === 0 ? 0.9 : 0.3} strokeWidth={(v === 0 ? 2.5 : 1.5) * u} />
            <text x={L - 8 * u} y={y(v) + 6 * u} fill={muted} fontSize={fs} textAnchor="end">{v === 0 ? "0" : `${thb(v / 1000, 0)}k`}</text>
          </g>
        ))}
        {t.cumulative.map((v, yr) => {
          if (yr > shownYears + 1e-6) return null;
          const top = Math.min(y(v), y(0));
          const hgt = Math.max(1, Math.abs(y(v) - y(0)));
          return <rect key={yr} x={x(yr) - bw / 2} y={top} width={bw} height={hgt} rx={2 * u} fill={v >= 0 ? C.solarDC : C.utilityGridAC} fillOpacity={v >= 0 ? 0.95 : 0.7} />;
        })}
        {[0, 5, 10, 15, 20, 25, 30, 40, 50].filter((k) => k <= f.years).map((k) => (
          <text key={k} x={x(k)} y={T + H + 30 * u} fill={muted} fontSize={fs} textAnchor="middle">{k}</text>
        ))}
        {crossed && t.payback !== null ? (
          <g>
            <line x1={x(t.payback)} x2={x(t.payback)} y1={T} y2={T + H} stroke={C.solarDC} strokeWidth={3 * u} strokeDasharray={`${8 * u} ${6 * u}`} />
            <text x={x(t.payback) + 10 * u} y={T + 34 * u} fill={C.solarDC} fontSize={fs * 1.7} fontWeight={800}>{`คืนทุน ≈ ${yr1(t.payback)} ปี`}</text>
          </g>
        ) : null}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 * u }}>
        <span style={{ color: muted, fontSize: 21 * u, fontWeight: 600 }}>ปี · ตัวอย่างอย่างง่าย: ประหยัดเท่ากันทุกปี</span>
        <span style={{ color: muted, fontSize: 21 * u, fontWeight: 600 }}>+฿{thb(t.net, 0)}/ปี</span>
      </div>
    </Panel>
  );
}

// ------------------------------------------------------------------ payback compare
export function PaybackCompare({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const f = o.finance;
  if (!f?.cases?.length) return null;
  const rows = paybackCases(f);
  const maxY = Math.max(...rows.map((r) => r.payback ?? f.years), 1);
  return (
    <Panel u={u} width={960}>
      <Head u={u} text={o.text ?? `ระบบ ราคา และแดดเท่ากัน · ลงทุน ฿${thb(f.investment, 0)}`} />
      {rows.map((r, i) => {
        const a = interpolate(frame - o.from - (o.steps?.[i]?.from ?? i * 14), [0, 12], [0, 1], clamp);
        const len = r.payback === null ? 1 : r.payback / maxY;
        return (
          <div key={i} style={{ opacity: a, display: "flex", flexDirection: "column", gap: 4 * u, borderTop: i ? `${2 * u}px solid rgba(148,163,184,0.25)` : "none", paddingTop: i ? 8 * u : 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 * u }}>
              <span style={{ color: ink, fontSize: 32 * u, fontWeight: 800 }}>{r.label}{r.note ? <span style={{ color: muted, fontSize: 22 * u, fontWeight: 600 }}> · {r.note}</span> : null}</span>
              <span style={{ color: r.payback === null ? C.fault : C.solarDC, fontSize: 40 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                {r.payback === null ? "ยังไม่คืนทุน" : `${yr1(r.payback)} ปี`}
              </span>
            </div>
            <div style={{ height: 16 * u, borderRadius: 8 * u, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div style={{ width: `${len * 100 * a}%`, height: "100%", background: C.solarDC }} />
            </div>
            <div style={{ display: "flex", gap: 22 * u, fontSize: 24 * u, fontWeight: 700, fontVariantNumeric: "tabular-nums", flexWrap: "wrap" }}>
              <span style={{ color: ink }}>ใช้ได้ {thb(r.used, 1)} หน่วย/วัน ({Math.round(r.utilisation * 100)}%)</span>
              <span style={{ color: muted }}>สุทธิ ฿{thb(r.net, 0)}/ปี</span>
            </div>
          </div>
        );
      })}
      <span style={{ color: muted, fontSize: 20 * u, fontWeight: 600 }}>ตัวอย่างสมมติ · ไม่รวมการเสื่อมของแผง ค่าเปลี่ยนอุปกรณ์ และการเปลี่ยนแปลงค่าไฟ</span>
    </Panel>
  );
}
