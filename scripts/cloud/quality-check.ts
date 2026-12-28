/**
 * Automated quality checks for a cloud render (reads <out>/job.json):
 *   npx tsx scripts/cloud/quality-check.ts out
 * Writes <out>/report.json (machine-readable) and <out>/summary.md (public-safe).
 * Exit 1 when any check fails.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Episode, sceneStartFrames } from "../../src/schemas/episode";
import { NAME_PATTERN } from "../../src/cloud/naming";
import { bestLag, expectedDialogueEnvelope, intendedDips, overlaps, parseDetect, rmsEnvelope, type Interval } from "../../src/cloud/quality";
import { sceneFrameRange } from "../../src/cloud/plan";
import { outputSize } from "../../src/config/formats";
// @ts-expect-error — plain .mjs helper
import { verifyVideo } from "../lib/verify.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.resolve(root, process.argv[2] ?? "out");
const job = JSON.parse(fs.readFileSync(path.join(outDir, "job.json"), "utf8"));
if (job.ok === false || !job.files?.length) {
  const md = `## ❌ ${job.code?.code ?? job.episode} · ${String(job.quality).toUpperCase()} — render failed\n\n${String(job.error ?? "no video was produced").replace(/\.$/, "")}. See render.log.\n`;
  fs.writeFileSync(path.join(outDir, "summary.md"), md);
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify({ schema: "billionslight.render-report/1", ok: false, error: job.error, episode: job.episode, attempts: job.attempts, resources: job.resources }, null, 2));
  console.log(md);
  process.exit(1);
}
const ep = Episode.parse(JSON.parse(fs.readFileSync(path.join(outDir, job.timedEpisode), "utf8")));
const videoRel = job.files.find((f: { kind: string }) => f.kind === "video")?.path;
const video = path.join(outDir, videoRel);
const logText = fs.existsSync(path.join(outDir, "render.log")) ? fs.readFileSync(path.join(outDir, "render.log"), "utf8") : "";

type Check = { id: string; ok: boolean; level: "fail" | "warn"; detail: string };
const checks: Check[] = [];
const add = (id: string, ok: boolean, detail: string, level: "fail" | "warn" = "fail") => checks.push({ id, ok, level, detail });

const videoRenders = (job.renders ?? []).filter((r: { kind?: string }) => r.kind !== "audio");
const metrics = videoRenders[0] ?? job.renders?.[0] ?? {};
const sumOf = (k: string) => videoRenders.reduce((s: number, r: Record<string, number>) => s + (r[k] ?? 0), 0);
const range: [number, number] | null = job.range ?? (job.scope === "full" ? null : sceneFrameRange(ep, job.scope));
const fromFrame = range ? range[0] : 0;
const mainFrames = range ? range[1] - range[0] + 1 : sceneStartFrames(ep).at(-1)! + ep.scenes.at(-1)!.durationInFrames;
// with the branded outro appended, the file = main episode + outro (A/V sync is checked on the main part)
const outroFrames: number = job.outro?.frames ?? 0;
const expectedFrames = mainFrames + outroFrames;
// expected size: from this machine's video render, else (parallel assembly: no video rendered here) the
// preset rule shared with EpisodeComposition — never from the file being checked
const expectedSize = metrics.resolution ? String(metrics.resolution) : (({ width, height }) => `${width}x${height}`)(outputSize(job.aspect, job.quality, job.resolution));
const [w, h] = expectedSize.split("x").map(Number);

// 1-3. resolution, frame rate, duration, codecs
const v = verifyVideo(video, { width: w, height: h, fps: ep.fps, frames: expectedFrames });
add("file-and-codecs", v.ok, v.ok ? `H.264 ${v.video?.pixFmt}, AAC ${v.audio?.sampleRate} Hz ×${v.audio?.channels}` : v.errors.join("; "));
add("resolution", v.video?.width === w && v.video?.height === h, `${v.video?.width}×${v.video?.height} (expected ${w}×${h})`);
add("frame-rate", Math.abs((v.video?.fps ?? 0) - ep.fps) < 0.01, `${v.video?.fps} fps (expected ${ep.fps})`);
add("duration", v.frames === expectedFrames, `${v.frames} frames = ${(v.frames / ep.fps).toFixed(3)} s (expected ${expectedFrames} = ${(expectedFrames / ep.fps).toFixed(3)} s)`);

// 4. audio track valid: duration matches video, starts at 0, not silent where dialogue exists
const streams = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,start_time,duration", "-of", "json", video], { encoding: "utf8" }).stdout || "{}").streams ?? [];
const vs = streams.find((s: { codec_type: string }) => s.codec_type === "video");
const as = streams.find((s: { codec_type: string }) => s.codec_type === "audio");
const audioDur = Number(as?.duration ?? 0);
const videoDur = Number(vs?.duration ?? 0);
add("audio-track", !!as && Math.abs(audioDur - videoDur) <= 1.5 / ep.fps + 0.03 && Math.abs(Number(as?.start_time ?? 0) - Number(vs?.start_time ?? 0)) < 0.02, as ? `audio ${audioDur.toFixed(3)} s vs video ${videoDur.toFixed(3)} s, start offset ${(Number(as.start_time) - Number(vs.start_time)).toFixed(3)} s` : "no audio stream");

const SR = 8000;
const pcm = spawnSync("ffmpeg", ["-v", "error", "-i", video, "-vn", "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 30 }).stdout as Buffer;
const samples = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 4));
const nan = samples.some((x) => !Number.isFinite(x));
let rms = 0;
for (const x of samples) rms += x * x;
const rmsDb = 10 * Math.log10(rms / (samples.length || 1) + 1e-12);
const hasDialogue = ep.scenes.some((s, i) => s.dialogue.some((d) => d.from !== undefined && (!range || (sceneStartFrames(ep)[i]! + d.from <= range[1] && sceneStartFrames(ep)[i]! + d.from >= range[0] - 300))));
add("audio-signal", !nan && (!hasDialogue || rmsDb > -50), `mean level ${rmsDb.toFixed(1)} dBFS${nan ? ", NaN samples!" : ""}`);

// 5. A/V sync: expected dialogue envelope (from the timeline) vs the mix
const HZ = 100;
if (hasDialogue) {
  const exp = expectedDialogueEnvelope(ep, HZ, fromFrame, range ? range[1] : Infinity);
  const act = rmsEnvelope(outroFrames ? samples.subarray(0, Math.round((mainFrames / ep.fps) * SR)) : samples, SR, HZ);
  const { lag, correlation } = bestLag(exp, act, 25);
  const ms = lag * (1000 / HZ);
  add("av-sync", Math.abs(ms) <= 1000 / ep.fps + 1 && correlation > 0.3, `dialogue offset ${ms >= 0 ? "+" : ""}${ms} ms (±1 frame = ${(1000 / ep.fps).toFixed(0)} ms allowed), correlation ${correlation.toFixed(2)}`);
} else add("av-sync", true, "no dialogue in range (nothing to align)");

// 6. black / frozen / corrupted frames
const det = spawnSync("ffmpeg", ["-hide_banner", "-v", "info", "-i", video, "-vf", "blackdetect=d=0.5:pix_th=0.05,freezedetect=n=0.001:d=4", "-an", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
const black = parseDetect(det.stderr, "black");
const dips = intendedDips(ep, fromFrame);
const unexpectedBlack = black.filter((b: Interval) => !dips.some((d) => overlaps(b, d, 0.4)));
add("black-frames", unexpectedBlack.length === 0, unexpectedBlack.length ? `unexpected black: ${unexpectedBlack.map((b) => `${b.start.toFixed(2)}–${b.end.toFixed(2)} s`).join(", ")}` : `none outside the ${dips.length} intended dip-to-navy transition(s)`);
const frozen = parseDetect(det.stderr, "freeze");
add("frozen-frames", frozen.length === 0, frozen.length ? `still ≥4 s: ${frozen.map((f) => `${f.start.toFixed(1)}–${f.end.toFixed(1)} s`).join(", ")} (check: intended hold?)` : "no frozen stretches ≥4 s", "warn");
const decodeErr = spawnSync("ffmpeg", ["-v", "error", "-i", video, "-f", "null", "-"], { encoding: "utf8" }).stderr.trim();
add("decodable", decodeErr === "", decodeErr ? decodeErr.split("\n").slice(0, 3).join(" | ") : "every frame decodes without errors");

// 7. assets and fonts
const assetErrors = logText.split("\n").filter((l) => /(?<![\w-])404(?![\w-])|Failed to load|Could not load|net::ERR_[A-Z_]+|staticFile\(\).*not exist|Error loading image/i.test(l));
add("assets", assetErrors.length === 0, assetErrors.length ? assetErrors.slice(0, 3).join(" | ") : "no missing or failed asset loads in the render log");
const fontFiles = fs.readdirSync(path.join(root, "public/assets/fonts")).filter((f) => f.startsWith("noto-sans-thai") && f.endsWith(".woff2"));
const fontErr = /font.*(fail|error|timeout)|Loading Thai fonts.*timed out/i.test(logText);
add("thai-font", fontFiles.length > 0 && !fontErr, `${fontFiles.length} Noto Sans Thai files bundled${fontErr ? "; font error in log" : ""}`);
const needsLogo = ep.scenes.some((s) => (s.overlays ?? []).some((o: { kind?: string }) => o.kind === "logo")) && (!range || ep.scenes.some((s, i) => (s.overlays ?? []).some((o: { kind?: string }) => o.kind === "logo") && sceneStartFrames(ep)[i]! <= range[1] && sceneStartFrames(ep)[i]! + s.durationInFrames > range[0]));
if (needsLogo) {
  const logos = ["horizontal", "stacked"].map((k) => path.join(root, "public/assets/branding", `billionslight-logo-${k}.png`));
  add("official-logo", logos.every((f) => fs.existsSync(f)), logos.every((f) => fs.existsSync(f)) ? "official logo files present" : "official logo files missing on this machine (public/assets/branding/)");
}

// 7b. draft main export: ends exactly before the excluded scene, every earlier scene present in order
if (job.endBefore) {
  const starts = sceneStartFrames(ep);
  const cut = ep.scenes.findIndex((x) => x.id === job.endBefore);
  const included = ep.scenes.slice(0, cut).map((x, i) => `${x.id} @${(starts[i]! / ep.fps).toFixed(2)}s`);
  const ok = cut > 0 && range !== null && range[0] === 0 && range[1] === starts[cut]! - 1 && starts.slice(0, cut).every((st, i) => i === 0 || st > starts[i - 1]!) && v.frames - outroFrames === starts[cut]!;
  add("main-export", ok, `${included.length} scene(s) in order: ${included.join(" → ")}; ends at frame ${range?.[1]} (${(((range?.[1] ?? 0) + 1) / ep.fps).toFixed(3)} s), immediately before "${job.endBefore}" (starts at frame ${starts[cut]})`);
}

// 7c. branded outro: joined exactly at the end of the main episode, Sunny's line inside the outro
if (job.outro) {
  const o = job.outro;
  const ok = o.mainFrames === mainFrames && v.frames === mainFrames + o.frames && o.voice.speechOnSec > 0 && o.voice.speechOffSec < o.frames / ep.fps;
  add("outro", ok, `${o.video}: ${o.frames} frames appended at ${(mainFrames / ep.fps).toFixed(3)} s; Sunny line ${o.voice.speechOnSec.toFixed(2)}–${o.voice.speechOffSec.toFixed(2)} s into the outro; music bed continues from ${o.bedOffsetSec.toFixed(2)} s`);
}

// 8. naming
const name = path.basename(video);
add("filename", NAME_PATTERN.test(name) && name.startsWith(job.base) && (job.code.code === "TEST" || name.includes(`_${job.code.code}_`)), `${name} (episode ${job.episode} → ${job.code.code})`);

// 9. voices
if (job.placeholderLines.length) add("voices", job.quality !== "final", `${job.placeholderLines.length} placeholder voice line(s) (approved timing kept): ${job.placeholderLines.join(", ")}`, job.quality === "final" ? "fail" : "warn");
else add("voices", true, "all lines use approved voices");

const failed = checks.filter((c) => !c.ok && c.level === "fail");
const warned = checks.filter((c) => !c.ok && c.level === "warn");
const sizes = job.files.map((f: { path: string; kind: string }) => ({ name: path.basename(f.path), kind: f.kind, bytes: fs.statSync(path.join(outDir, f.path)).size }));
const report = {
  schema: "billionslight.render-report/1",
  generatedAt: new Date().toISOString(),
  ok: failed.length === 0,
  episode: { id: job.episode, ...job.code },
  render: { quality: job.quality, aspect: job.aspect, scope: job.scope, resolution: expectedSize, fps: ep.fps, frames: v.frames, durationSec: +(v.frames / ep.fps).toFixed(3), segments: job.segments, audioMode: job.audioMode },
  sensitivity: { containsPrivateVoice: job.privateVoiceLines.length > 0, privateVoiceLines: job.privateVoiceLines, placeholderLines: job.placeholderLines },
  timing: {
    jobWallSec: job.timing.jobWallSec,
    renderSec: job.renders.reduce((s: number, r: { renderSec?: number }) => s + (r.renderSec ?? 0), 0),
    bundleSec: job.renders.reduce((s: number, r: { bundleSec?: number }) => s + (r.bundleSec ?? 0), 0),
    framesRenderedSec: videoRenders.length ? +sumOf("framesRenderedSec").toFixed(1) : null,
    encodingDoneSec: videoRenders.length ? +sumOf("encodingDoneSec").toFixed(1) : null,
    averageRenderFps: videoRenders.length ? +(sumOf("frames") / sumOf("renderSec")).toFixed(2) : null,
    steps: job.attempts,
  },
  resources: job.resources,
  outputs: sizes,
  checks,
  warnings: [...job.warnings, ...warned.map((c) => `${c.id}: ${c.detail}`)],
  github: job.github,
};
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));

const mb = (b: number) => (b / 1048576).toFixed(1);
const md = [
  `## ${report.ok ? "✅" : "❌"} ${job.code.code} · ${job.quality.toUpperCase()} · ${job.aspect}${job.endBefore ? ` · main video (ends before \`${job.endBefore}\`)` : job.scope !== "full" ? ` · scene \`${job.scope}\`` : ""}`,
  "",
  `**${job.base}** — ${report.render.resolution} @ ${ep.fps} fps, ${report.render.durationSec} s (${v.frames} frames)`,
  "",
  "| Check | Result | Detail |",
  "|---|---|---|",
  ...checks.map((c) => `| ${c.id} | ${c.ok ? "✅" : c.level === "warn" ? "⚠️" : "❌"} | ${c.detail.replace(/\|/g, "/")} |`),
  "",
  "| Metric | Value |",
  "|---|---|",
  `| Job wall time | ${report.timing.jobWallSec} s |`,
  `| Render time (incl. encoding) | ${report.timing.renderSec.toFixed(1)} s |`,
  `| Frames rendered in / final encoding | ${report.timing.framesRenderedSec ?? "–"} s / ${report.timing.encodingDoneSec ?? "–"} s |`,
  `| Average render speed | ${report.timing.averageRenderFps ?? "–"} fps |`,
  `| Peak system memory | ${job.resources.peakSystemMemoryMb} MB (${job.resources.peakAboveBaselineMb} MB above idle) |`,
  `| Peak temp disk | ${job.resources.peakTempDiskMb} MB |`,
  `| CPU | ${job.resources.cpus} × ${job.resources.cpuModel} · ${job.resources.totalMemoryGb} GB RAM |`,
  `| Concurrency | ${job.attempts.filter((a: { step: string }) => !["join", "loudness-copy", "outro"].includes(a.step)).map((a: { concurrency: number }) => a.concurrency).join(" → ")} |`,
  ...sizes.map((s: { name: string; bytes: number }) => `| ${s.name} | ${mb(s.bytes)} MB |`),
  "",
  ...(report.warnings.length ? ["**Warnings**", "", ...report.warnings.map((w: string) => `- ${w}`), ""] : []),
  report.sensitivity.containsPrivateVoice ? "🔒 Contains the private (cloned) narrator voice: delivered only as an encrypted artifact (never plain)." : "Contains no private voice audio.",
  "",
].join("\n");
fs.writeFileSync(path.join(outDir, "summary.md"), md);
console.log(md);
process.exit(report.ok ? 0 : 1);
