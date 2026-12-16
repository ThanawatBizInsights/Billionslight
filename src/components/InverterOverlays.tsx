/**
 * Inverter-comparison overlays (EP008, reusable). Values are DERIVED per frame from the scene's electrical keyframes:
 * the overlay's `system` (keyframe `systems` patch, e.g. "a" / "b") → its scenario.pvArray → the module-level PV model
 * (src/engine/energy-flow/pv-array.ts). Nothing is typed by hand.
 *
 *  - "module-grid":  the array as tiles (row-major, like the roof). Brightness = each module's delivered DC power
 *                    relative to its rating; a small mark shows bypassed cell groups (string architecture). No kW or %
 *                    on screen by default (shading is shown qualitatively — owner decision EP008 D4).
 *  - "monitor-card": what an owner's monitoring typically shows — style "system" (total + per MPPT input / string)
 *                    or "module" (per-module watts, the weakest module highlighted). Availability depends on equipment.
 *
 * Colours only from the approved tokens. Simplified educational model, not a design tool.
 */
import { useCurrentFrame } from "remotion";
import { ENERGY_FLOW_COLORS as C } from "../config/energy-flow";
import { progress } from "../engine/animation/core";
import { simulateArray, type PvArrayInput, type PvArrayResult } from "../engine/energy-flow/pv-array";
import { systemKeys } from "../engine/energy-flow/timeline";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";

type Overlay = Scene["overlays"][number];
const PANEL = "rgba(14,26,51,0.9)";
const ink = "#F8FAFC";
const muted = "#A8B4C7";

/** Module results of a system at a frame, cross-faded over the keyframe transition (pure; tested). */
export function arrayAt(scene: Pick<Scene, "electrical">, system: string | undefined, frame: number): (PvArrayResult & { input: PvArrayInput }) | null {
  const keys = system ? systemKeys(scene.electrical as never, system) : (scene.electrical as never as ReturnType<typeof systemKeys>);
  if (!keys.length) return null;
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  let i = 0;
  for (let k = 0; k < sorted.length; k++) if (sorted[k]!.frame <= frame) i = k;
  const cur = sorted[i]!;
  const input = cur.scenario.pvArray as PvArrayInput | undefined;
  if (!input) return null;
  const now = simulateArray(input, cur.scenario.solarIrradiance);
  const prevIn = i > 0 ? (sorted[i - 1]!.scenario.pvArray as PvArrayInput | undefined) : undefined;
  const t = progress(frame, cur.frame, cur.frame + cur.transitionFrames, "easeInOut");
  if (!prevIn || t >= 1 || prevIn.modules !== input.modules) return { ...now, input };
  const prev = simulateArray(prevIn, sorted[i - 1]!.scenario.solarIrradiance);
  const mix = (a: number, b: number) => a + (b - a) * t;
  return {
    ...now,
    input,
    modules: now.modules.map((m, k) => ({ ...m, operatingW: mix(prev.modules[k]!.operatingW, m.operatingW), mppW: mix(prev.modules[k]!.mppW, m.mppW), bypassed: t < 0.5 ? prev.modules[k]!.bypassed : m.bypassed })),
    groups: now.groups.map((g, k) => ({ ...g, dcW: mix(prev.groups[k]?.dcW ?? g.dcW, g.dcW), acW: mix(prev.groups[k]?.acW ?? g.acW, g.acW) })),
    dcW: mix(prev.dcW, now.dcW),
    acW: mix(prev.acW, now.acW),
    mismatchW: mix(prev.mismatchW, now.mismatchW),
  };
}

const ARCH_TH: Record<string, string> = { string: "String Inverter", optimizer: "String + Optimizer", micro: "Microinverter" };

