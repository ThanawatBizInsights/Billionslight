/**
 * Surplus-solar / zero-export overlays (EP007, reusable). Every number is DERIVED per frame from the scene's
 * electrical keyframes by the rules engine (energyBalanceAt → deriveEnergyState) — nothing is typed by hand.
 *
 *  - "pv-capacity":   available solar (sunlight × rating) vs actual inverter output; the gap is labelled as
 *                     generation the inverter does not draw ("กำลังผลิตที่ไม่ได้ดึงมาใช้"), never as wasted energy.
 *  - "grid-point":    the CT / smart-meter reading at the grid connection point (+ import · − export · 0) with the
 *                     export setting chip (Zero Export on / export permitted).
 *  - "priority-card": where PV goes, in order: house → battery → export or reduced output; active steps lit.
 *  - "compare-cards": 2–3 configurations side by side, each derived from its own scenario.
 *
 * Colours only from the approved tokens (ENERGY_FLOW_COLORS). Educational simplification, not a design tool.
 */
import { useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { batteryParams, deriveEnergyState, type ElectricalScenario } from "../engine/energy-flow/scenario";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";
import { energyBalanceAt, type BalanceValues } from "./EnergyBalance";

type Overlay = Scene["overlays"][number];
const PANEL = "rgba(14,26,51,0.9)";
const ink = "#F8FAFC";
const muted = "#A8B4C7";
const EPS = 0.05;

export const kwText = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} kW`;

/** Signed CT reading text: + import / − export / 0.0 balanced (never "-0.0"). */
export function gridPointText(kw: number): string {
  const r = Math.round(kw * 10) / 10;
  return r === 0 ? "0.0 kW" : `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(1)} kW`;
}

/** Scenario active at a frame (the keyframe at or before it). */
export function scenarioAt(scene: Pick<Scene, "electrical">, frame: number) {
  const keys = scene.electrical;
  if (!keys.length) return null;
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]!.frame <= frame) i++;
  return keys[i]!.scenario as unknown as ElectricalScenario;
}

export type PriorityStep = { key: "house" | "battery" | "export" | "reduce"; label: string; kw: number; active: boolean; note?: string };

/** Where PV goes, in priority order (pure; tested). */
export function priorityOf(b: BalanceValues, s: ElectricalScenario | null): PriorityStep[] {
  const solarToHouse = Math.max(0, b.solarActual - b.batteryCharge - b.gridExport);
  const bat = s ? batteryParams(s.battery) : null;
  const hasBattery = !!s && s.inverterType === "hybrid" && !!bat?.present;
  const steps: PriorityStep[] = [{ key: "house", label: "ใช้ในบ้านก่อน", kw: solarToHouse, active: solarToHouse > EPS }];
  if (hasBattery) {
    const full = bat!.stateOfCharge >= bat!.maxSoc - 1e-6;
    steps.push({ key: "battery", label: "ชาร์จแบตเตอรี่", kw: b.batteryCharge, active: b.batteryCharge > EPS, note: full && b.batteryCharge <= EPS ? "แบตเตอรี่เต็ม" : undefined });
  }
  if (s?.exportPermitted) steps.push({ key: "export", label: "ส่งไฟออก", kw: b.gridExport, active: b.gridExport > EPS });
  steps.push({ key: "reduce", label: "อินเวอร์เตอร์ลดกำลังผลิต", kw: b.curtailed, active: b.curtailed > EPS });
  return steps;
}

/** One configuration card's numbers (pure; tested). */
export function caseValues(s: ElectricalScenario) {
  const st = deriveEnergyState(s);
  return {
    available: st.pvAvailableKw,
    actual: st.pvUsedKw,
    house: st.servedDemandKw,
    exportKw: st.flows["inverter-to-grid"].kw,
    importKw: st.flows["grid-to-house"].kw,
    charge: st.flows["inverter-to-battery"].kw,
    unused: st.pvCurtailedKw,
    gridPointKw: st.gridPointKw,
  };
}

const Panel = ({ u, children, width }: { u: number; children: React.ReactNode; width: number }) => (
  <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${18 * u}px ${26 * u}px`, display: "flex", flexDirection: "column", gap: 10 * u, width: width * u, boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.3)` }}>{children}</div>
);
const Title = ({ u, text }: { u: number; text?: string }) => (text ? <div style={{ color: ink, fontWeight: 800, fontSize: 34 * u, lineHeight: 1.2 }}>{text}</div> : null);

// ------------------------------------------------------------------ pv-capacity
export function PvCapacity({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const b = energyBalanceAt(scene, frame);
  const s = scenarioAt(scene, frame);
  if (!b || !s) return null;
  const rated = Math.max(s.pvRatedKw, b.solarAvailable, 0.1);
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / rated) * 100))}%`;
  const rows: [string, number, string][] = [
    ["ผลิตได้ถึง (ตามแดด)", b.solarAvailable, C.solarDC],
    ["อินเวอร์เตอร์ผลิตจริง", b.solarActual, C.solarDC],
    ["กำลังผลิตที่ไม่ได้ดึงมาใช้", b.curtailed, C.inactive],
  ];
  return (
    <Panel u={u} width={o.style === "compact" ? 760 : 900}>
      <Title u={u} text={o.text} />
      <div style={{ position: "relative", height: 46 * u, borderRadius: 12 * u, background: "rgba(100,116,139,0.25)", overflow: "hidden" }}>
        {/* available: hatched outline; actual: solid */}
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(b.solarAvailable), background: `repeating-linear-gradient(135deg, ${C.inactive} 0 ${8 * u}px, rgba(100,116,139,0.35) ${8 * u}px ${16 * u}px)`, boxShadow: `inset 0 0 0 ${3 * u}px ${C.solarDC}`, borderRadius: 12 * u }} />
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(b.solarActual), background: C.solarDC, borderRadius: 12 * u }} />
      </div>
      {rows.map(([label, v, color], i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 * u }}>
          <span style={{ display: "flex", alignItems: "center", gap: 12 * u, color: i === 2 ? muted : ink, fontWeight: 700, fontSize: 30 * u }}>
            <span style={{ width: 20 * u, height: 20 * u, borderRadius: 5 * u, background: i === 0 ? "transparent" : color, boxShadow: i === 0 ? `inset 0 0 0 ${3 * u}px ${color}` : undefined }} />
            {label}
          </span>
          <span style={{ color: i === 2 ? muted : color, fontWeight: 800, fontSize: 36 * u, fontVariantNumeric: "tabular-nums" }}>{kwText(v)}</span>
        </div>
      ))}
    </Panel>
  );
}

