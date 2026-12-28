/**
 * Battery-sizing overlays (EP005, reusable). Every number is COMPUTED by estimateRuntime() / runtimeProgress()
 * (src/engine/energy-flow/runtime.ts) from the overlay's battery values or, when omitted, from the scene's
 * battery / backup settings — nothing but labels is typed by hand.
 *
 *  - "battery-scenarios": 2–3 independent batteries discharging at a constant load on ONE synchronized story
 *                         clock: fill above the reserve, reserve band, remaining-time countdown; "over limit"
 *                         when the load exceeds the output. Also used for the capacity comparison.
 *  - "energy-breakdown":  nominal capacity → reserve kept → conversion losses → energy delivered, step by step.
 *  - "calc-steps":        worked calculation cards revealed on the dialogue (label + formula / result).
 *
 * Colours only from the approved energy-flow tokens: battery energy = battery green, reserve / losses =
 * inactive grey, highlighted result = solar yellow (as the runtime card), red only for warnings.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { batteryParams, backupParams } from "../engine/energy-flow/scenario";
import { socAt } from "../engine/energy-flow/soc";
import { estimateRuntime, formatDurationTh, runtimeProgress, type RuntimeInput } from "../engine/energy-flow/runtime";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";

type Overlay = Scene["overlays"][number];
const PANEL = "rgba(14,26,51,0.88)";
const ink = "#F8FAFC";
const muted = "#94A3B8";
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Battery defaults from the scene at a frame (active electrical key + simulated SOC). */
export function sceneBatteryDefaults(scene: Pick<Scene, "electrical" | "socTrack">, frame: number): Omit<RuntimeInput, "loadKw"> {
  let k = scene.electrical[0];
  for (const key of scene.electrical) if (key.frame <= frame) k = key;
  const bp = batteryParams(k?.scenario.battery);
  const limit = k ? Math.min(bp.maxDischargeKw, backupParams(k.scenario).maxOutputKw) : bp.maxDischargeKw;
  return {
    capacityKwh: bp.capacityKwh,
    startSoc: socAt(scene, frame) ?? bp.stateOfCharge,
    reserveSoc: k?.scenario.backup?.reserveSoc ?? bp.minSoc,
    dischargeEfficiency: bp.dischargeEfficiency,
    maxOutputKw: limit,
  };
}

// ------------------------------------------------------------------ battery scenarios
export function scenarioInputs(o: Pick<Overlay, "scenarios" | "from">, scene: Pick<Scene, "electrical" | "socTrack">): RuntimeInput[] {
  const d = sceneBatteryDefaults(scene, o.from);
  return (o.scenarios ?? []).map((s) => ({
    capacityKwh: s.capacityKwh ?? d.capacityKwh,
    startSoc: s.startSoc ?? d.startSoc,
    reserveSoc: s.reserveSoc ?? d.reserveSoc,
    dischargeEfficiency: s.dischargeEfficiency ?? d.dischargeEfficiency,
    maxOutputKw: s.maxOutputKw ?? d.maxOutputKw,
    loadKw: s.loadKw,
  }));
}
/** Shared story hours elapsed at a frame (0 before the countdown, `hours` after it). */
export function countdownHoursAt(o: Pick<Overlay, "from" | "countdown">, frame: number): number {
  if (!o.countdown) return 0;
  const start = o.from + o.countdown.from;
  return interpolate(frame, [start, start + o.countdown.frames], [0, o.countdown.hours], clamp);
}
export function batteryScenariosAt(o: Pick<Overlay, "from" | "countdown" | "scenarios">, scene: Pick<Scene, "electrical" | "socTrack">, frame: number) {
  const t = countdownHoursAt(o, frame);
  return scenarioInputs(o, scene).map((p, i) => ({ input: p, label: o.scenarios![i]!.label, sublabel: o.scenarios![i]!.sublabel, estimate: estimateRuntime(p), progress: runtimeProgress(p, t), elapsedHours: t }));
}

