/**
 * Cloud render job (GitHub Actions or any Linux box). Wraps scripts/render.mjs.
 *
 *   npx tsx scripts/cloud/render-job.ts --episode=<id> --quality=draft|preview|final
 *     [--aspect=9:16] [--resolution=auto|WxH] [--scope=full|<sceneId>|<first>+<last>] [--segments=N]
 *     [--end-before=<sceneId>]   DRAFT only: main video without that scene (e.g. the built-in closing)
 *     [--outro=none|brand]       append the owner's branded outro (src/config/brand-outro.ts) after the episode
 *     [--allow-placeholders] [--out-dir=out] [--frame-timeout-ms=120000]
 *
 * - Audio: final = approved voices only (`--audio=cache`, fails if any is missing);
 *   draft/preview = approved voices where present, otherwise placeholders that
 *   keep the approved timing (src/episodes/timing/<id>.timing.json).
 * - Concurrency from RENDER_CONCURRENCY (default 2). Exactly ONE retry at
 *   concurrency 1, and only after an out-of-memory failure.
 * - Measures wall time, peak system memory (Node + Chromium + ffmpeg), temp disk.
 * - Writes <out>/job.json for quality-check.ts and package-artifact.mjs. Never uploads.
 *
 * Parallel prototype (Phase 6 Stage C — NOT the production default):
 *   --segment=<i>/<N>       render ONLY frame range i of N (muted video) → <out>/seg-<ii>.mp4 + job.json
 *   --audio-leg             render ONLY the episode audio track → <out>/audio.wav + job.json.audioLeg
 *                           (duration, sha256, timed-episode sha256) — runs beside the video segments
 *   --audio-from=<wav>      (with --assemble) use that audio-leg track when its timed-episode sha256 and
 *                           duration match this machine's; otherwise render the audio here (fallback)
 *   --assemble=<dir> --segments=N   join seg-00…seg-<N-1>.mp4 from <dir> (each frame-count verified
 *                           against the same segmentRanges), render the audio once, then outro /
 *                           subtitles / thumbnail exactly as a single-machine render.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Episode } from "../../src/schemas/episode";
import { episodeCodeOrTest, videoBase, type RenderQuality } from "../../src/cloud/naming";
import { BRAND_OUTROS, outroArgs } from "../../src/config/brand-outro";
import { classifyFailure, episodeFrames, placeholderLines, privateVoiceLines, rangeBeforeScene, sceneFrameRange, segmentRanges, truncateSrt } from "../../src/cloud/plan";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => {
  const [k, ...v] = a.slice(2).split("=");
  return [k, v.length ? v.join("=") : "true"];
})) as Record<string, string>;

const fail = (msg: string, code = 1): never => {
  console.error(`✖ ${msg}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${msg.replace(/\n/g, " ")}`);
  // leave a minimal job.json so the quality-check / artifact steps report the refusal cleanly
  const dir = path.resolve(root, args["out-dir"] ?? "out");
  const jf = path.join(dir, "job.json");
  if (!fs.existsSync(jf) || JSON.parse(fs.readFileSync(jf, "utf8")).ok !== false) {
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(jf)) fs.writeFileSync(jf, JSON.stringify({ ok: false, error: msg, episode: args.episode, quality: args.quality ?? "draft", files: [], privateVoiceLines: [] }, null, 2));
  }
  process.exit(code);
};

const episodeId = args.episode ?? fail("--episode=<id> is required");
const quality = (args.quality ?? "draft") as RenderQuality;
if (!["draft", "preview", "final"].includes(quality)) fail(`unknown quality "${quality}"`);
const aspect = args.aspect ?? "9:16";
const endBefore = args["end-before"] && args["end-before"] !== "true" ? args["end-before"] : "";
if (endBefore && (args.scope ?? "full") !== "full") fail("--end-before cannot be combined with --scope=<scene>", 2);
if (endBefore && Number(args.segments ?? 1) > 1) fail("--end-before cannot be combined with --segments", 2);
const scope = endBefore ? "main" : args.scope ?? "full";
const outroMode = args.outro && args.outro !== "true" ? args.outro : "none";
if (!["none", "brand"].includes(outroMode)) fail(`unknown --outro "${outroMode}" (none | brand)`, 2);
// Previews and finals may stop before a scene only when the branded outro replaces the episode's
// own ending (the approved delivery form: main export + outro, e.g. EP001 without "closing").
if (endBefore && quality !== "draft" && outroMode !== "brand") fail(`--end-before on ${quality} renders needs --outro=brand (main export + branded outro); otherwise previews and finals render the approved episode in full.`, 2);
if (outroMode === "brand" && scope !== "full" && scope !== "main") fail("--outro=brand needs the whole episode (scope full) or a main export (--end-before)", 2);
const segments = Number(args.segments ?? 1);
const segmentArg = args.segment && args.segment !== "true" ? args.segment : "";
const assembleDir = args.assemble && args.assemble !== "true" ? path.resolve(root, args.assemble) : "";
let segmentIndex = -1, segmentCount = 0;
if (segmentArg) {
  const m = /^(\d+)\/(\d+)$/.exec(segmentArg);
  if (!m || Number(m[1]) >= Number(m[2]) || Number(m[2]) < 1 || Number(m[2]) > 16) fail("--segment must be <i>/<N> with 0 ≤ i < N ≤ 16", 2);
  [segmentIndex, segmentCount] = [Number(m![1]), Number(m![2])];
  if (scope !== "full") fail("--segment needs the whole episode (scope full)", 2);
}
if (assembleDir && (segments < 2 || scope !== "full")) fail("--assemble needs --segments=N (N ≥ 2) and scope full", 2);
const audioLeg = args["audio-leg"] === "true";
const audioFrom = args["audio-from"] && args["audio-from"] !== "true" ? path.resolve(root, args["audio-from"]) : "";
if (audioLeg && (segmentArg || assembleDir || scope !== "full" || endBefore)) fail("--audio-leg renders the whole episode audio only (no --segment / --assemble / --scope / --end-before)", 2);
if (audioFrom && !assembleDir) fail("--audio-from is used together with --assemble", 2);
const outDir = path.resolve(root, args["out-dir"] ?? "out");
const work = path.join(outDir, "work");
fs.mkdirSync(work, { recursive: true });
const logFile = path.join(outDir, "render.log");
fs.writeFileSync(logFile, "");
const log = (s: string) => {
  process.stdout.write(s);
  fs.appendFileSync(logFile, s);
};

const episodeFile = path.join(root, "src/episodes", `${episodeId}.episode.json`);
if (!fs.existsSync(episodeFile)) fail(`episode file not found: src/episodes/${episodeId}.episode.json`);
const source = Episode.parse(JSON.parse(fs.readFileSync(episodeFile, "utf8")));
if (source.aspectRatio !== aspect && !source.formats.includes(aspect as never)) {
  fail(`${aspect} was requested, but "${episodeId}" is laid out for ${source.aspectRatio}. Add a layout for it in the episode (formats) first.`, 2);
}
const code = episodeCodeOrTest(episodeId);
const base = videoBase(code, aspect, quality, scope);
const lockFile = path.join(root, "src/episodes/timing", `${episodeId}.timing.json`);

// ---------- system sampling (whole machine: Node, Chromium, ffmpeg)
const memUsedMb = () => {
  const m = fs.readFileSync("/proc/meminfo", "utf8");
  const get = (k: string) => Number(new RegExp(`${k}:\\s+(\\d+)`).exec(m)?.[1] ?? 0);
  return (get("MemTotal") - get("MemAvailable")) / 1024;
};
const freeDiskMb = () => {
  const s = fs.statfsSync(outDir);
  return (s.bavail * s.bsize) / 1048576;
};
const baselineMemMb = memUsedMb();
const baselineDiskMb = freeDiskMb();
let peakMemMb = baselineMemMb;
let minDiskMb = baselineDiskMb;
// whole-machine CPU utilisation from /proc/stat (busy share of all cores), sampled every second
const cpuTimes = () => {
  const f = (fs.readFileSync("/proc/stat", "utf8").split("\n")[0] ?? "").trim().split(/\s+/).slice(1).map(Number);
  return { idle: (f[3] ?? 0) + (f[4] ?? 0), total: f.reduce((a, b) => a + b, 0) };
};
let lastCpu = cpuTimes();
const cpu0 = lastCpu;
let peakCpu = 0;
const sampler = setInterval(() => {
  peakMemMb = Math.max(peakMemMb, memUsedMb());
  minDiskMb = Math.min(minDiskMb, freeDiskMb());
  const c = cpuTimes();
  const dt = c.total - lastCpu.total;
  if (dt > 0) peakCpu = Math.max(peakCpu, 1 - (c.idle - lastCpu.idle) / dt);
  lastCpu = c;
}, 1000);
const avgCpu = () => { const c = cpuTimes(); return c.total > cpu0.total ? 1 - (c.idle - cpu0.idle) / (c.total - cpu0.total) : 0; };

const tJob = Date.now();
const warnings: string[] = [];
const attempts: { step: string; concurrency: number; exitCode: number | null; signal: string | null; seconds: number; failure?: string }[] = [];

function run(cmd: string, argv: string[], env: Record<string, string> = {}): Promise<{ code: number | null; signal: string | null; tail: string }> {
  return new Promise((resolve) => {
    const p = spawn(cmd, argv, { cwd: root, env: { ...process.env, ...env } });
    let tail = "";
    const onData = (b: Buffer) => {
      const s = b.toString();
      log(s);
      tail = (tail + s).slice(-20000);
    };
    p.stdout.on("data", onData);
    p.stderr.on("data", onData);
    p.on("close", (code, signal) => resolve({ code, signal, tail }));
  });
}

const concurrency0 = Number(process.env.RENDER_CONCURRENCY ?? 2);

/** One render.mjs call with the OOM-only single retry at concurrency 1. */
async function renderWithRetry(step: string, extra: string[]): Promise<Record<string, unknown>> {
  let conc = concurrency0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const metricsOut = path.join(work, `${step.replace(/[^A-Za-z0-9-]+/g, "_")}-metrics.json`);
    const t0 = Date.now();
    log(`\n▶ [${step}] render.mjs (concurrency ${conc}, attempt ${attempt})\n`);
    const r = await run("node", ["scripts/render.mjs", "Episode", `--episode=${path.relative(root, episodeFile)}`, `--timed=${path.relative(root, timedFile)}`, `--quality=${quality}`, `--resolution=${args.resolution ?? "auto"}`, `--aspect=${aspect}`, `--metrics-out=${metricsOut}`, `--frame-timeout-ms=${args["frame-timeout-ms"] ?? 120000}`, ...extra], { RENDER_CONCURRENCY: String(conc) });
    const rec: (typeof attempts)[number] = { step, concurrency: conc, exitCode: r.code, signal: r.signal, seconds: +((Date.now() - t0) / 1000).toFixed(1) };
    attempts.push(rec);
    if (r.code === 0 && fs.existsSync(metricsOut)) return JSON.parse(fs.readFileSync(metricsOut, "utf8"));
    rec.failure = classifyFailure(r.code, r.signal, r.tail);
    if (rec.failure === "oom" && conc > 1 && attempt === 1) {
      warnings.push(`${step}: out-of-memory at concurrency ${conc}; retried once at concurrency 1`);
      conc = 1;
      continue;
    }
    clearInterval(sampler);
    writeJob({ ok: false, error: `${step} failed (${rec.failure === "oom" ? "out of memory" : `exit ${r.code ?? r.signal}`})` });
    fail(`${step} failed (${rec.failure}); see ${path.relative(root, logFile)}`);
  }
  throw new Error("unreachable");
}