export function ModuleGrid({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const r = arrayAt(scene, o.system, frame);
  if (!r) return null;
  const cols = o.columns ?? 5;
  const rated = r.input.moduleRatedW;
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: PANEL, borderRadius: 22 * u, padding: `${14 * u}px ${20 * u}px`, width: 470 * u, display: "flex", flexDirection: "column", gap: 10 * u }}>
      <div style={{ color: ink, fontWeight: 800, fontSize: 30 * u, lineHeight: 1.2 }}>{o.text ?? ARCH_TH[r.architecture]}</div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 7 * u }}>
        {r.modules.map((m) => {
          const k = Math.max(0, Math.min(1, m.operatingW / rated));
          return (
            <div key={m.index} style={{ position: "relative", height: 62 * u, borderRadius: 7 * u, background: C.inactive, overflow: "hidden", border: `${2 * u}px solid rgba(248,250,252,0.25)` }}>
              <div style={{ position: "absolute", inset: 0, background: C.solarDC, opacity: 0.12 + 0.88 * k }} />
              {r.architecture === "string" && m.bypassed > 0 && (
                <div style={{ position: "absolute", right: 4 * u, bottom: 3 * u, display: "flex", gap: 3 * u }}>
                  {Array.from({ length: m.bypassed }, (_, i) => <span key={i} style={{ width: 9 * u, height: 9 * u, borderRadius: 2 * u, background: ink }} />)}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 18 * u, color: muted, fontWeight: 600, fontSize: 22 * u, flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6 * u }}><i style={{ width: 16 * u, height: 16 * u, background: C.solarDC, borderRadius: 3 * u }} />ผลิตเต็มที่</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 * u }}><i style={{ width: 16 * u, height: 16 * u, background: C.solarDC, opacity: 0.35, borderRadius: 3 * u }} />ผลิตลดลง</span>
        {r.architecture === "string" && <span style={{ display: "flex", alignItems: "center", gap: 6 * u }}><i style={{ width: 9 * u, height: 9 * u, background: ink, borderRadius: 2 * u }} />Bypass Diode ทำงาน</span>}
      </div>
    </div>
  );
}

export function MonitorCard({ o, scene, u }: { o: Overlay; scene: Scene; u: number }) {
  const frame = useCurrentFrame();
  const r = arrayAt(scene, o.system, frame);
  if (!r) return null;
  const kw = (w: number) => `${(w / 1000).toFixed(1)} kW`;
  const perModule = o.style === "module";
  const weakest = r.modules.reduce((a, m) => (m.operatingW < a.operatingW ? m : a), r.modules[0]!);
  const uneven = r.modules.some((m) => m.operatingW < r.input.moduleRatedW * 0.9 * (scene.electrical[0]?.scenario.solarIrradiance ?? 1));
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: "#F8FAFC", color: "#0F2747", borderRadius: 26 * u, padding: `${16 * u}px ${22 * u}px`, width: 470 * u, boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.3)`, display: "flex", flexDirection: "column", gap: 10 * u }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontWeight: 800, fontSize: 28 * u }}>{o.text ?? (perModule ? "ดูรายแผง" : "ดูระดับระบบ")}</span>
        <span style={{ fontWeight: 700, fontSize: 22 * u, color: "#64748B" }}>ตัวอย่างหน้าจอ</span>
      </div>
      {perModule ? (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${o.columns ?? 5}, 1fr)`, gap: 6 * u }}>
          {r.modules.map((m) => {
            const low = uneven && m.index === weakest.index;
            return (
              <div key={m.index} style={{ borderRadius: 8 * u, padding: `${6 * u}px 0`, textAlign: "center", fontWeight: 800, fontSize: 22 * u, background: low ? "rgba(239,68,68,0.14)" : "rgba(251,191,36,0.18)", border: `${2 * u}px solid ${low ? C.fault : "transparent"}` }}>
                {Math.round(m.operatingW)} W
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 * u, fontWeight: 700, fontSize: 26 * u }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>กำลังผลิตรวม</span><b>{kw(r.acW)}</b></div>
          {r.groups.map((g, i) => (
            <div key={g.id} style={{ display: "flex", justifyContent: "space-between", color: "#334155", fontSize: 24 * u }}><span>{r.architecture === "micro" ? `ชุด ${i + 1}` : `String ${i + 1} (${g.modules.length} แผง)`}</span><b>{kw(g.acW)}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}
