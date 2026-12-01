/**
 * Reusable educational overlays for storage episodes (owner D7, 2026-12-01). All values are DERIVED:
 *  - "battery-gauge": SOC from the scene's simulated battery (src/engine/energy-flow/soc.ts) and the
 *    charge/discharge power from the rules engine. One consistent design in every scene. The minimum
 *    reserve is a neutral dashed marker (red stays reserved for faults/warnings).
 *  - "clock-badge": simulated story time from scene.clock, with กลางวัน / กลางคืน (or a custom text),
 *    and a small "เวลาจำลอง" note so compressed hours read as hours.
 *  - "summary-cards": short cards that appear one after another (text from the episode JSON).
 * Colours only from the approved energy-flow tokens; Thai typography from the bundled Noto Sans Thai.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS, ENERGY_FLOW_OUTLINE, type EnergyFlowCategory } from "../config/energy-flow";
import { batteryParams } from "../engine/energy-flow/scenario";
import { clockHoursAt, formatClock, socAt } from "../engine/energy-flow/soc";
import { sampleFlowLinks } from "../engine/energy-flow/timeline";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";

const PANEL = "rgba(14,26,51,0.86)";
const kw = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} kW`;

export const BATTERY_STATUS_TH = {
  charging: "กำลังชาร์จแบตเตอรี่",
  discharging: "กำลังจ่ายไฟจากแบตเตอรี่",
  reserve: "ถึงระดับสำรองขั้นต่ำ",
  full: "แบตเตอรี่เต็ม",
  idle: "พักการชาร์จ/จ่ายไฟ",
} as const;

/** Gauge values at a frame (pure; used by the overlay and tests). */
export function batteryGaugeAt(scene: Pick<Scene, "electrical" | "socTrack">, frame: number) {
  const keys = scene.electrical;
  if (!keys.length) return null;
  let k = keys[0]!;
  for (const key of keys) if (key.frame <= frame) k = key;
  const bp = batteryParams(k.scenario.battery);
  if (!bp.present) return null;
  const soc = socAt(scene, frame) ?? bp.stateOfCharge;
  const link = sampleFlowLinks(keys, frame)?.links.battery;
  const active = !!link && link.kw > 0.005;
  const status: keyof typeof BATTERY_STATUS_TH = active ? (link!.label === "batteryDischarging" ? "discharging" : "charging") : soc <= bp.minSoc + 1e-4 ? "reserve" : soc >= bp.maxSoc - 1e-4 ? "full" : "idle";
  return { soc, kwh: soc * bp.capacityKwh, capacityKwh: bp.capacityKwh, minSoc: bp.minSoc, status, kw: active ? link!.kw : 0 };
}

export function BatteryGauge({ scene, title, u: u0, compact = false }: { scene: Scene; title?: string; u: number; compact?: boolean }) {
  const u = compact ? u0 * 0.8 : u0;
  const frame = useCurrentFrame();
  const g = batteryGaugeAt(scene, frame);
  if (!g) return null;
  // D3: the simulated clock sits beside the SOC (compressed hours read as hours)
  const clockH = clockHoursAt(scene.clock ?? [], frame);
  const C = ENERGY_FLOW_COLORS;
  const H = 200 * u;
  const W = 104 * u;
  const statusColor = g.status === "charging" || g.status === "discharging" ? C.batteryDC : C.inactive;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 22 * u, padding: `${18 * u}px ${24 * u}px`, display: "flex", gap: 24 * u, alignItems: "center", boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.25)` }}>
      <div style={{ position: "relative", width: W, height: H, flex: "none" }}>
        <div style={{ position: "absolute", left: W / 2 - 20 * u, top: -12 * u, width: 40 * u, height: 12 * u, borderRadius: 4 * u, background: "#E2E8F0" }} />
        <div style={{ position: "absolute", inset: 0, border: `${6 * u}px solid #E2E8F0`, borderRadius: 16 * u, overflow: "hidden", background: "rgba(255,255,255,0.06)" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${g.soc * 100}%`, background: C.batteryDC }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: `${g.minSoc * 100}%`, borderTop: `${4 * u}px dashed ${ENERGY_FLOW_OUTLINE}` }} />
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 * u, minWidth: 330 * u }}>
        {clockH !== null ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 * u, marginBottom: 2 * u }}>
            <span style={{ color: "#F8FAFC", fontSize: 30 * u, fontWeight: 800 }}>{dayPartTh(clockH)}</span>
            <span style={{ color: C.solarDC, fontSize: 34 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{formatClock(clockH)}</span>
            <span style={{ color: "#94A3B8", fontSize: 20 * u }}>เวลาจำลอง</span>
          </div>
        ) : null}
        <div style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{title ?? "ระดับพลังงานแบตเตอรี่"}</div>
        <div style={{ color: "#F8FAFC", fontSize: 74 * u, fontWeight: 800, lineHeight: 1.05, fontVariantNumeric: "tabular-nums" }}>{Math.round(g.soc * 100)}%</div>
        <div style={{ color: "#E2E8F0", fontSize: 30 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{(Math.round(g.kwh * 10) / 10).toFixed(1)} / {g.capacityKwh} kWh</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 * u, marginTop: 6 * u }}>
          <span style={{ width: 18 * u, height: 18 * u, borderRadius: 9 * u, background: statusColor, border: `${2 * u}px solid ${ENERGY_FLOW_OUTLINE}`, flex: "none" }} />
          <span style={{ color: statusColor === C.inactive ? "#CBD5E1" : statusColor, fontSize: 30 * u, fontWeight: 700 }}>
            {BATTERY_STATUS_TH[g.status]}{g.kw > 0 ? ` ${kw(g.kw)}` : ""}
          </span>
        </div>
        <div style={{ color: "#94A3B8", fontSize: 22 * u }}>สำรองขั้นต่ำ {Math.round(g.minSoc * 100)}% (ตั้งค่าได้) · ค่าตัวอย่าง</div>
      </div>
    </div>
  );
}

