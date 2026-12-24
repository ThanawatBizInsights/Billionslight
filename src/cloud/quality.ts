/** Pure helpers for automated render quality checks (ffmpeg output parsing, A/V sync). */
import { sceneStartFrames, type Episode } from "../schemas/episode";

/**
 * Expected dialogue loudness envelope at `hz` for the whole timeline, built
 * from each line's own envelope placed at its start frame (first `fromFrame`
 * frames skipped for scene-range renders).
 */
export function expectedDialogueEnvelope(ep: Episode, hz: number, fromFrame = 0, toFrame = Infinity): Float32Array {
  const starts = sceneStartFrames(ep);
  const lastFrame = Math.min(toFrame, starts[starts.length - 1]! + ep.scenes[ep.scenes.length - 1]!.durationInFrames - 1);
  const n = Math.max(0, Math.ceil(((lastFrame - fromFrame + 1) / ep.fps) * hz));
  const out = new Float32Array(n);
  ep.scenes.forEach((s, i) => {
    for (const d of s.dialogue) {
      const env = d.audio?.envelope;
      if (!env || d.from === undefined) continue;
      const envHz = d.audio?.envelopeHz ?? 100;
      const startSec = (starts[i]! + d.from - fromFrame) / ep.fps;
      for (let k = 0; k < env.length; k++) {
        const t = startSec + k / envHz;
        const idx = Math.round(t * hz);
        if (idx >= 0 && idx < n) out[idx] = Math.max(out[idx]!, env[k]!);
      }
    }
  });
  return out;
}

/** RMS envelope of mono samples at `hz`. */
export function rmsEnvelope(samples: Float32Array, sampleRate: number, hz: number): Float32Array {
  const win = Math.round(sampleRate / hz);
  const n = Math.floor(samples.length / win);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < win; j++) s += samples[i * win + j]! ** 2;
    out[i] = Math.sqrt(s / win);
  }
  return out;
}

/** Lag (in envelope steps) maximising the normalised cross-correlation within ±maxLag; positive = audio late. */
export function bestLag(expected: Float32Array, actual: Float32Array, maxLag: number): { lag: number; correlation: number } {
  const mean = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  const me = mean(expected);
  const ma = mean(actual);
  let best = { lag: 0, correlation: -Infinity };
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let num = 0;
    let de = 0;
    let da = 0;
    for (let i = 0; i < expected.length; i++) {
      const j = i + lag;
      if (j < 0 || j >= actual.length) continue;
      const x = expected[i]! - me;
      const y = actual[j]! - ma;
      num += x * y;
      de += x * x;
      da += y * y;
    }
    const c = de && da ? num / Math.sqrt(de * da) : 0;
    if (c > best.correlation) best = { lag, correlation: c };
  }
  return best;
}

export interface Interval {
  start: number;
  end: number;
  duration: number;
}

/** Parse ffmpeg blackdetect / freezedetect lines from stderr. */
export function parseDetect(stderr: string, kind: "black" | "freeze"): Interval[] {
  const out: Interval[] = [];
  if (kind === "black") {
    for (const m of stderr.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)) out.push({ start: +m[1]!, end: +m[2]!, duration: +m[3]! });
  } else {
    let start: number | null = null;
    for (const line of stderr.split("\n")) {
      const st = /freeze_start:\s*([\d.]+)/.exec(line);
      const en = /freeze_end:\s*([\d.]+)/.exec(line);
      if (st) start = Number(st[1]);
      if (en && start !== null) {
        const end = Number(en[1]);
        out.push({ start, end, duration: end - start });
        start = null;
      }
    }
  }
  return out;
}

/** Intended dark moments (dip-to-navy transitions) in seconds, to excuse them from black-frame failures. */
export function intendedDips(ep: Episode, fromFrame = 0): Interval[] {
  const starts = sceneStartFrames(ep);
  const out: Interval[] = [];
  ep.scenes.forEach((s, i) => {
    if (i > 0 && s.transitionIn.type === "dip-to-navy") {
      const half = s.transitionIn.durationInFrames / 2;
      const a = (starts[i]! - half - fromFrame) / ep.fps;
      const b = (starts[i]! + half - fromFrame) / ep.fps;
      out.push({ start: a, end: b, duration: b - a });
    }
  });
  return out;
}

export const overlaps = (a: Interval, b: Interval, slack = 0.2) => a.start < b.end + slack && b.start < a.end + slack;
