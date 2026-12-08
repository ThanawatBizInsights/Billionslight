/**
 * Backup-power overlays (EP004, reusable). Every status and number is DERIVED from the rules engine at the current
 * frame (deriveEnergyState / sampleFlowLinks / the simulated SOC) — nothing is typed by hand except labels and the
 * illustrative appliance powers of "power-cards" (whose total must equal the engine's requested demand).
 *
 *  - "grid-status":     utility supply (ปกติ / ไฟดับ / ไฟกลับมา · ตรวจสอบโครงข่าย + example countdown) and a
 *                       conceptual isolation switch (open while the system runs on its own backup output).
 *  - "backup-status":   the backup (EPS) output state.
 *  - "backup-capacity": requested demand against the configured backup output limit (red only when exceeded).
 *  - "power-cards":     appliance power cards that stack into the total.
 *  - "load-groups":     backup-circuit (essential) loads vs the other circuits, powered or not.
 *  - "runtime-card":    battery runtime from capacity, reserve, efficiency and load (worked sum).
 * Colours only from the approved energy-flow tokens; red only for warnings. Thai text, bundled Noto Sans Thai.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C, ENERGY_FLOW_OUTLINE } from "../config/energy-flow";
import { batteryParams, backupParams, deriveEnergyState, type BackupStatus, type EnergyState } from "../engine/energy-flow/scenario";
import { socAt } from "../engine/energy-flow/soc";
import { reconnectRemainingMinutes } from "../engine/energy-flow/transitions";
import { sampleElectrical, transferGain } from "../engine/energy-flow/timeline";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";

type Overlay = Scene["overlays"][number];
const PANEL = "rgba(14,26,51,0.88)";
const kw = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} kW`;
/** kW → watts text (small appliance loads, e.g. 0.2 → "200 W"). */
export const watts = (v: number) => `${Math.round(v * 1000).toLocaleString("en-US")} W`;

function activeKey(scene: Pick<Scene, "electrical">, frame: number) {
  let k = scene.electrical[0];
  for (const key of scene.electrical) if (key.frame <= frame) k = key;
  return k;
}
/** Engine state at a frame with the simulated SOC (null without electrical keys). */
export function backupStateAt(scene: Pick<Scene, "electrical" | "socTrack">, frame: number): { st: EnergyState; scenario: Scene["electrical"][number]["scenario"] } | null {
  const k = activeKey(scene, frame);
  if (!k) return null;
  const soc = socAt(scene, frame);
  const scenario = soc === null ? k.scenario : { ...k.scenario, battery: { ...k.scenario.battery, stateOfCharge: soc } };
  return { st: deriveEnergyState(scenario), scenario };
}

const Dot = ({ color, u, size = 22 }: { color: string; u: number; size?: number }) => (
  <span style={{ width: size * u, height: size * u, borderRadius: (size / 2) * u, background: color, border: `${2 * u}px solid ${ENERGY_FLOW_OUTLINE}`, flex: "none", display: "inline-block" }} />
);

// ------------------------------------------------------------------ grid status + isolation
export type GridPhase = "normal" | "outage" | "checking";
export function gridStatusAt(scene: Pick<Scene, "electrical" | "socTrack" | "clock">, frame: number) {
  const r = backupStateAt(scene, frame);
  if (!r) return null;
  const phase: GridPhase = r.st.gridConnected ? "normal" : r.st.gridAvailable ? "checking" : "outage";
  return { phase, isolated: r.st.gridIsolated, remainingMin: phase === "checking" ? reconnectRemainingMinutes(scene, frame) : null, delayMin: r.scenario.reconnectDelayMinutes };
}

const GRID_TH: Record<GridPhase, string> = { normal: "ไฟฟ้าจากการไฟฟ้า: ปกติ", outage: "ไฟฟ้าจากการไฟฟ้าดับ", checking: "ไฟฟ้ากลับมาแล้ว · กำลังตรวจสอบโครงข่าย" };

