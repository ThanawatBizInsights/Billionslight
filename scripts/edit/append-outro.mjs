#!/usr/bin/env node
/**
 * Local edit/export path: main episode render (without the built-in closing) +
 * an owner-supplied outro video, with a replacement voice line laid over the
 * outro and the episode's own music bed continued under it.
 *
 *   node scripts/edit/append-outro.mjs [--main=<main.mp4>] --outro=<outro.mp4> --voice=<line.wav>
 *   (without --main: the outro alone with its replacement voice + bed, e.g. the 16:9 outro master)
 *     --out=<final.mp4> [--voice-gain-db=-1.6] [--voice-trim=1.60-1.95] [--speech-start=0.25]
 *     [--voice-speech-onset=0.10] [--bed=public/assets/audio/library/music-bright-bed.wav]
 *     [--bed-offset=<seconds into the bed loop at the join>] [--bed-volume=0.3] [--duck-to=0.25]
 *     [--outro-matrix=bt709]
 *
 * - The outro is converted to the episode format (1080×1920, 30 fps CFR, yuv420p,
 *   BT.709 tags); its own audio is NOT used (replaced by voice + bed).
 * - Voice: only silence inside a pause may be trimmed (--voice-trim=a-b, seconds in
 *   the take); no speed or pitch change. Static gain like the episode mix.
 * - One video encode for the whole file (no stream-copy joins of different
 *   encoders) and ONE continuous AAC track (no priming offset at the join).
 * The approved episode source is never touched.
 */