// ------------------------------------------------------------------ grid-point (CT reading)
export function gridPointState(kw: number): { text: string; color: string } {
  if (kw > EPS) return { text: "ดึงไฟจากการไฟฟ้า", color: C.utilityGridAC };
  if (kw < -EPS) return { text: "ส่งไฟออกสู่ระบบการไฟฟ้า", color: C.utilityGridAC };
  return { text: "ไม่มีไฟไหลเข้า-ออก", color: C.inactive };
}

export function GridPoint({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const b = energyBalanceAt(scene, frame);
  const s = scenarioAt(scene, frame);
  if (!b || !s) return null;
  const kw = b.gridImport - b.gridExport;
  const st = gridPointState(kw);
  const zero = !s.exportPermitted;
  return (
    <Panel u={u} width={o.style === "compact" ? 620 : 760}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14 * u }}>
        <span style={{ color: muted, fontWeight: 700, fontSize: 28 * u }}>{o.text ?? "CT ที่จุดเชื่อมต่อ"}</span>
        <span style={{ fontWeight: 800, fontSize: 26 * u, padding: `${5 * u}px ${16 * u}px`, borderRadius: 999, color: zero ? "#0F2747" : ink, background: zero ? C.solarDC : "rgba(59,130,246,0.35)" }}>
          {zero ? "Zero Export: เปิด" : s.exportLimitKw !== undefined ? `จำกัดส่งออก ${kwText(s.exportLimitKw)}` : "อนุญาตส่งไฟออก"}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 18 * u }}>
        <span style={{ color: st.color, fontWeight: 900, fontSize: 64 * u, fontVariantNumeric: "tabular-nums" }}>{gridPointText(kw)}</span>
        <span style={{ color: ink, fontWeight: 700, fontSize: 30 * u }}>{st.text}</span>
      </div>
    </Panel>
  );
}

