import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NAME_PATTERN, episodeCode, nextVersion, videoBase, withVersion } from "../src/cloud/naming";
import { classifyFailure, privateVoiceLines, sceneFrameRange, segmentRanges } from "../src/cloud/plan";
import { bestLag, parseDetect } from "../src/cloud/quality";
import { FORMATS, QUALITY } from "../src/config/formats";
import { Episode, episodeDurationInFrames } from "../src/schemas/episode";
import { mockVoice } from "../src/audio-pipeline/mock-voice";
import { buildTimingLock, spokenSha } from "../src/audio-pipeline/prepare";
// @ts-expect-error — plain .mjs
import { decrypt, encrypt } from "../scripts/cloud/encrypt-outputs.mjs";

const root = path.resolve(__dirname, "..");
const ep5 = () => Episode.parse(JSON.parse(fs.readFileSync(path.join(root, "src/episodes/phase5-blackout-sunny-day.episode.json"), "utf8")));


describe("naming (owner-approved convention)", () => {
  it("builds EP001 names", () => {
    const c = episodeCode("phase5-blackout-sunny-day");
    expect(c.code).toBe("EP001");
    expect(c.tag).toBe("OnGrid_Blackout");
    expect(withVersion(videoBase(c, "9:16", "draft"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_v01.mp4");
    expect(withVersion(videoBase(c, "9:16", "final"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_FINAL_v01.mp4");
    expect(withVersion(videoBase(c, "16:9", "final"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_16x9_FINAL_v01.mp4");
    expect(withVersion(videoBase(c, "9:16", "preview"), 3, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_PREVIEW_v03.mp4");
    expect(NAME_PATTERN.test("BL_EP001_OnGrid_Blackout_TH_9x16_FINAL_v01_-14LUFS.mp4")).toBe(false); // no −14 LUFS copy (owner, 2026-12-01)
    expect(NAME_PATTERN.test("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_SCN-blackout.mp4")).toBe(true);
    expect(NAME_PATTERN.test("phase5-final.mp4")).toBe(false);
  });
  it("versions only go up", () => {
    const b = "BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT";
    expect(nextVersion(b, [])).toBe(1);
    expect(nextVersion(b, [`${b}_v01.mp4`, `${b}_v02.th.srt`, `${b}_SCN-x_v07.mp4`, "BL_EP002_X_TH_9x16_DRAFT_v09.mp4"])).toBe(3);
  });
});

describe("render presets", () => {
  const even = (n: number, s: number) => Math.max(2, Math.round((n * s) / 2) * 2);
  it("draft 480p, preview 720p, final 1080p for both orientations", () => {
    const size = (a: "9:16" | "16:9", q: "draft" | "preview" | "final") => `${even(FORMATS[a].width, QUALITY[q].scale)}x${even(FORMATS[a].height, QUALITY[q].scale)}`;
    expect(size("9:16", "draft")).toBe("480x854");
    expect(size("9:16", "preview")).toBe("720x1280");
    expect(size("9:16", "final")).toBe("1080x1920");
    expect(size("16:9", "draft")).toBe("854x480");
    expect(size("16:9", "preview")).toBe("1280x720");
    expect(size("16:9", "final")).toBe("1920x1080");
  });
});

describe("render planning", () => {
  it("segments tile the timeline exactly", () => {
    for (const [total, n] of [[2468, 4], [100, 3], [5, 8]] as const) {
      const r = segmentRanges(total, n);
      expect(r[0]![0]).toBe(0);
      expect(r.at(-1)![1]).toBe(total - 1);
      for (let i = 1; i < r.length; i++) expect(r[i]![0]).toBe(r[i - 1]![1] + 1);
    }
  });
  it("scene ranges follow the timeline", () => {
    const ep = ep5();
    const [a, b] = sceneFrameRange(ep, "blackout");
    expect(a).toBeGreaterThan(0);
    expect(b - a + 1).toBe(ep.scenes[1]!.durationInFrames);
    expect(() => sceneFrameRange(ep, "nope")).toThrow(/not found/);
    expect(sceneFrameRange(ep, "closing")[1]).toBe(episodeDurationInFrames(ep) - 1);
  });
  it("a '<first>+<last>' scope spans adjacent scenes (short multi-scene checks)", () => {
    const ep = ep5();
    const [s0, s1] = [ep.scenes[0]!.id, ep.scenes[1]!.id];
    expect(sceneFrameRange(ep, `${s0}+${s1}`)).toEqual([sceneFrameRange(ep, s0)[0], sceneFrameRange(ep, s1)[1]]);
    expect(sceneFrameRange(ep, `${s1}+${s1}`)).toEqual(sceneFrameRange(ep, s1));
    expect(() => sceneFrameRange(ep, `${s1}+${s0}`)).toThrow(/comes before/);
    expect(() => sceneFrameRange(ep, `${s0}+${s1}+closing`)).toThrow(/one scene id/);
    expect(videoBase(episodeCode("phase5-blackout-sunny-day"), "9:16", "final", `${s0}+${s1}`)).toMatch(/_FINAL_SCN-[A-Za-z0-9-]+$/);
  });
  it("retries only out-of-memory failures", () => {
    expect(classifyFailure(null, "SIGKILL", "")).toBe("oom");
    expect(classifyFailure(137, null, "")).toBe("oom");
    expect(classifyFailure(1, null, "FATAL ERROR: JavaScript heap out of memory")).toBe("oom");
    expect(classifyFailure(1, null, "Error: Target closed")).toBe("oom");
    expect(classifyFailure(1, null, "TypeError: cannot read x")).toBe("other");
  });
  it("flags private narrator audio only where it is heard", () => {
    const ep = ep5();
    for (const s of ep.scenes) for (const d of s.dialogue) d.audio = { source: "elevenlabs", voiceKey: d.castId ? "sunny" : "narrator", durationMs: 1000, gainDb: 0, envelopeHz: 100 } as never;
    expect(privateVoiceLines(ep)).toEqual(["narr-01", "narr-02"]);
    expect(privateVoiceLines(ep, sceneFrameRange(ep, "blackout"))).toEqual([]);
    for (const s of ep.scenes) for (const d of s.dialogue) d.audio!.source = "mock";
    expect(privateVoiceLines(ep)).toEqual([]);
  });
});

describe("timing lock placeholders", () => {
  it("a placeholder keeps the approved line length exactly", () => {
    const m = mockVoice("สวัสดีครับ", "narrator", 1, 7, 5680);
    expect(m.durationMs).toBe(5680);
    expect(Math.round((m.samples.length / m.sampleRate) * 1000)).toBe(5680);
  });
  it("lock keeps no audio and ignores changed text", () => {
    const lock = JSON.parse(fs.readFileSync(path.join(root, "src/episodes/timing/phase5-blackout-sunny-day.timing.json"), "utf8"));
    expect(Object.keys(lock.lines)).toHaveLength(15);
    const text = JSON.stringify(lock);
    expect(text).not.toMatch(/envelope|\.wav|voiceId|alignment/);
    for (const k of ["ELEVENLABS_VOICE_NARRATOR", "ELEVENLABS_VOICE_SUNNY", "ELEVENLABS_VOICE_HOMEOWNER"]) if (process.env[k]) expect(text).not.toContain(process.env[k]);
    const ep = ep5();
    const l = ep.scenes[0]!.dialogue[0]!;
    expect(lock.lines[l.id].spokenSha).toBe(spokenSha(l.speak!));
    expect(buildTimingLock(ep).lines).toEqual({}); // un-timed episode → nothing locked
  });
});

describe("quality-check helpers", () => {
  it("finds an audio offset", () => {
    const a = new Float32Array(300);
    for (let i = 50; i < 80; i++) a[i] = 1;
    for (let i = 150; i < 200; i++) a[i] = 0.7;
    const shifted = new Float32Array(300);
    for (let i = 0; i < 297; i++) shifted[i + 3] = a[i]!;
    expect(bestLag(a, shifted, 10).lag).toBe(3);
    expect(bestLag(a, a, 10)).toMatchObject({ lag: 0 });
  });
  it("parses ffmpeg detectors", () => {
    const s = "[blackdetect @ 0x1] black_start:0 black_end:0.6 black_duration:0.6\n[freezedetect @ 0x2] lavfi.freezedetect.freeze_start: 10.5\nlavfi.freezedetect.freeze_duration: 5\nlavfi.freezedetect.freeze_end: 15.5\n";
    expect(parseDetect(s, "black")).toEqual([{ start: 0, end: 0.6, duration: 0.6 }]);
    expect(parseDetect(s, "freeze")).toEqual([{ start: 10.5, end: 15.5, duration: 5 }]);
  });
});

describe("artifact encryption", () => {
  it("round-trips and rejects a wrong passphrase", () => {
    const data = crypto.randomBytes(5000);
    const enc = encrypt(data, "correct horse battery staple");
    expect(enc.includes(data.subarray(0, 64))).toBe(false);
    expect(decrypt(enc, "correct horse battery staple").equals(data)).toBe(true);
    expect(() => decrypt(enc, "wrong passphrase!!")).toThrow();
  });
});

describe("public-artifact safety", async () => {
  // @ts-expect-error — plain .mjs
  const { sanitizeReport, containsDriveLink } = await import("../scripts/cloud/sanitize.mjs");







  it("public report copies carry no Drive IDs or links", () => {
    const full = {
      ok: true,
      drive: { files: [{ name: "BL_EP001_x_v01.mp4", id: "1AbCdEfGhIjKlMnOpQrStUvWxYz012345", link: "https://drive.google.com/file/d/1AbC/view", sizeBytes: 9 }], note: "see https://docs.google.com/x/y" },
      shortcut: { targetId: "abc", parents: ["root1"] },
    };
    const s = sanitizeReport(full);
    const text = JSON.stringify(s);
    expect(text).not.toMatch(/1AbCdEf|drive\.google\.com|docs\.google\.com|targetId|parents|"id"/);
    expect(s.drive.files[0]).toEqual({ name: "BL_EP001_x_v01.mp4", sizeBytes: 9 });
    expect(containsDriveLink(text)).toBe(false);
    expect(containsDriveLink(JSON.stringify(full))).toBe(true);
  });

  it("fallback artifacts get sanitized reports and no private media without a passphrase", async () => {
    const { spawnSync } = await import("node:child_process");
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bl-art-"));
    fs.writeFileSync(path.join(out, "v.mp4"), "x".repeat(2000));
    fs.writeFileSync(path.join(out, "job.json"), JSON.stringify({ files: [{ path: "v.mp4" }], privateVoiceLines: ["narr-01"] }));
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ drive: { files: [{ name: "v", id: "SECRETID123", link: "https://drive.google.com/file/d/SECRETID123" }] } }));
    fs.writeFileSync(path.join(out, "summary.md"), "Open https://drive.google.com/file/d/SECRETID123/view");
    const dest = path.join(out, "artifact");
    const r = spawnSync(process.execPath, [path.join(root, "scripts/cloud/encrypt-outputs.mjs"), out, dest, "--plain-if-safe"], { env: { ...process.env, ARTIFACT_PASSPHRASE: "" }, encoding: "utf8" });
    expect(r.status).toBe(4); // private voice + no passphrase → media withheld
    expect(fs.readdirSync(dest).sort()).toEqual(["report.json", "summary.md"]);
    const all = fs.readFileSync(path.join(dest, "report.json"), "utf8") + fs.readFileSync(path.join(dest, "summary.md"), "utf8");
    expect(all).not.toContain("SECRETID123");
  });
});

describe("draft main export (end before a scene)", async () => {
  const { rangeBeforeScene, truncateSrt } = await import("../src/cloud/plan");
  const { sceneStartFrames } = await import("../src/schemas/episode");
  it("ends on the frame before the excluded scene starts (crossfade frames excluded)", () => {
    const ep = ep5();
    const i = ep.scenes.findIndex((s) => s.id === "closing");
    const [a, b] = rangeBeforeScene(ep, "closing");
    expect(a).toBe(0);
    expect(b).toBe(sceneStartFrames(ep)[i]! - 1);
    expect(b).toBeLessThan(sceneStartFrames(ep)[i - 1]! + ep.scenes[i - 1]!.durationInFrames - 1); // fade overlap excluded
    expect(() => rangeBeforeScene(ep, "hook")).toThrow(/first scene/);
    expect(() => rangeBeforeScene(ep, "nope")).toThrow(/not found/);
  });
  it("MAIN naming", () => {
    expect(videoBase(episodeCode("phase5-blackout-sunny-day"), "9:16", "draft", "main")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_MAIN");
    expect(NAME_PATTERN.test("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_MAIN.mp4")).toBe(true);
  });
  it("subtitles after the cut are dropped and the last cue is clipped", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,000\nA\n\n2\n00:00:73,500 --> 00:00:76,000\nB\n\n3\n00:01:20,000 --> 00:01:22,000\nC\n".replace("00:00:73,500", "00:01:13,500").replace("00:00:76,000", "00:01:16,000");
    const out = truncateSrt(srt, 74.933);
    expect(out).toContain("1\n00:00:01,000 --> 00:00:02,000\nA");
    expect(out).toContain("2\n00:01:13,500 --> 00:01:14,933\nB");
    expect(out).not.toContain("C");
  });
  it("is refused for previews and finals without the branded outro", async () => {
    const { spawnSync } = await import("node:child_process");
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bl-eb-"));
    for (const q of ["preview", "final"]) {
      const r = spawnSync("npx", ["tsx", "scripts/cloud/render-job.ts", "--episode=phase5-blackout-sunny-day", `--quality=${q}`, "--end-before=closing", `--out-dir=${out}`], { cwd: root, encoding: "utf8" });
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/needs --outro=brand/);
    }
  }, 60_000);
});

describe("artifact delivery (no external storage)", async () => {
  // @ts-expect-error — plain .mjs
  const { RETENTION_DAYS, retentionClass, nextArtifactVersion, versionName, scriptMarkdown } = await import("../scripts/cloud/package-artifact.mjs");
  const { spawnSync } = await import("node:child_process");
  const base = "BL_EP002_OnGrid_Basics_TH_9x16_DRAFT";

  it("retention: test 3 · draft 7 · preview 14 · final 90 · reports 90 · segment 1 (owner D4, 2026-12-06)", () => {
    expect(RETENTION_DAYS).toEqual({ test: 3, draft: 7, preview: 14, final: 90, reports: 90, segment: 1 });
    expect(retentionClass({ quality: "draft", scope: "blackout" })).toBe("test");
    expect(retentionClass({ quality: "draft", scope: "main" })).toBe("draft");
    expect(retentionClass({ quality: "preview", scope: "full" })).toBe("preview");
    expect(retentionClass({ quality: "final", scope: "full" })).toBe("final");
  });

  it("artifact names are versioned and never reuse a number", () => {
    expect(versionName(base, 1)).toBe("BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01");
    expect(nextArtifactVersion(base, [])).toBe(1);
    expect(nextArtifactVersion(base, [`${base}_v01`, `${base}_v03`, `${base}_v02_REPORT`, `${base}_SCN-x_v09`, "BL_EP001_X_TH_9x16_DRAFT_v07"])).toBe(4);
  });

  const makeOut = (privateVoice: boolean) => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bl-pkg-"));
    fs.writeFileSync(path.join(out, `${base}.mp4`), crypto.randomBytes(3000));
    fs.writeFileSync(path.join(out, `${base}.jpg`), crypto.randomBytes(500));
    const ep = ep5();
    fs.writeFileSync(path.join(out, "timed.json"), JSON.stringify(ep));
    fs.writeFileSync(path.join(out, "job.json"), JSON.stringify({ base, episode: ep.id, quality: "draft", scope: "full", code: { code: "EP002", titleTh: "โซลาร์เซลล์ On-Grid ทำงานอย่างไร?" }, timedEpisode: "timed.json", privateVoiceLines: privateVoice ? ["narr-01"] : [], files: [{ path: `${base}.mp4`, ext: ".mp4", kind: "video" }, { path: `${base}.jpg`, ext: ".jpg", kind: "thumbnail" }] }));
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ ok: true, checks: [{ id: "duration", ok: true }], warnings: [] }));
    fs.writeFileSync(path.join(out, "summary.md"), "## ok");
    return out;
  };
  const pkg = (out: string, pass: string) => spawnSync(process.execPath, [path.join(root, "scripts/cloud/package-artifact.mjs"), out, "--version=1"], { env: { ...process.env, ARTIFACT_PASSPHRASE: pass }, encoding: "utf8" });

  it("packages video, thumbnail, script and reports once each", () => {
    const out = makeOut(false);
    expect(pkg(out, "").status).toBe(0);
    const name = `${base}_v01`;
    expect(fs.readdirSync(path.join(out, "deliver", name)).sort()).toEqual([`${name}.jpg`, `${name}.mp4`, `${name}_Script.md`]);
    expect(fs.readdirSync(path.join(out, "reports", `${name}_REPORT`)).sort()).toEqual([`${name}_QualityValidation.json`, `${name}_RenderReport.json`, `${name}_Summary.md`]);
    expect(fs.readFileSync(path.join(out, "deliver", name, `${name}_Script.md`), "utf8")).toContain("- **Sunny:**");
    expect(JSON.parse(fs.readFileSync(path.join(out, "artifact.json"), "utf8"))).toMatchObject({ retentionDays: 7, mediaState: "plain" });
  });

  it("private narrator media is encrypted with the passphrase, withheld without it", () => {
    const enc = makeOut(true);
    expect(pkg(enc, "a-long-test-passphrase-123").status).toBe(0);
    const files = fs.readdirSync(path.join(enc, "deliver", `${base}_v01`));
    expect(files.filter((f) => f.endsWith(".mp4"))).toEqual([]);
    expect(files).toContain(`${base}_v01.mp4.blenc`);
    const held = makeOut(true);
    expect(pkg(held, "").status).toBe(0);
    expect(fs.readdirSync(path.join(held, "deliver", `${base}_v01`)).filter((f) => !f.endsWith(".md"))).toEqual([]);
    expect(JSON.parse(fs.readFileSync(path.join(held, "artifact.json"), "utf8")).mediaState).toBe("withheld");
  });

  it("script export lists every line with its speaker", () => {
    const md = scriptMarkdown(ep5(), { code: "EP001", titleTh: "x" });
    expect(md.match(/^- \*\*/gm)).toHaveLength(15);
    expect(md).toContain("**Narrator:**");
    expect(md).toContain("**Ton (ต้น):**");

  });
});