let timedFile = path.join(work, "timed.json");
let timed: Episode | null = null;
let files: { path: string; ext: string; suffix?: string; kind: string; mimeType: string }[] = [];
let renderMetrics: Record<string, unknown>[] = [];
let audioMode = "";
let range: [number, number] | null = null;
let outro: Record<string, unknown> | undefined;
let audioSource: Record<string, unknown> | undefined;

function writeJob(extra: Record<string, unknown> = {}) {
  const job = {
    ok: true,
    episode: episodeId,
    code,
    quality,
    aspect,
    scope,
    endBefore: endBefore || undefined,
    range,
    resolution: args.resolution ?? "auto",
    segments,
    base,
    audioMode,
    timedEpisode: path.relative(outDir, timedFile),
    outro,
    privateVoiceLines: timed ? privateVoiceLines(timed, range) : [],
    placeholderLines: timed ? placeholderLines(timed, range) : [],
    files: files.map((f) => ({ ...f, path: path.relative(outDir, f.path) })),
    renders: renderMetrics,
    attempts,
    warnings,
    timing: { jobWallSec: +((Date.now() - tJob) / 1000).toFixed(1) },
    resources: {
      peakSystemMemoryMb: Math.round(peakMemMb),
      peakAboveBaselineMb: Math.round(peakMemMb - baselineMemMb),
      peakTempDiskMb: Math.round(baselineDiskMb - minDiskMb),
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model,
      totalMemoryGb: +(os.totalmem() / 1e9).toFixed(1),
      concurrencyRequested: concurrency0,
      avgCpuPercent: Math.round(avgCpu() * 100),
      peakCpuPercent: Math.round(peakCpu * 100),
    },
    segment: segmentArg ? { index: segmentIndex, count: segmentCount, range } : undefined,
    assembledFrom: assembleDir ? path.relative(outDir, assembleDir) : undefined,
    audioTrack: audioSource,
    github: process.env.GITHUB_RUN_ID ? { runId: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT, sha: process.env.GITHUB_SHA, ref: process.env.GITHUB_REF_NAME, runner: process.env.RUNNER_NAME } : undefined,
    ...extra,
  };
  fs.writeFileSync(path.join(outDir, "job.json"), JSON.stringify(job, null, 2));
  return job;
}

