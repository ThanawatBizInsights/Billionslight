#!/usr/bin/env node
/**
 * Compare two renders of the same timeline (Phase 6 Stage C): frame counts, PSNR / SSIM over the whole
 * video, SSIM at given boundary frames vs their neighbours, audio duration and audio sync offset
 * (cross-correlation of decoded mono 8 kHz audio, ±250 ms). Prints JSON.
 *   node scripts/cloud/compare-videos.mjs <a.mp4> <b.mp4> [--boundaries=601,1203] [--out=cmp.json]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split(/=(.*)/s).slice(0, 2)));
const [a, b] = pos;
const ff = (args) => spawnSync("ffmpeg", args, { encoding: "utf8", maxBuffer: 1 << 28 });
const probe = (f) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f], { encoding: "utf8" });
  const d = spawnSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=duration", "-of", "csv=p=0", f], { encoding: "utf8" });
  return { frames: Number(r.stdout.trim()), audioSec: Number(d.stdout.trim()) || null };
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cmp-"));
const ssimLog = path.join(tmp, "ssim.log");
const r = ff(["-i", a, "-i", b, "-lavfi", `[0:v][1:v]ssim=stats_file=${ssimLog};[0:v][1:v]psnr`, "-f", "null", "-"]);
const psnr = /PSNR .*average:([\d.inf]+) min:([\d.inf]+)/.exec(r.stderr);
const ssim = /SSIM .*All:([\d.]+)/.exec(r.stderr);
const perFrame = fs.existsSync(ssimLog) ? fs.readFileSync(ssimLog, "utf8").trim().split("\n").map((l) => Number(/All:([\d.]+)/.exec(l)?.[1])) : [];
const boundaries = (opt.boundaries ? opt.boundaries.split(",").map(Number) : []).map((f) => {
  const win = perFrame.slice(Math.max(0, f - 5), f + 7).filter(Number.isFinite);
  const mean = win.reduce((s, x) => s + x, 0) / (win.length || 1);
  return { lastFrameOfSegment: f, ssimAtJoin: [perFrame[f], perFrame[f + 1]], neighbourhoodMean: +mean.toFixed(5), worseThanNeighbours: Math.min(perFrame[f] ?? 1, perFrame[f + 1] ?? 1) < mean - 0.01 };
});
// audio sync offset
const pcm = (f) => {
  const o = spawnSync("ffmpeg", ["-v", "error", "-i", f, "-t", "30", "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 1 << 26 });
  const buf = o.stdout;
  return Array.from({ length: buf.length >> 1 }, (_, i) => buf.readInt16LE(i * 2));
};
let offsetMs = null, corr = null;
try {
  const x = pcm(a), y = pcm(b), n = Math.min(x.length, y.length), maxLag = 2000;
  let best = -Infinity, bestLag = 0;
  const norm = Math.sqrt(x.slice(0, n).reduce((s, v) => s + v * v, 0) * y.slice(0, n).reduce((s, v) => s + v * v, 0)) || 1;
  for (let lag = -maxLag; lag <= maxLag; lag += 8) {
    let s = 0;
    for (let i = Math.max(0, -lag); i < n - Math.max(0, lag); i += 4) s += x[i] * y[i + lag];
    if (s > best) { best = s; bestLag = lag; }
  }
  offsetMs = +(bestLag / 8).toFixed(1);
  corr = +((best * 4) / norm).toFixed(4);
} catch { /* no audio */ }
const pa = probe(a), pb = probe(b);
const result = { a: path.basename(a), b: path.basename(b), frames: [pa.frames, pb.frames], framesEqual: pa.frames === pb.frames, psnrAvg: psnr ? Number(psnr[1]) : null, psnrMin: psnr ? Number(psnr[2]) : null, ssimAll: ssim ? Number(ssim[1]) : null, ssimMin: perFrame.length ? +Math.min(...perFrame).toFixed(5) : null, boundaries, audio: { durationSec: [pa.audioSec, pb.audioSec], syncOffsetMs: offsetMs, correlation: corr } };
fs.rmSync(tmp, { recursive: true, force: true });
const text = JSON.stringify(result, null, 2);
if (opt.out) fs.writeFileSync(opt.out, text);
console.log(text);