// ------------------------------------------------------------------ priority-card
const STEP_COLOR: Record<PriorityStep["key"], string> = { house: C.householdLoad, battery: C.batteryDC, export: C.utilityGridAC, reduce: C.inactive };

export function PriorityCard({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const b = energyBalanceAt(scene, frame);
  const s = scenarioAt(scene, frame);
  if (!b || !s) return null;
  const steps = priorityOf(b, s);
  return (
    <Panel u={u} width={o.style === "compact" ? 680 : 820}>
      <Title u={u} text={o.text ?? "ไฟจากโซลาร์ไปไหนก่อน"} />
      {steps.map((p, i) => (
        <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 16 * u, opacity: p.active ? 1 : 0.5 }}>
          <span style={{ width: 46 * u, height: 46 * u, borderRadius: 999, display: "grid", placeItems: "center", fontWeight: 900, fontSize: 28 * u, color: "#0F2747", background: p.active ? STEP_COLOR[p.key] : C.inactive, boxShadow: p.key === "house" ? `inset 0 0 0 ${2 * u}px #0F2747` : undefined }}>{i + 1}</span>
          <span style={{ flex: 1, color: ink, fontWeight: 700, fontSize: 31 * u }}>{p.label}{p.note ? <span style={{ color: muted, fontWeight: 600 }}> · {p.note}</span> : null}</span>
          <span style={{ color: p.active ? (p.key === "reduce" ? muted : STEP_COLOR[p.key]) : muted, fontWeight: 800, fontSize: 34 * u, fontVariantNumeric: "tabular-nums" }}>{kwText(p.kw)}</span>
        </div>
      ))}
    </Panel>
  );
}

// ------------------------------------------------------------------ compare-cards
export function CompareCards({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const cases = o.cases ?? [];
  const stagger = 14;
  const vertical = o.style !== "row";
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", flexDirection: vertical ? "column" : "row", gap: 16 * u, width: (vertical ? 900 : 1500) * u }}>
      {cases.map((c, i) => {
        const v = caseValues(c.scenario as unknown as ElectricalScenario);
        const t = Math.max(0, Math.min(1, (frame - o.from - i * stagger) / 10));
        const rows: [string, number, string][] = [
          ["บ้านใช้", v.house, C.householdLoad],
          ...(v.charge > EPS ? [["ชาร์จแบตเตอรี่", v.charge, C.batteryDC] as [string, number, string]] : []),
          ...(v.exportKw > EPS ? [["ส่งไฟออก", v.exportKw, C.utilityGridAC] as [string, number, string]] : []),
          ...(v.importKw > EPS ? [["ดึงจากการไฟฟ้า", v.importKw, C.utilityGridAC] as [string, number, string]] : []),
          ...(v.unused > EPS ? [["ไม่ได้ดึงมาใช้", v.unused, C.inactive] as [string, number, string]] : []),
        ];
        return (
          <div key={i} style={{ flex: 1, opacity: t, transform: `translateY(${(1 - t) * 24 * u}px)`, background: PANEL, borderRadius: 22 * u, padding: `${14 * u}px ${22 * u}px`, borderLeft: `${8 * u}px solid ${C.solarDC}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 * u }}>
              <span style={{ color: ink, fontWeight: 800, fontSize: 32 * u }}>{c.label}</span>
              <span style={{ color: C.solarDC, fontWeight: 800, fontSize: 28 * u }}>โซลาร์ {kwText(v.actual)}</span>
            </div>
            {c.note ? <div style={{ color: muted, fontWeight: 600, fontSize: 25 * u, marginTop: 2 * u }}>{c.note}</div> : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: `${6 * u}px ${22 * u}px`, marginTop: 8 * u }}>
              {rows.map(([label, kw, color]) => (
                <span key={label} style={{ display: "flex", alignItems: "center", gap: 8 * u, color: ink, fontWeight: 700, fontSize: 27 * u }}>
                  <span style={{ width: 16 * u, height: 16 * u, borderRadius: 4 * u, background: color, boxShadow: color === C.householdLoad ? `inset 0 0 0 ${2 * u}px #0F2747` : undefined }} />
                  {label} <b style={{ color: color === C.householdLoad ? ink : color }}>{kwText(kw)}</b>
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
