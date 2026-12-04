/**
 * Scene preparation before rendering (pure, deterministic):
 *  - resolveLineAnchors: items with `onLine` start at that dialogue line's (audio-timed)
 *    start + `offset` — electrical keyframes, lighting transitions, environment states,
 *    overlays and sound cues. Camera shots, clips and expressions are resolved in SceneView.
 *  - applyFormat: per-aspect overrides (scene.formats[aspect].camera / labelAnchors, overlay layouts).
 */
import type { Scene } from "../../schemas/episode";
import { resolveBatterySoc } from "../energy-flow/soc";
import { resolveGridReconnect, resolveOverloadRecovery } from "../energy-flow/transitions";

export function resolveLineAnchors(scene: Scene): Scene {
  const start = (id: string | undefined) => (id ? scene.dialogue.find((d) => d.id === id)?.from : undefined);
  const at = <T extends { onLine?: string; offset?: number }>(item: T, key: "frame" | "from"): T => {
    const s = start(item.onLine);
    return s === undefined ? item : { ...item, [key]: Math.max(0, s + (item.offset ?? 0)) };
  };
  return {
    ...scene,
    electrical: scene.electrical.map((k) => at(k, "frame")).sort((a, b) => a.frame - b.frame),
    lighting: { ...scene.lighting, transitions: scene.lighting.transitions.map((t) => at(t, "frame")).sort((a, b) => a.frame - b.frame) },
    environment: { ...scene.environment, states: scene.environment.states.map((s) => at(s, "frame")).sort((a, b) => a.frame - b.frame) },
    overlays: scene.overlays.map((o) => {
      const r = at(o, "from");
      const end = start(o.untilLine);
      return end !== undefined && end > r.from ? { ...r, durationInFrames: end - r.from } : r;
    }),
    audio: scene.audio.map((c) => at(c, "from")),
    clock: scene.clock.map((c) => at(c, "frame")).sort((a, b) => a.frame - b.frame),
  };
}

export function applyFormat(scene: Scene, aspect: string): Scene {
  const f = scene.formats?.[aspect];
  return {
    ...scene,
    camera: f?.camera ?? scene.camera,
    energyFlow: f?.labelAnchors ? { ...scene.energyFlow, labelAnchors: { ...scene.energyFlow.labelAnchors, ...f.labelAnchors } } : scene.energyFlow,
    overlays: scene.overlays
      .filter((o) => !o.layouts?.[aspect]?.hidden)
      .map((o) => (o.layouts?.[aspect]?.anchor ? { ...o, anchor: o.layouts[aspect]!.anchor! } : o)),
  };
}

/** Line anchors → simulated battery SOC (clocked scenes) → per-aspect overrides. */
export const prepareScene = (scene: Scene, aspect: string): Scene => applyFormat(resolveBatterySoc(resolveOverloadRecovery(resolveGridReconnect(resolveLineAnchors(scene)))), aspect);