import { spawnSync, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
const need = (k) => args[k] ?? (() => { throw new Error(`--${k} is required`); })();
const main = args.main, outro = need("outro"), voice = need("voice"), out = need("out");
const FPS = 30, SR = 48000;
const voiceGainDb = Number(args["voice-gain-db"] ?? -1.6);
const speechStart = Number(args["speech-start"] ?? 0.25);
const onset = Number(args["voice-speech-onset"] ?? 0.1);
const bed = args.bed ?? "public/assets/audio/library/music-bright-bed.wav";
const bedVolume = Number(args["bed-volume"] ?? 0.3);
const duckTo = Number(args["duck-to"] ?? 0.25);
const matrix = args["outro-matrix"] ?? "bt709";

const probe = (f, entries) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", entries, "-of", "json", f], { encoding: "utf8" }));
const ff = (argv, what) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...argv], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${what}`);
};

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const sizeOf = (f) => { const v = probe(f, "stream=width,height,codec_type").streams.find((x) => x.codec_type === "video"); return [v.width, v.height]; };
// frame size follows the main video (or the outro itself in --outro-only use, e.g. the 16:9 outro)
const [W, H] = main ? sizeOf(main) : sizeOf(outro);
const work = fs.mkdtempSync(path.join(os.tmpdir(), "bl-outro-"));
const mainFrames = main ? Number(probe(main, "stream=nb_frames,codec_type").streams.find((s) => s.codec_type === "video").nb_frames) : 0;
const mainDur = mainFrames / FPS;
const outroDurSrc = Number(probe(outro, "format=duration").format.duration);
const outroFrames = Math.round(outroDurSrc * FPS);
const outroDur = outroFrames / FPS;
const bedOffset = Number(args["bed-offset"] ?? (mainDur % 32));

// ---- 1. voice: optional silence trim inside a pause, gain, place speech onset at speechStart
const voicePrep = path.join(work, "voice.wav");
let vf = `aresample=${SR},pan=stereo|c0=c0|c1=c0`;
if (args["voice-trim"]) {
  const [a, b] = args["voice-trim"].split("-").map(Number);
  vf = `aselect='not(between(t,${a},${b}))',asetpts=N/SR/TB,${vf}`;
}
const delayMs = Math.max(0, Math.round((speechStart - onset) * 1000));
ff(["-i", voice, "-af", `${vf},volume=${voiceGainDb}dB,adelay=${delayMs}|${delayMs},apad,atrim=0:${outroDur}`, "-ar", String(SR), "-ac", "2", voicePrep], "voice");

// voice activity (for ducking + lip-sync report)
const vraw = execFileSync("ffmpeg", ["-v", "error", "-i", voicePrep, "-ac", "1", "-ar", "1000", "-f", "f32le", "-"], { maxBuffer: 1 << 26 });
const vs = new Float32Array(vraw.buffer, vraw.byteOffset, vraw.length / 4);
const winMs = 20;
const rms = [];
for (let i = 0; i + winMs <= vs.length; i += winMs) {
  let s = 0;
  for (let j = 0; j < winMs; j++) s += vs[i + j] ** 2;
  rms.push(Math.sqrt(s / winMs));
}
const peak = Math.max(...rms);
const active = rms.map((r) => r > peak * 0.0316); // −30 dB
const speechOn = active.indexOf(true) * winMs / 1000;
const speechOff = (active.lastIndexOf(true) + 1) * winMs / 1000;

// ---- 2. bed: continue the episode bed from the join, ducked under the voice, fade out at the end
const ramp = 8 / FPS;
const duck = bedVolume * duckTo;
const fadeOutStart = Math.max(speechOff + ramp, outroDur - 1.5);
const vol = `if(lt(t,${speechOff}),${duck},if(lt(t,${speechOff + ramp}),${duck}+(${bedVolume - duck})*(t-${speechOff})/${ramp},${bedVolume}))*if(gt(t,${fadeOutStart}),max(0,1-(t-${fadeOutStart})/${outroDur - fadeOutStart}),1)`;
const bedPrep = path.join(work, "bed.wav");
ff(["-stream_loop", "-1", "-ss", String(bedOffset), "-i", bed, "-t", String(outroDur), "-af", `aresample=${SR},volume='${vol}':eval=frame`, "-ac", "2", "-ar", String(SR), bedPrep], "bed");

// ---- 3. outro audio = voice + bed; full audio = main audio + outro audio (one continuous track)
const outroAudio = path.join(work, "outro-audio.wav");
ff(["-i", voicePrep, "-i", bedPrep, "-filter_complex", "amix=inputs=2:normalize=0:duration=longest", "-t", String(outroDur), "-ar", String(SR), "-ac", "2", outroAudio], "outro mix");
let fullAudio = outroAudio;
if (main) {
  const mainAudio = path.join(work, "main-audio.wav");
  ff(["-i", main, "-vn", "-af", `aresample=${SR},apad,atrim=0:${mainDur}`, "-ar", String(SR), "-ac", "2", mainAudio], "main audio");
  fullAudio = path.join(work, "full-audio.wav");
  ff(["-i", mainAudio, "-i", outroAudio, "-filter_complex", "[0:a][1:a]concat=n=2:v=0:a=1", "-ar", String(SR), fullAudio], "audio concat");
}

// ---- 4. video: one encode, outro conformed to the episode format, BT.709
const outroV = `fps=${FPS},scale=${W}:${H}:in_color_matrix=${matrix}:out_color_matrix=bt709:flags=lanczos,setsar=1,trim=end_frame=${outroFrames},setpts=PTS-STARTPTS,format=yuv420p`;
const inputs = main ? ["-i", main, "-i", outro, "-i", fullAudio] : ["-i", outro, "-i", fullAudio];
const fc = main ? [`[0:v]setpts=PTS-STARTPTS,format=yuv420p[m]`, `[1:v]${outroV}[o]`, `[m][o]concat=n=2:v=1:a=0[v]`].join(";") : `[0:v]${outroV}[v]`;
ff([...inputs, "-filter_complex", fc, "-map", "[v]", "-map", main ? "2:a" : "1:a",
  "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-pix_fmt", "yuv420p",
  "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
  "-r", String(FPS), "-c:a", "aac", "-b:a", "320k", "-ar", String(SR), "-movflags", "+faststart", out], "final encode");

const report = { mainFrames, outroFrames, totalFrames: mainFrames + outroFrames, joinAtSec: mainDur, outroDurSec: outroDur, bedOffsetSec: bedOffset, voice: { delayMs, gainDb: voiceGainDb, trim: args["voice-trim"] ?? null, speechOnSec: speechOn, speechOffSec: speechOff } };
fs.writeFileSync(out.replace(/\.mp4$/, ".assembly.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
fs.rmSync(work, { recursive: true, force: true });
