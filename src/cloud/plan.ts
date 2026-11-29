/** Render planning helpers for cloud jobs: scene ranges, segments, failure classes, sensitivity. */
import { episodeDurationInFrames, sceneStartFrames, type Episode } from "../schemas/episode";
import { PRIVATE_VOICE_KEYS } from "./layout";

/** Inclusive frame range of one scene in the (timed) episode. */
export function sceneFrameRange(ep: Episode, sceneId: string): [number, number] {
  const i = ep.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) throw new Error(`scene "${sceneId}" not found (scenes: ${ep.scenes.map((s) => s.id).join(", ")})`);
  const start = sceneStartFrames(ep)[i]!;
  return [start, start + ep.scenes[i]!.durationInFrames - 1];
}

/** Split [0, total) into n contiguous inclusive ranges on exact frame boundaries. */
export function segmentRanges(total: number, n: number): [number, number][] {
  const k = Math.max(1, Math.min(n, total));
  const out: [number, number][] = [];
  for (let i = 0; i < k; i++) {
    const a = Math.floor((i * total) / k);
    const b = Math.floor(((i + 1) * total) / k) - 1;
    out.push([a, b]);
  }
  return out;
}

export const episodeFrames = (ep: Episode) => episodeDurationInFrames(ep);

/** Out-of-memory failures are the only ones retried (once, at concurrency 1). */
export function classifyFailure(exitCode: number | null, signal: string | null, logTail: string): "oom" | "other" {
  if (signal === "SIGKILL" || exitCode === 137) return "oom";
  if (/out of memory|ENOMEM|JavaScript heap out of memory|Allocation failed|Target closed|Page crashed|SIGKILL|was killed/i.test(logTail)) return "oom";
  return "other";
}

type Line = Episode["scenes"][number]["dialogue"][number];
/** Dialogue lines audible inside an inclusive frame range (whole episode when omitted). */
function linesIn(ep: Episode, range?: [number, number] | null): Line[] {
  const starts = sceneStartFrames(ep);
  const out: Line[] = [];
  ep.scenes.forEach((s, i) => {
    for (const d of s.dialogue) {
      if (!range) {
        out.push(d);
        continue;
      }
      const a = starts[i]! + (d.from ?? 0);
      const b = a + Math.ceil(((d.audio?.durationMs ?? 0) / 1000) * ep.fps);
      if (a <= range[1] && b >= range[0]) out.push(d);
    }
  });
  return out;
}

/** Lines whose audio is a private (cloned) voice that is actually present in this render. */
export function privateVoiceLines(ep: Episode, range?: [number, number] | null): string[] {
  return linesIn(ep, range).filter((d) => d.audio && d.audio.source !== "mock" && PRIVATE_VOICE_KEYS.includes(d.audio.voiceKey ?? "")).map((d) => d.id);
}

export function placeholderLines(ep: Episode, range?: [number, number] | null): string[] {
  return linesIn(ep, range).filter((d) => d.audio?.source === "mock").map((d) => d.id);
}