/** Conceptual isolation switch: closed (grid connected) / open (system isolated). Not a specific device. */
function SwitchIcon({ open, u }: { open: boolean; u: number }) {
  const w = 92 * u;
  const h = 40 * u;
  const col = open ? C.inactive : C.utilityGridAC;
  return (
    <svg width={w} height={h} viewBox="0 0 92 40" style={{ flex: "none" }}>
      <line x1="2" y1="28" x2="26" y2="28" stroke={col} strokeWidth="5" strokeLinecap="round" />
      <line x1="66" y1="28" x2="90" y2="28" stroke={C.inverterAC} strokeWidth="5" strokeLinecap="round" />
      <circle cx="28" cy="28" r="5" fill="#F8FAFC" />
      <circle cx="64" cy="28" r="5" fill="#F8FAFC" />
      <line x1="28" y1="28" x2={open ? 58 : 64} y2={open ? 6 : 28} stroke="#F8FAFC" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function GridStatus({ scene, u, text }: { scene: Scene; u: number; text?: string }) {
  const frame = useCurrentFrame();
  const g = gridStatusAt(scene, frame);
  if (!g) return null;
  const color = g.phase === "normal" ? C.utilityGridAC : g.phase === "outage" ? C.fault : C.inactive;
  const mm = g.remainingMin !== null ? Math.max(0, g.remainingMin) : null;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 20 * u, padding: `${14 * u}px ${26 * u}px`, display: "flex", flexDirection: "column", gap: 8 * u, boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.25)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u }}>
        <Dot color={color} u={u} />
        <span style={{ color: "#F8FAFC", fontSize: 34 * u, fontWeight: 800 }}>{g.phase === "checking" && text ? text : GRID_TH[g.phase]}</span>
      </div>
      {g.phase === "checking" && mm !== null ? (
        <div style={{ color: "#CBD5E1", fontSize: 28 * u, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
          {text ? "" : `ตัวอย่าง ${g.delayMin ?? 5} นาที · `}เหลือ {Math.floor(mm)}:{String(Math.floor((mm % 1) * 60)).padStart(2, "0")} (เวลาจำลอง)
        </div>
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u }}>
        <SwitchIcon open={g.isolated || g.phase !== "normal"} u={u} />
        <span style={{ color: g.isolated ? C.inverterAC : "#CBD5E1", fontSize: 28 * u, fontWeight: 700 }}>{g.isolated ? "แยกวงจรออกจากการไฟฟ้าแล้ว" : g.phase === "normal" ? "เชื่อมต่อการไฟฟ้า" : "ตัดการเชื่อมต่อ"}</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ backup status badge
export const BACKUP_STATUS_TH: Record<BackupStatus, string> = {
  "grid-normal": "ทำงานปกติ (เชื่อมต่อการไฟฟ้า)",
  "grid-checking": "กำลังตรวจสอบโครงข่าย",
  "not-backup-capable": "ไม่มีไฟสำรอง",
  "backup-active": "ไฟสำรองทำงาน",
  overload: "กำลังไฟเกินขีดจำกัด · หยุดจ่ายไฟสำรอง",
  "overload-recovering": "รอระบบกลับมาทำงาน",
  "reserve-reached": "หยุดจ่ายไฟสำรอง (ถึงระดับสำรองขั้นต่ำ)",
  insufficient: "พลังงานไม่พอจ่ายไฟสำรอง",
  off: "ไฟสำรองไม่ทำงาน",
};
export function BackupStatusBadge({ scene, u, text }: { scene: Scene; u: number; text?: string }) {
  const frame = useCurrentFrame();
  const r = backupStateAt(scene, frame);
  if (!r) return null;
  const s = r.st.backupStatus;
  const gap = transferGain(scene.electrical, frame) < 1;
  const color = s === "backup-active" ? C.inverterAC : s === "overload" || s === "overload-recovering" ? C.fault : s === "grid-normal" ? C.utilityGridAC : C.inactive;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", alignItems: "center", gap: 14 * u, background: PANEL, borderRadius: 999, padding: `${12 * u}px ${28 * u}px`, borderLeft: `${8 * u}px solid ${gap ? C.inactive : color}` }}>
      <span style={{ color: "#94A3B8", fontSize: 26 * u, fontWeight: 700 }}>{text ?? "ระบบไฟสำรอง"}</span>
      <span style={{ color: "#F8FAFC", fontSize: 32 * u, fontWeight: 800 }}>{gap ? "กำลังสลับไปใช้ไฟสำรอง…" : BACKUP_STATUS_TH[s]}</span>
    </div>
  );
}

// ------------------------------------------------------------------ backup capacity gauge
export function backupCapacityAt(scene: Pick<Scene, "electrical" | "socTrack">, frame: number) {
  const r = backupStateAt(scene, frame);
  if (!r) return null;
  const bk = backupParams(r.scenario);
  const demand = bk.wiring === "whole-house" ? r.scenario.householdLoadKw : r.scenario.backupLoadKw;
  return { demandKw: demand, limitKw: bk.maxOutputKw, over: demand > bk.maxOutputKw + 0.005, status: r.st.backupStatus };
}
export function BackupCapacity({ scene, u, text }: { scene: Scene; u: number; text?: string }) {
  const frame = useCurrentFrame();
  const g = backupCapacityAt(scene, frame);
  if (!g) return null;
  const scaleMax = Math.max(g.limitKw * 1.4, g.demandKw * 1.05, 1);
  const W = 640 * u;
  const fill = Math.min(1, g.demandKw / scaleMax);
  const lim = g.limitKw / scaleMax;
  const barColor = g.over ? C.fault : C.inverterAC;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 22 * u, padding: `${18 * u}px ${26 * u}px`, display: "flex", flexDirection: "column", gap: 10 * u, width: W + 52 * u }}>
      <div style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{text ?? "กำลังไฟที่ต้องการ เทียบกับขีดจำกัดไฟสำรอง"}</div>
      <div style={{ position: "relative", width: W, height: 44 * u, borderRadius: 12 * u, background: "rgba(255,255,255,0.1)", overflow: "visible" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${fill * 100}%`, background: barColor, borderRadius: 12 * u }} />
        <div style={{ position: "absolute", left: `${lim * 100}%`, top: -10 * u, bottom: -10 * u, borderLeft: `${5 * u}px solid #F8FAFC` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 20 * u, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color: g.over ? C.fault : "#F8FAFC", fontSize: 34 * u, fontWeight: 800 }}>ต้องการ {kw(g.demandKw)}</span>
        <span style={{ color: "#F8FAFC", fontSize: 30 * u, fontWeight: 700 }}>ขีดจำกัด (ตัวอย่าง) {kw(g.limitKw)}</span>
      </div>
      {g.over ? (
        <div style={{ color: C.fault, fontSize: 30 * u, fontWeight: 800 }}>เกินขีดจำกัด · ระบบตัวอย่างหยุดจ่ายไฟสำรอง</div>
      ) : g.status === "overload-recovering" ? (
        <div style={{ color: "#CBD5E1", fontSize: 30 * u, fontWeight: 800 }}>อยู่ในขีดจำกัดแล้ว · รอระบบกลับมาจ่ายไฟ (ตัวอย่าง)</div>
      ) : g.status === "backup-active" ? (
        <div style={{ color: C.inverterAC, fontSize: 30 * u, fontWeight: 800 }}>อยู่ในขีดจำกัด · จ่ายไฟสำรองได้</div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ appliance power cards
export function powerCardsAt(o: { from: number; items?: { label: string; kw: number; from: number; off?: number }[] }, frame: number) {
  const local = frame - o.from;
  return (o.items ?? []).map((it) => ({ ...it, shown: local >= it.from, on: local >= it.from && (it.off === undefined || local < it.off) }));
}
export function PowerCards({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const cards = powerCardsAt(o, frame);
  const r = backupStateAt(scene, frame);
  const total = r ? r.st.requestedDemandKw : cards.filter((c) => c.on).reduce((a, c) => a + c.kw, 0);
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", flexDirection: "column", gap: 12 * u, width: 640 * u }}>
      {cards.map((c, i) => {
        const t = interpolate(frame - o.from - c.from, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        if (!c.shown) return null;
        return (
          <div key={i} style={{ opacity: t * (c.on ? 1 : 0.55), transform: `translateX(${(1 - t) * 30 * u}px)`, display: "flex", alignItems: "center", gap: 16 * u, background: PANEL, borderRadius: 16 * u, padding: `${12 * u}px ${22 * u}px` }}>
            <Dot color={c.on ? C.householdLoad : C.inactive} u={u} />
            <span style={{ color: "#F8FAFC", fontSize: 32 * u, fontWeight: 700, flex: 1, textDecoration: c.on ? "none" : "line-through" }}>{c.label}</span>
            <span style={{ color: c.on ? "#F8FAFC" : "#94A3B8", fontSize: 34 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", textDecoration: c.on ? "none" : "line-through" }}>{o.unit === "W" ? watts(c.kw) : kw(c.kw)}</span>
          </div>
        );
      })}
      <div style={{ display: "flex", alignItems: "center", gap: 16 * u, background: "#F8FAFC", borderRadius: 16 * u, padding: `${12 * u}px ${22 * u}px` }}>
        <span style={{ color: "#0F2747", fontSize: 32 * u, fontWeight: 800, flex: 1 }}>รวมที่ต้องการ</span>
        <span style={{ color: "#0F2747", fontSize: 40 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{o.totalUnit === "W" ? watts(total) : kw(total)}</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ load groups
export function LoadGroups({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const v = sampleElectrical(scene.electrical, frame);
  if (!v || !o.groups) return null;
  const essentialOn = v.backupPower > 0.5;
  const otherOn = v.housePower > 0.5;
  const col = (title: string, items: string[], on: boolean, accent: string) => (
    <div style={{ flex: 1, background: PANEL, borderRadius: 18 * u, padding: `${14 * u}px ${20 * u}px`, borderTop: `${6 * u}px solid ${on ? accent : C.inactive}` }}>
      <div style={{ color: "#F8FAFC", fontSize: 28 * u, fontWeight: 800, marginBottom: 6 * u }}>{title}</div>
      <div style={{ color: on ? accent : "#94A3B8", fontSize: 24 * u, fontWeight: 700, marginBottom: 8 * u }}>{on ? "มีไฟ" : "ไม่มีไฟ"}</div>
      {items.map((it) => (
        <div key={it} style={{ display: "flex", alignItems: "center", gap: 10 * u, color: on ? "#F8FAFC" : "#94A3B8", fontSize: 27 * u, fontWeight: 600, lineHeight: 1.45 }}>
          <Dot color={on ? C.householdLoad : C.inactive} u={u} size={16} />
          {it}
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, display: "flex", flexDirection: o.stacked ? "column" : "row", gap: 14 * u, width: (o.stacked ? 430 : 860) * u }}>
      {col("วงจรสำรอง (โหลดสำคัญ)", o.groups.essential, essentialOn, C.inverterAC)}
      {col("วงจรอื่น ๆ", o.groups.other, otherOn, C.utilityGridAC)}
    </div>
  );
}

// ------------------------------------------------------------------ runtime card
/** Runtime from capacity, start SOC, reserve, discharge efficiency and load (pure; also used by tests). */
export function backupRuntime(p: { capacityKwh: number; startSoc: number; reserveSoc: number; dischargeEfficiency: number; loadKw: number }) {
  const storedKwh = p.capacityKwh * Math.max(0, p.startSoc - p.reserveSoc);
  const deliverableKwh = storedKwh * p.dischargeEfficiency;
  const hours = p.loadKw > 0 ? deliverableKwh / p.loadKw : Infinity;
  return { storedKwh, deliverableKwh, hours };
}
export function runtimeAt(scene: Pick<Scene, "electrical" | "socTrack">, o: Pick<Overlay, "from">) {
  const k = activeKey(scene, o.from);
  if (!k) return null;
  const bp = batteryParams(k.scenario.battery);
  const bk = backupParams(k.scenario);
  // the worked example starts from the scene's start (e.g. 18:00 at 100 %), not from the moment the card appears
  const startSoc = socAt(scene, 0) ?? bp.stateOfCharge;
  const reserve = k.scenario.backup?.reserveSoc ?? bp.minSoc;
  const loadKw = bk.wiring === "whole-house" ? k.scenario.householdLoadKw : k.scenario.backupLoadKw;
  return { ...backupRuntime({ capacityKwh: bp.capacityKwh, startSoc, reserveSoc: reserve, dischargeEfficiency: bp.dischargeEfficiency, loadKw }), capacityKwh: bp.capacityKwh, startSoc, reserve, eff: bp.dischargeEfficiency, loadKw };
}
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
export function RuntimeCard({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const r = runtimeAt(scene, o);
  if (!r) return null;
  const h = Math.floor(r.hours);
  const m = Math.round((r.hours - h) * 60);
  const rows: [string, string][] = [
    ["พลังงานที่ใช้ได้", `${r.capacityKwh} kWh × (${Math.round(r.startSoc * 100)}% − ${Math.round(r.reserve * 100)}%) = ${n1(r.storedKwh)} kWh`],
    ["หลังหักการสูญเสีย", `${n1(r.storedKwh)} × ${r.eff} = ${n1(r.deliverableKwh)} kWh`],
    ["ใช้ไฟ " + kw(r.loadKw), `${n1(r.deliverableKwh)} ÷ ${n1(r.loadKw)} = ${n1(r.hours)} ชั่วโมง`],
  ];
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 22 * u, padding: `${18 * u}px ${26 * u}px`, width: 860 * u, display: "flex", flexDirection: "column", gap: 8 * u }}>
      <div style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{o.text ?? "ไฟสำรองใช้ได้นานเท่าไร? (ตัวอย่าง)"}</div>
      {rows.map(([a, b], i) => {
        const t = interpolate(frame - o.from, [i * 18, i * 18 + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ opacity: t, display: "flex", flexDirection: "column" }}>
            <span style={{ color: "#94A3B8", fontSize: 24 * u, fontWeight: 600 }}>{a}</span>
            <span style={{ color: "#F8FAFC", fontSize: 32 * u, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{b}</span>
          </div>
        );
      })}
      <div style={{ opacity: interpolate(frame - o.from, [54, 66], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), color: C.solarDC, fontSize: 44 * u, fontWeight: 800 }}>
        ≈ {h} ชั่วโมง {m} นาที
      </div>
      <div style={{ color: "#94A3B8", fontSize: 22 * u }}>ระยะเวลาจริงขึ้นอยู่กับการใช้ไฟ การตั้งค่า อุณหภูมิ อายุแบตเตอรี่ และการใช้พลังงานของอุปกรณ์</div>
    </div>
  );
}
