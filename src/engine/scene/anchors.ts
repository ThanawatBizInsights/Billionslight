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

type Dialogue = Pick<Scene["dialogue"][number], "id" | "from" | "durationInFrames">[];
/**
 * Frame of a line anchor: `afterLine` = that line's end (start + audio duration), else `onLine` = its start;
 * plus `offset`. undefined when the item has no anchor or the line is missing.
 */
export function lineAnchorFrame(dialogue: Dialogue, a: { onLine?: string; afterLine?: string; offset?: number }): number | undefined {
  if (a.afterLine) {
    const d = dialogue.find((x) => x.id === a.afterLine);
    return d ? Math.max(0, d.from + (d.durationInFrames ?? 0) + (a.offset ?? 0)) : undefined;
  }
  if (a.onLine) {
    const d = dialogue.find((x) => x.id === a.onLine);
    return d ? Math.max(0, d.from + (a.offset ?? 0)) : undefined;
  }
  return undefined;
}

export function resolveLineAnchors(scene: Scene): Scene {
  const start = (id: string | undefined) => (id ? scene.dialogue.find((d) => d.id === id)?.from : undefined);
  const at = <T extends { onLine?: string; afterLine?: string; offset?: number }>(item: T, key: "frame" | "from"): T => {
    const s = lineAnchorFrame(scene.dialogue, item);
    return s === undefined ? item : { ...item, [key]: s };
  };
  // power-card items: line anchors → frames relative to the (resolved) overlay start
  const items = (o: Scene["overlays"][number]): Scene["overlays"][number] => {
    if (!o.items?.some((it) => it.onLine || it.afterLine || it.offOnLine || it.offAfterLine)) return o;
    return {
      ...o,
      items: o.items.map((it) => {
        const f = lineAnchorFrame(scene.dialogue, it);
        const off = lineAnchorFrame(scene.dialogue, { onLine: it.offOnLine, afterLine: it.offAfterLine, offset: it.offOffset });
        return { ...it, ...(f !== undefined ? { from: Math.max(0, f - o.from) } : {}), ...(off !== undefined ? { off: Math.max(0, off - o.from) } : {}) };
      }),
    };
  };
  // calc-steps / energy-breakdown steps and the battery-scenarios countdown: line anchors → overlay-relative frames
  const rel = (o: Scene["overlays"][number]): Scene["overlays"][number] => {
    const relFrom = <T extends { from: number; onLine?: string; afterLine?: string; offset?: number }>(it: T): T => {
      const f = lineAnchorFrame(scene.dialogue, it);
      return f === undefined ? it : { ...it, from: Math.max(0, f - o.from) };
    };
    return {
      ...o,
      ...(o.steps ? { steps: o.steps.map(relFrom) } : {}),
      ...(o.countdown ? { countdown: relFrom(o.countdown) } : {}),
    };
  };
  return {
    ...scene,
    electrical: scene.electrical.map((k) => at(k, "frame")).sort((a, b) => a.frame - b.frame),
    lighting: { ...scene.lighting, transitions: scene.lighting.transitions.map((t) => at(t, "frame")).sort((a, b) => a.frame - b.frame) },
    environment: { ...scene.environment, states: scene.environment.states.map((s) => at(s, "frame")).sort((a, b) => a.frame - b.frame) },
    overlays: scene.overlays.map((o) => {
      const r = rel(items(at(o, "from")));
      const end = o.untilAfterLine ? lineAnchorFrame(scene.dialogue, { afterLine: o.untilAfterLine, offset: o.untilOffset }) : start(o.untilLine);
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
      .map((o) => {
        const l = o.layouts?.[aspect];
        if (!l) return o;
        return { ...o, ...(l.anchor ? { anchor: l.anchor } : {}), ...(l.stacked !== undefined ? { stacked: l.stacked } : {}) };
      }),
  };
}

/** Line anchors → simulated battery SOC (clocked scenes) → per-aspect overrides. */
export const prepareScene = (scene: Scene, aspect: string): Scene => applyFormat(resolveBatterySoc(resolveOverloadRecovery(resolveGridReconnect(resolveLineAnchors(scene)))), aspect);