/** กลางวัน 06:00–17:59, otherwise กลางคืน (overridable with the overlay's text). */
export const dayPartTh = (hours: number) => {
  const h = ((hours % 24) + 24) % 24;
  return h >= 6 && h < 18 ? "กลางวัน" : "กลางคืน";
};

export function ClockBadge({ scene, text, u }: { scene: Scene; text?: string; u: number }) {
  const frame = useCurrentFrame();
  const h = clockHoursAt(scene.clock, frame);
  if (h === null) return null;
  const day = dayPartTh(h) === "กลางวัน";
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 * u }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 * u, background: PANEL, borderRadius: 999, padding: `${12 * u}px ${30 * u}px`, boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.25)` }}>
        <span style={{ width: 30 * u, height: 30 * u, borderRadius: 15 * u, background: day ? ENERGY_FLOW_COLORS.solarDC : "transparent", boxShadow: day ? "none" : `inset ${-9 * u}px ${-3 * u}px 0 0 #E2E8F0`, flex: "none" }} />
        <span style={{ color: "#F8FAFC", fontSize: 38 * u, fontWeight: 800 }}>{text ?? dayPartTh(h)}</span>
        <span style={{ color: ENERGY_FLOW_COLORS.solarDC, fontSize: 40 * u, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{formatClock(h)}</span>
      </div>
      <span style={{ color: "#F8FAFC", fontSize: 22 * u, fontWeight: 600, textShadow: `0 ${2 * u}px ${8 * u}px rgba(14,26,51,0.8)` }}>เวลาจำลอง · ย่อหลายชั่วโมงให้สั้นลง</span>
    </div>
  );
}

export function SummaryCards({ cards, from, u }: { cards: { title: string; text: string; color?: EnergyFlowCategory }[]; from: number; u: number }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", flexDirection: "column", gap: 16 * u, width: 820 * u }}>
      {cards.map((c, i) => {
        const t = interpolate(frame - from, [i * 12, i * 12 + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ opacity: t, transform: `translateY(${(1 - t) * 18 * u}px)`, display: "flex", alignItems: "center", gap: 20 * u, background: PANEL, borderRadius: 20 * u, padding: `${16 * u}px ${24 * u}px` }}>
            <span style={{ width: 22 * u, height: 22 * u, borderRadius: 11 * u, background: ENERGY_FLOW_COLORS[c.color ?? "solarDC"], border: `${2 * u}px solid ${ENERGY_FLOW_OUTLINE}`, flex: "none" }} />
            <span style={{ color: "#F8FAFC", fontSize: 36 * u, lineHeight: 1.3 }}>
              <b style={{ fontWeight: 800 }}>{c.title}</b>
              {c.text ? <span style={{ fontWeight: 500 }}>: {c.text}</span> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