function BatteryIcon({ soc, reserve, maxCap, cap, over, u }: { soc: number; reserve: number; maxCap: number; cap: number; over: boolean; u: number }) {
  // height proportional to capacity (capacity comparison), width fixed
  const H = 300 * u * (cap / maxCap);
  const W = 120 * u;
  return (
    <div style={{ height: 300 * u, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ position: "relative", width: W, height: H, borderRadius: 14 * u, border: `${5 * u}px solid ${over ? C.fault : ink}`, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${reserve * 100}%`, background: C.inactive }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: `${reserve * 100}%`, height: `${Math.max(0, soc - reserve) * 100}%`, background: over ? C.inactive : C.batteryDC }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: `${reserve * 100}%`, borderTop: `${3 * u}px dashed ${ink}` }} />
      </div>
    </div>
  );
}

export function BatteryScenarios({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const rows = batteryScenariosAt(o, scene, frame);
  if (!rows.length) return null;
  const maxCap = Math.max(...rows.map((r) => r.input.capacityKwh));
  const elapsed = rows[0]!.elapsedHours;
  const colW = (rows.length > 2 ? 300 : 420) * u;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${18 * u}px ${22 * u}px`, display: "flex", flexDirection: "column", gap: 12 * u }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 * u }}>
        <span style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{o.text ?? "เริ่มที่ 100% ทุกแบบ · แยกกันคนละสถานการณ์"}</span>
        {o.countdown ? <span style={{ color: ink, fontSize: 28 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>เวลาผ่านไป {formatDurationTh(elapsed, true)}</span> : null}
      </div>
      <div style={{ display: "flex", gap: 14 * u }}>
        {rows.map((r, i) => {
          const over = r.estimate.status === "over-limit";
          const done = r.progress.reachedReserve && r.estimate.hours !== null;
          const remain = r.progress.remainingHours;
          return (
            <div key={i} style={{ width: colW, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 * u, opacity: interpolate(frame - o.from, [i * 8, i * 8 + 12], [0, 1], clamp) }}>
              <span style={{ color: ink, fontSize: 34 * u, fontWeight: 800, textAlign: "center", lineHeight: 1.15 }}>{r.label}</span>
              {r.sublabel ? <span style={{ color: muted, fontSize: 23 * u, fontWeight: 600, textAlign: "center", lineHeight: 1.25, minHeight: 58 * u }}>{r.sublabel}</span> : null}
              <BatteryIcon soc={r.progress.soc} reserve={r.input.reserveSoc} maxCap={maxCap} cap={r.input.capacityKwh} over={over} u={u} />
              <span style={{ color: muted, fontSize: 22 * u, fontWeight: 600 }}>
                {r.input.capacityKwh} kWh · ใช้ไฟ {n1(r.input.loadKw)} kW
              </span>
              {over ? (
                <span style={{ color: C.fault, fontSize: 28 * u, fontWeight: 800, textAlign: "center", lineHeight: 1.2 }}>เกินขีดจำกัด {n1(r.input.maxOutputKw ?? 0)} kW</span>
              ) : (
                <>
                  <span style={{ color: done ? C.inactive : C.solarDC, fontSize: (rows.length > 2 ? 30 : 36) * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", textAlign: "center", lineHeight: 1.15, whiteSpace: "nowrap" }}>
                    {done ? "ถึงระดับสำรอง" : remain === null ? "—" : `เหลือ ${formatDurationTh(remain, true)}`}
                  </span>
                  <span style={{ color: ink, fontSize: 25 * u, fontWeight: 700 }}>รวม ≈ {r.estimate.hours === null ? "—" : formatDurationTh(r.estimate.hours, true)}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ color: muted, fontSize: 21 * u }}>โหลดคงที่ · ตัวเลขตัวอย่าง · เส้นประ = ระดับสำรอง (พลังงานยังอยู่ในแบตเตอรี่)</div>
    </div>
  );
}

// ------------------------------------------------------------------ energy breakdown
export function energyBreakdownAt(o: Pick<Overlay, "from" | "battery">, scene: Pick<Scene, "electrical" | "socTrack">) {
  const d = sceneBatteryDefaults(scene, o.from);
  const b = o.battery ?? {};
  const p = { capacityKwh: b.capacityKwh ?? d.capacityKwh, startSoc: b.startSoc ?? d.startSoc, reserveSoc: b.reserveSoc ?? d.reserveSoc, dischargeEfficiency: b.dischargeEfficiency ?? d.dischargeEfficiency, loadKw: 1 };
  return { input: p, ...estimateRuntime(p) };
}
const HATCH = `repeating-linear-gradient(45deg, ${C.inactive} 0 8px, rgba(100,116,139,0.35) 8px 16px)`;

export function EnergyBreakdown({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const r = energyBreakdownAt(o, scene);
  const at = (i: number) => {
    const s = o.steps?.[i];
    const f = s ? s.from : i * 30;
    return interpolate(frame - o.from, [f, f + 12], [0, 1], clamp);
  };
  const cap = r.input.capacityKwh;
  const W = 760 * u;
  const pct = (v: number) => `${(v / cap) * 100}%`;
  const reservePct = Math.round(r.input.reserveSoc * 100);
  const effPct = Math.round(r.input.dischargeEfficiency * 100);
  const s1 = at(1);
  const s2 = at(2);
  const s3 = at(3);
  const rows: [number, string, string, string][] = [
    [at(0), C.batteryDC, "ความจุตามสเปก (ตัวอย่าง)", `${n1(cap)} kWh`],
    [s1, C.inactive, `สำรองไว้ ${reservePct}% (ยังอยู่ในแบตเตอรี่)`, `${n1(r.reserveKwh)} kWh`],
    [s2, C.inactive, `สูญเสียในการแปลงไฟ (ประสิทธิภาพ ${effPct}%)`, `${n1(r.lossesKwh)} kWh`],
    [s3, C.batteryDC, "ใช้งานได้จริงที่ปลั๊กไฟ", `≈ ${n1(r.deliverableKwh)} kWh`],
  ];
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${20 * u}px ${26 * u}px`, width: W + 52 * u, display: "flex", flexDirection: "column", gap: 12 * u }}>
      <div style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{o.text ?? "พลังงานในแบตเตอรี่ ไปไหนบ้าง?"}</div>
      <div style={{ position: "relative", width: W, height: 64 * u, borderRadius: 14 * u, overflow: "hidden", background: C.batteryDC, opacity: at(0) }}>
        {/* reserve: right end, kept in the battery */}
        <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: pct(r.reserveKwh * s1), background: C.inactive }} />
        {/* losses: next to the reserve */}
        <div style={{ position: "absolute", top: 0, bottom: 0, right: pct(r.reserveKwh), width: pct(r.lossesKwh * s2), background: HATCH }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: pct(r.deliverableKwh), border: `${4 * u}px solid ${ink}`, borderRadius: 14 * u, opacity: s3 }} />
      </div>
      {rows.map(([t, col, a, b], i) => (
        <div key={i} style={{ opacity: t, display: "flex", alignItems: "center", gap: 14 * u }}>
          <span style={{ width: 26 * u, height: 26 * u, borderRadius: 6 * u, background: i === 2 ? HATCH : col, flex: "none" }} />
          <span style={{ color: i === 3 ? ink : "#CBD5E1", fontSize: (i === 3 ? 32 : 28) * u, fontWeight: i === 3 ? 800 : 600, flex: 1 }}>{a}</span>
          <span style={{ color: i === 3 ? C.solarDC : ink, fontSize: (i === 3 ? 44 : 32) * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{b}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ calculation steps
export function CalcSteps({ o, u }: { o: Overlay; u: number }) {
  const frame = useCurrentFrame();
  const steps = o.steps ?? [];
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 24 * u, padding: `${20 * u}px ${28 * u}px`, width: 820 * u, display: "flex", flexDirection: "column", gap: 10 * u }}>
      {o.text ? <div style={{ color: "#CBD5E1", fontSize: 26 * u, fontWeight: 600 }}>{o.text}</div> : null}
      {steps.map((s, i) => {
        const t = interpolate(frame - o.from - s.from, [0, 12], [0, 1], clamp);
        return (
          <div key={i} style={{ opacity: t, transform: `translateY(${(1 - t) * 14 * u}px)`, display: "flex", flexDirection: "column" }}>
            {s.label ? <span style={{ color: muted, fontSize: 24 * u, fontWeight: 600 }}>{s.label}</span> : null}
            <span style={{ color: s.emphasis ? C.solarDC : ink, fontSize: (s.emphasis ? 46 : 34) * u, fontWeight: 800, fontVariantNumeric: "tabular-nums", lineHeight: 1.25 }}>{s.text}</span>
          </div>
        );
      })}
    </div>
  );
}
