/** Render planning helpers for cloud jobs: scene ranges, segments, failure classes, sensitivity. */
import { episodeDurationInFrames, sceneStartFrames, type Episode } from "../schemas/episode";
/**
 * Voices whose audio is private (owner's cloned voice). Renders that contain
 * them are never delivered as plain public artifacts (encrypted or withheld).
 */
export const PRIVATE_VOICE_KEYS = ["narrator"];

/** Inclusive frame range of one scene in the (timed) episode. */
export function sceneFrameRange(ep: Episode, scope: string): [number, number] {
  // "<first>+<last>" = the contiguous span from the start of <first> to the end of <last> (short multi-scene
  // checks, e.g. two adjacent scenes at 1080p); a single id = that scene alone.
  const ids = scope.split("+");
  if (ids.length > 2) throw new Error(`scope "${scope}": use one scene id or "<first>+<last>"`);
  const index = (id: string) => {
    const i = ep.scenes.findIndex((s) => s.id === id);
    if (i < 0) throw new Error(`scene "${id}" not found (scenes: ${ep.scenes.map((s) => s.id).join(", ")})`);
    return i;
  };
  const a = index(ids[0]!);
  const b = index(ids.at(-1)!);
  if (b < a) throw new Error(`scope "${scope}": "${ids[1]}" comes before "${ids[0]}" in the episode`);
  const starts = sceneStartFrames(ep);
  return [starts[a]!, starts[b]! + ep.scenes[b]!.durationInFrames - 1];
}

/**
 * Draft-only "main video" export: every frame before `sceneId` starts, i.e. the
 * episode without that scene and everything after it. With a fade transition the
 * excluded scene's crossfade frames are excluded too, so no frame shows it.
 */
export function rangeBeforeScene(ep: Episode, sceneId: string): [number, number] {
  const i = ep.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) throw new Error(`scene "${sceneId}" not found (scenes: ${ep.scenes.map((s) => s.id).join(", ")})`);
  if (i === 0) throw new Error(`cannot end before the first scene "${sceneId}"`);
  return [0, sceneStartFrames(ep)[i]! - 1];
}

/** Keep the subtitle cues that start before `endSec`, clipping the last one at `endSec`. */
export function truncateSrt(srt: string, endSec: number): string {
  const toSec = (t: string) => {
    const [h, m, rest] = t.split(":");
    const [sec, ms] = rest!.split(",");
    return Number(h) * 3600 + Number(m) * 60 + Number(sec) + Number(ms) / 1000;
  };
  const fmt = (x: number) => {
    const ms = Math.round(x * 1000);
    const p = (n: number, w = 2) => String(n).padStart(w, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  const cues = srt.replace(/\r/g, "").trim().split(/\n\s*\n/);
  const kept: string[] = [];
  for (const c of cues) {
    const lines = c.split("\n");
    const t = /(\d+:\d+:\d+,\d+)\s*-->\s*(\d+:\d+:\d+,\d+)/.exec(lines[1] ?? "");
    if (!t) continue;
    const a = toSec(t[1]!);
    if (a >= endSec) continue;
    const b = Math.min(toSec(t[2]!), endSec);
    kept.push([String(kept.length + 1), `${fmt(a)} --> ${fmt(b)}`, ...lines.slice(2)].join("\n"));
  }
  return kept.join("\n\n") + (kept.length ? "\n" : "");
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