// ---------- 1. audio (never paid here; the paid step is separate and owner-approved)
const strict = quality === "final" && args["allow-placeholders"] !== "true";
audioMode = strict ? "cache" : "mock";
log(`▶ ${episodeId} → ${base}  (${quality}, ${aspect}, scope=${scope}, audio=${audioMode}${!strict && fs.existsSync(lockFile) ? " + timing lock" : ""})\n`);
const prep = await run("npx", ["tsx", "scripts/audio/prepare-episode-audio.ts", path.relative(root, episodeFile), `--audio=${audioMode}`, `--out=${path.relative(root, timedFile)}`, ...(!strict && fs.existsSync(lockFile) ? [`--timing-lock=${path.relative(root, lockFile)}`] : [])]);
if (prep.code !== 0) {
  writeJob({ ok: false, error: "audio preparation / validation failed" });
  fail(strict ? "final renders need every approved voice in the cache (the approved voice cache must be on this machine). Nothing was rendered." : "audio preparation / episode validation failed. Nothing was rendered.");
}
timed = Episode.parse(JSON.parse(fs.readFileSync(timedFile, "utf8")));

// ---------- 2. video
const total = episodeFrames(timed);
range = endBefore ? rangeBeforeScene(timed, endBefore) : scope === "full" ? null : sceneFrameRange(timed, scope);
if (endBefore) {
  const kept = timed.scenes.filter((_, i) => i < timed!.scenes.findIndex((x) => x.id === endBefore)).map((x) => x.id);
  log(`▶ draft main export: frames 0–${range![1]} (${((range![1] + 1) / timed.fps).toFixed(2)} s) = ${kept.join(" → ")}; excluded from "${endBefore}" on\n`);
}
const video = path.join(outDir, `${base}.mp4`);
const frameCount = (f: string) => Number(spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout.trim() || -1);
if (segmentIndex >= 0) {
  // one leg of a parallel render: video only, no audio / outro / subtitles / thumbnail
  const r = segmentRanges(total, segmentCount)[segmentIndex]!;
  range = r;
  const f = path.join(outDir, `seg-${String(segmentIndex).padStart(2, "0")}.mp4`);
  renderMetrics.push(await renderWithRetry(`segment-${segmentIndex + 1}/${segmentCount}`, [`--frames=${r[0]}-${r[1]}`, "--muted", `--out=${path.relative(root, f)}`]));
  const n = frameCount(f);
  if (n !== r[1] - r[0] + 1) fail(`segment ${segmentIndex} has ${n} frames, expected ${r[1] - r[0] + 1}`);
  files.push({ path: f, ext: ".mp4", kind: "segment", mimeType: "video/mp4" });
  clearInterval(sampler);
  const j = writeJob({ segmentFrames: n, totalFrames: total });
  log(`\n✔ segment ${segmentIndex + 1}/${segmentCount}: frames ${r[0]}–${r[1]} (${n}) in ${j.timing.jobWallSec}s, avg CPU ${j.resources.avgCpuPercent}%\n`);
  process.exit(0);
}
const sha256File = (f: string) => createHash("sha256").update(fs.readFileSync(f)).digest("hex");
// The timed episode (dialogue start frames, scene lengths, audio files) decides every audio sample.
// Both the audio leg and the assembler compute it from the same source commit + timing lock; equal
// hashes prove the parallel audio is the track this machine would have rendered itself.
const timedSha256 = createHash("sha256").update(JSON.stringify(timed)).digest("hex");
const durationSec = (f: string) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout.trim() || -1);
const expectedAudioSec = total / timed.fps;
if (audioLeg) {
  // audio leg of a parallel render: the whole-episode mix (voices, music, SFX, ducking) ONCE
  const f = path.join(outDir, "audio.wav");
  renderMetrics.push(await renderWithRetry("audio", ["--audio-only", `--out=${path.relative(root, f)}`]));
  const d = durationSec(f);
  if (Math.abs(d - expectedAudioSec) > 0.5 / timed.fps) fail(`audio leg is ${d.toFixed(3)} s, expected ${expectedAudioSec.toFixed(3)} s`);
  files.push({ path: f, ext: ".wav", kind: "audio", mimeType: "audio/wav" });
  clearInterval(sampler);
  const j = writeJob({ audioLeg: { file: "audio.wav", durationSec: d, expectedSec: +expectedAudioSec.toFixed(4), sha256: sha256File(f), timedSha256, frames: total, fps: timed.fps } });
  log(`\n✔ audio leg: ${d.toFixed(3)} s (expected ${expectedAudioSec.toFixed(3)} s) in ${j.timing.jobWallSec}s\n`);
  process.exit(0);
}
if (segments > 1 && !range) {
  const parts = segmentRanges(total, segments);
  const segFiles: string[] = [];
  for (const [i, [a, b]] of parts.entries()) {
    if (assembleDir) {
      // parallel prototype: segments rendered on other runners — verify each one's frame count
      const f = path.join(assembleDir, `seg-${String(i).padStart(2, "0")}.mp4`);
      if (!fs.existsSync(f)) fail(`segment ${i} is missing (${path.relative(root, f)})`);
      const n = frameCount(f);
      if (n !== b - a + 1) fail(`segment ${i} has ${n} frames, expected ${b - a + 1} (frames ${a}–${b})`);
      segFiles.push(f);
      continue;
    }
    const f = path.join(work, `seg-${String(i).padStart(2, "0")}.mp4`);
    renderMetrics.push(await renderWithRetry(`segment-${i + 1}/${parts.length}`, [`--frames=${a}-${b}`, "--muted", `--out=${path.relative(root, f)}`]));
    segFiles.push(f);
  }
  // one audio track for the whole episode (never cut → no sync drift at segment joins)
  let audio = path.join(work, "audio.wav");
  let leg: { durationSec?: number; sha256?: string; timedSha256?: string } | null = null;
  if (audioFrom) {
    const meta = path.join(path.dirname(audioFrom), "audio-leg.json");
    leg = fs.existsSync(audioFrom) && fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : null;
    const why = !leg ? "audio leg missing"
      : leg.timedSha256 !== timedSha256 ? "audio leg was timed from a different episode state"
      : leg.sha256 !== sha256File(audioFrom) ? "audio leg checksum mismatch"
      : Math.abs(durationSec(audioFrom) - expectedAudioSec) > 0.5 / timed.fps ? "audio leg duration mismatch"
      : "";
    if (why) {
      warnings.push(`${why}; rendered the audio on the assembler instead (fallback)`);
      log(`⚠ ${why} → rendering the audio here (fallback)\n`);
      leg = null;
    } else {
      audio = audioFrom;
      log(`▶ audio from the parallel audio leg (timed-episode + checksum + duration verified)\n`);
    }
  }
  if (!leg) renderMetrics.push(await renderWithRetry("audio", ["--audio-only", `--out=${path.relative(root, audio)}`]));
  audioSource = { source: leg ? "parallel-audio-leg" : "assembler", sha256: sha256File(audio), durationSec: durationSec(audio), expectedSec: +expectedAudioSec.toFixed(4), timedSha256 };
  const list = path.join(work, "segments.txt");
  fs.writeFileSync(list, segFiles.map((f) => `file '${f}'`).join("\n"));
  const joined = path.join(work, "video-only.mp4");
  const t0 = Date.now();
  for (const cmd of [
    ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined],
    // PCM → AAC here so the MP4 edit list compensates the encoder delay (no sync offset)
    ["-y", "-v", "error", "-i", joined, "-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", video],
  ]) {
    const r = spawnSync("ffmpeg", cmd, { stdio: "inherit" });
    if (r.status !== 0) fail("joining segments failed");
  }
  attempts.push({ step: "join", concurrency: 0, exitCode: 0, signal: null, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
  const joinedFrames = frameCount(video);
  if (joinedFrames !== total) fail(`joined video has ${joinedFrames} frames, expected ${total} (gap or duplicate at a segment boundary)`);
  log(`▶ joined ${parts.length} segments: ${joinedFrames} frames = timeline (no gaps, no duplicates)\n`);
} else {
  renderMetrics.push(await renderWithRetry("render", [...(range ? [`--frames=${range[0]}-${range[1]}`] : []), `--out=${path.relative(root, video)}`]));
}

// ---------- 2b. branded outro (owner's video + Sunny line + the episode's music bed; one encode)
if (outroMode === "brand") {
  const o = BRAND_OUTROS[aspect as "9:16" | "16:9"];
  if (!o) fail(`no branded outro is defined for ${aspect}`, 2);
  const missing = [o.video, o.voice].filter((f) => !fs.existsSync(path.join(root, f)));
  if (missing.length) {
    writeJob({ ok: false, error: "branded outro files missing" });
    fail(`branded outro files are missing on this machine (${missing.join(", ")}). On GitHub they come from the encrypted asset vault (ARTIFACT_PASSPHRASE).`);
  }
  const mainOnly = path.join(work, "main-only.mp4");
  fs.renameSync(video, mainOnly);
  const t0 = Date.now();
  const r = await run("node", ["scripts/edit/append-outro.mjs", `--main=${path.relative(root, mainOnly)}`, ...outroArgs(o), `--out=${path.relative(root, video)}`]);
  attempts.push({ step: "outro", concurrency: 0, exitCode: r.code, signal: r.signal, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
  if (r.code !== 0) {
    writeJob({ ok: false, error: "appending the branded outro failed" });
    fail("appending the branded outro failed; see render.log");
  }
  const asm = path.join(outDir, `${base}.assembly.json`);
  const a = JSON.parse(fs.readFileSync(asm, "utf8"));
  fs.renameSync(asm, path.join(work, "outro-assembly.json"));
  outro = { video: path.basename(o.video), mainFrames: a.mainFrames, frames: a.outroFrames, joinAtSec: a.joinAtSec, bedOffsetSec: a.bedOffsetSec, voice: a.voice };
}
files.push({ path: video, ext: ".mp4", kind: "video", mimeType: "video/mp4" });
const ph = placeholderLines(timed, range);
if (ph.length) warnings.push(`placeholder voices (approved timing kept) for ${ph.length} line(s): ${ph.join(", ")}`);

// subtitles: full episodes, or a main export that starts at frame 0 (cues after the cut dropped);
// a scene excerpt would need shifted times
const srt = video.replace(/\.mp4$/, ".th.srt");
if (range && range[0] === 0 && endBefore) {
  const src = fs.existsSync(srt) ? srt : path.join(work, `${timed.id}.th.srt`);
  if (fs.existsSync(src)) {
    fs.writeFileSync(srt, truncateSrt(fs.readFileSync(src, "utf8"), (range[1] + 1) / timed.fps));
    files.push({ path: srt, ext: ".th.srt", kind: "subtitles", mimeType: "application/x-subrip" });
  }
} else if (range) fs.rmSync(srt, { force: true });
else if (fs.existsSync(srt)) files.push({ path: srt, ext: ".th.srt", kind: "subtitles", mimeType: "application/x-subrip" });
else if (fs.existsSync(path.join(work, `${timed.id}.th.srt`))) {
  fs.copyFileSync(path.join(work, `${timed.id}.th.srt`), srt);
  files.push({ path: srt, ext: ".th.srt", kind: "subtitles", mimeType: "application/x-subrip" });
}

// ---------- 3. thumbnail (separate file). Owner-supplied artwork wins:
// public/assets/thumbnails/<episodeId>_<9x16|16x9>.(jpg|png|webp), private, from the asset vault.
// Otherwise a frame at 40 % of the video. (No −14 LUFS copy: owner, 2026-12-01 — the standard mix is delivered.)
const thumb = path.join(outDir, `${base}.jpg`);
const aspectTag = aspect.replace(":", "x");
const ownerThumb = ["jpg", "png", "webp"].map((x) => path.join(root, "public/assets/thumbnails", `${episodeId}_${aspectTag}.${x}`)).find((f) => fs.existsSync(f));
let thumbOk = false;
if (ownerThumb) {
  thumbOk = spawnSync("ffmpeg", ["-y", "-v", "error", "-i", ownerThumb, "-frames:v", "1", "-q:v", "2", thumb]).status === 0;
  if (!thumbOk) warnings.push("owner thumbnail could not be converted; using a video frame");
}
if (!thumbOk) {
  const dur = Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8" }).stdout.trim() || 0);
  thumbOk = spawnSync("ffmpeg", ["-y", "-v", "error", "-ss", (dur * 0.4).toFixed(2), "-i", video, "-frames:v", "1", "-q:v", "3", thumb]).status === 0;
  if (thumbOk && quality === "final") warnings.push(`no owner thumbnail for ${episodeId} (${aspect}); delivered a video frame instead`);
}
if (thumbOk) files.push({ path: thumb, ext: ".jpg", kind: ownerThumb ? "thumbnail-owner" : "thumbnail", mimeType: "image/jpeg" });

clearInterval(sampler);
const job = writeJob();
log(`\n✔ render job done in ${job.timing.jobWallSec}s — peak system memory ${job.resources.peakSystemMemoryMb} MB, temp disk ${job.resources.peakTempDiskMb} MB\n`);
for (const f of files) log(`  ${path.relative(outDir, f.path)}  ${(fs.statSync(f.path).size / 1048576).toFixed(1)} MB\n`);
