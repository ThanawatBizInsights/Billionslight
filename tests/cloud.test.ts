import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Drive, uploadVersionedGroup, uploadAssetByContent, DriveError } from "../src/cloud/drive";
import { NAME_PATTERN, episodeCode, nextVersion, videoBase, withVersion } from "../src/cloud/naming";
import { classifyFailure, privateVoiceLines, sceneFrameRange, segmentRanges } from "../src/cloud/plan";
import { bestLag, parseDetect } from "../src/cloud/quality";
import { DRIVE_TREE, EPISODE_SUBFOLDERS } from "../src/cloud/layout";
import { FORMATS, QUALITY } from "../src/config/formats";
import { Episode, episodeDurationInFrames } from "../src/schemas/episode";
import { mockVoice } from "../src/audio-pipeline/mock-voice";
import { buildTimingLock, spokenSha } from "../src/audio-pipeline/prepare";
// @ts-expect-error — plain .mjs
import { decrypt, encrypt } from "../scripts/cloud/encrypt-outputs.mjs";

const root = path.resolve(__dirname, "..");
const ep5 = () => Episode.parse(JSON.parse(fs.readFileSync(path.join(root, "src/episodes/phase5-blackout-sunny-day.episode.json"), "utf8")));

/** In-memory Google Drive (just enough of v3 for the client). */
function fakeDrive(opts: { failPut?: (n: number) => boolean; always503?: boolean } = {}) {
  const files = new Map<string, { id: string; name: string; mimeType: string; parents: string[]; appProperties?: Record<string, string>; data: Buffer }>();
  const sessions = new Map<string, { meta: any; total: number; data: Buffer }>();
  let n = 0;
  let puts = 0;
  const id = () => `id${++n}`;
  files.set("ROOT", { id: "ROOT", name: "Rendered videos", mimeType: "application/vnd.google-apps.folder", parents: [], data: Buffer.alloc(0) });
  const view = (f: any) => ({ id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, appProperties: f.appProperties, size: String(f.data.length), md5Checksum: crypto.createHash("md5").update(f.data).digest("hex"), webViewLink: `https://drive.example/${f.id}` });
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    if (opts.always503 && !url.pathname.includes("token")) return new Response("busy", { status: 503 });
    if (url.hostname === "oauth2.googleapis.com") return json({ access_token: "AT", expires_in: 3600, scope: "https://www.googleapis.com/auth/drive.file" });
    if (url.pathname === "/session") {
      const s = sessions.get(url.searchParams.get("upload_id")!)!;
      const range = (init!.headers as Record<string, string>)["content-range"]!;
      if (range.startsWith("bytes */")) return s.data.length >= s.total ? finish(s) : new Response(null, { status: 308, headers: s.data.length ? { range: `bytes=0-${s.data.length - 1}` } : {} });
      puts++;
      if (opts.failPut?.(puts)) throw new TypeError("network down");
      const [a] = range.replace("bytes ", "").split("/")[0]!.split("-").map(Number);
      const chunk = Buffer.from(init!.body as Buffer);
      s.data = Buffer.concat([s.data.subarray(0, a), chunk]);
      if (s.data.length >= s.total) return finish(s);
      return new Response(null, { status: 308, headers: { range: `bytes=0-${s.data.length - 1}` } });
    }
    if (url.pathname.startsWith("/upload/drive/v3/files") && method === "POST") {
      const sid = id();
      sessions.set(sid, { meta: JSON.parse(String(init!.body)), total: Number((init!.headers as Record<string, string>)["x-upload-content-length"]), data: Buffer.alloc(0) });
      return new Response(null, { status: 200, headers: { location: `https://upload.example/session?upload_id=${sid}` } });
    }
    const m = /^\/drive\/v3\/files(?:\/([^/]+))?(\/permissions)?$/.exec(url.pathname);
    if (m && m[2]) return json({ permissions: [{ type: "user", role: "owner" }] });
    if (m && m[1] && url.searchParams.get("alt") === "media") return new Response(new Uint8Array(files.get(m[1])!.data));
    if (m && m[1]) return files.has(m[1]) ? json({ ...view(files.get(m[1])), capabilities: { canAddChildren: true } }) : json({ error: "nf" }, 404);
    if (m && method === "POST") {
      const b = JSON.parse(String(init!.body));
      const f = { id: id(), name: b.name, mimeType: b.mimeType, parents: b.parents, appProperties: b.appProperties, data: Buffer.alloc(0) };
      files.set(f.id, f);
      return json(view(f));
    }
    if (m && method === "GET") {
      const q = url.searchParams.get("q")!;
      const parent = /'([^']+)' in parents/.exec(q)?.[1];
      const name = /name = '((?:\\'|[^'])+)'/.exec(q)?.[1]?.replace(/\\'/g, "'");
      const mime = /mimeType = '([^']+)'/.exec(q)?.[1];
      return json({ files: [...files.values()].filter((f) => f.parents.includes(parent!) && (!name || f.name === name) && (!mime || f.mimeType === mime)).map(view) });
    }
    return json({ error: "unhandled " + method + url.pathname }, 400);
    function finish(s: { meta: any; data: Buffer }) {
      const f = { id: id(), ...s.meta, data: s.data };
      files.set(f.id, f);
      return json(view(f), 200);
    }
  }) as typeof fetch;
  const drive = new Drive({ clientId: "c", clientSecret: "s", refreshToken: "r" }, { fetchImpl: impl, sleep: async () => {}, chunkSize: 256 * 1024 });
  return { drive, files };
}

const tmpFile = (content: string | Buffer, name = "f.bin") => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bl-cloud-"));
  const f = path.join(d, name);
  fs.writeFileSync(f, content);
  return f;
};

describe("naming (owner-approved convention)", () => {
  it("builds EP001 names", () => {
    const c = episodeCode("phase5-blackout-sunny-day");
    expect(c.code).toBe("EP001");
    expect(c.tag).toBe("OnGrid_Blackout");
    expect(withVersion(videoBase(c, "9:16", "draft"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_v01.mp4");
    expect(withVersion(videoBase(c, "9:16", "final"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_FINAL_v01.mp4");
    expect(withVersion(videoBase(c, "16:9", "final"), 1, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_16x9_FINAL_v01.mp4");
    expect(withVersion(videoBase(c, "9:16", "preview"), 3, ".mp4")).toBe("BL_EP001_OnGrid_Blackout_TH_9x16_PREVIEW_v03.mp4");
    expect(NAME_PATTERN.test("BL_EP001_OnGrid_Blackout_TH_9x16_FINAL_v01_-14LUFS.mp4")).toBe(true);
    expect(NAME_PATTERN.test("BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_SCN-blackout.mp4")).toBe(true);
    expect(NAME_PATTERN.test("phase5-final.mp4")).toBe(false);
  });
  it("versions only go up", () => {
    const b = "BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT";
    expect(nextVersion(b, [])).toBe(1);
    expect(nextVersion(b, [`${b}_v01.mp4`, `${b}_v02.th.srt`, `${b}_SCN-x_v07.mp4`, "BL_EP002_X_TH_9x16_DRAFT_v09.mp4"])).toBe(3);
  });
  it("approved Drive tree and episode sub-folders", () => {
    expect(Object.keys(DRIVE_TREE)).toEqual(["01_Brand_Assets", "02_Reusable_Assets", "03_Episodes", "04_Final_Videos", "05_Render_Reports", "06_Archive"]);
    expect(DRIVE_TREE["01_Brand_Assets"]).toEqual(["Official_Logo", "Sunny", "Lumi", "Nutty", "Company_Building", "Visual_Standards"]);
    expect(EPISODE_SUBFOLDERS).toEqual(["Script", "Storyboard", "Audio", "Draft_480p", "Preview_720p", "Final_1080p", "Thumbnails", "Reports"]);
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

describe("Drive client (fake Drive)", () => {
  it("uploads v01, de-duplicates the same content, versions new content, never overwrites", async () => {
    const { drive, files } = fakeDrive();
    const b = "BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT";
    const v1 = tmpFile(crypto.randomBytes(700_000), "a.mp4");
    const r1 = await uploadVersionedGroup(drive, "ROOT", b, [{ file: v1, ext: ".mp4", mimeType: "video/mp4", kind: "video" }]);
    expect(r1.version).toBe(1);
    expect(r1.results[0]).toMatchObject({ name: `${b}_v01.mp4`, verified: true, deduplicated: false });
    const r2 = await uploadVersionedGroup(drive, "ROOT", b, [{ file: v1, ext: ".mp4", mimeType: "video/mp4", kind: "video" }]);
    expect(r2.version).toBe(1);
    expect(r2.results[0]!.deduplicated).toBe(true);
    const v2 = tmpFile(crypto.randomBytes(1000), "b.mp4");
    const r3 = await uploadVersionedGroup(drive, "ROOT", b, [{ file: v2, ext: ".mp4", mimeType: "video/mp4", kind: "video" }]);
    expect(r3.results[0]!.name).toBe(`${b}_v02.mp4`);
    expect([...files.values()].filter((f) => f.name.startsWith(b))).toHaveLength(2);
    const v3 = tmpFile(crypto.randomBytes(1200), "c.mp4");
    await expect(uploadAssetByContent(drive, "ROOT", v3, `${b}_v01.mp4`, "video/mp4", "video")).rejects.toThrow(/not overwriting/);
  });

  it("resumes a resumable upload after a dropped chunk", async () => {
    const { drive } = fakeDrive({ failPut: (n) => n === 2 });
    const f = tmpFile(crypto.randomBytes(900_000));
    const r = await uploadVersionedGroup(drive, "ROOT", "BL_TEST_X_TH_9x16_DRAFT", [{ file: f, ext: ".mp4", mimeType: "video/mp4", kind: "video" }]);
    expect(r.results[0]!.verified).toBe(true);
    expect(drive.retries).toBe(1);
  });

  it("gives up after a limited number of retries", async () => {
    const { drive } = fakeDrive({ always503: true });
    await expect(drive.children("ROOT")).rejects.toThrow(DriveError);
    expect(drive.requests).toBe(5 + 1); // token + 5 attempts, no more
  });

  it("finds or creates folders without duplicates", async () => {
    const { drive, files } = fakeDrive();
    const created: string[] = [];
    await drive.ensurePath("ROOT", ["03_Episodes", "EP001", "Draft_480p"], created);
    await drive.ensurePath("ROOT", ["03_Episodes", "EP001", "Reports"], created);
    expect(created).toEqual(["03_Episodes", "EP001", "Draft_480p", "Reports"]);
    expect([...files.values()].filter((f) => f.name === "EP001")).toHaveLength(1);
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

describe("security gates (audit fixes)", async () => {
  const { checkTokenScopes, evaluateAccess, evaluateChain, DRIVE_FILE_SCOPE } = await import("../src/cloud/security");
  // @ts-expect-error — plain .mjs
  const { sanitizeReport, containsDriveLink } = await import("../scripts/cloud/sanitize.mjs");

  it("scope: drive.file only; broader, extra or unverifiable scope fails", () => {
    expect(checkTokenScopes([DRIVE_FILE_SCOPE]).ok).toBe(true);
    expect(checkTokenScopes(["https://www.googleapis.com/auth/drive"]).ok).toBe(false);
    expect(checkTokenScopes([DRIVE_FILE_SCOPE, "https://www.googleapis.com/auth/drive.readonly"]).ok).toBe(false);
    expect(checkTokenScopes([DRIVE_FILE_SCOPE, "openid"]).ok).toBe(false);
    expect(checkTokenScopes([]).ok).toBe(false);
    expect(checkTokenScopes(null).reason).toMatch(/could not be verified/);
  });

  it("access: owner-only passes; link, domain, group, other users and unreadable lists withhold", () => {
    const owner = { type: "user", role: "owner", emailAddress: "owner@example.com" };
    expect(evaluateAccess([owner]).ok).toBe(true);
    expect(evaluateAccess([owner, { type: "anyone", role: "writer" }]).offenders).toEqual(["anyone with the link"]);
    expect(evaluateAccess([owner, { type: "domain", role: "reader" }]).ok).toBe(false);
    expect(evaluateAccess([owner, { type: "group", role: "reader", emailAddress: "team@example.com" }]).ok).toBe(false);
    expect(evaluateAccess([owner, { type: "user", role: "reader", emailAddress: "guest@example.com" }]).ok).toBe(false);
    expect(evaluateAccess([owner, { type: "user", role: "reader", emailAddress: "Guest@Example.com" }], ["guest@example.com"]).ok).toBe(true);
    expect(evaluateAccess([owner, { type: "user", role: "reader" }], ["guest@example.com"]).ok).toBe(false); // no e-mail → unverifiable
    expect(evaluateAccess(null).ok).toBe(false);
    expect(evaluateAccess([]).ok).toBe(false);
  });

  it("access is checked on every folder of the destination chain (inherited link sharing withholds)", () => {
    const owner = { type: "user", role: "owner", emailAddress: "o@example.com" };
    const chain = [
      { name: "Rendered videos", perms: [owner, { type: "anyone", role: "writer" }] },
      { name: "03_Episodes", perms: [owner] },
      { name: "Draft_480p", perms: [owner] },
    ];
    const r = evaluateChain(chain, []);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("Rendered videos");
    expect(evaluateChain(chain.slice(1), []).ok).toBe(true);
    expect(evaluateChain([{ name: "Audio", perms: null }], []).ok).toBe(false);
  });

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
  it("is refused for previews and finals (approved episode always renders in full)", async () => {
    const { spawnSync } = await import("node:child_process");
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bl-eb-"));
    for (const q of ["preview", "final"]) {
      const r = spawnSync("npx", ["tsx", "scripts/cloud/render-job.ts", "--episode=phase5-blackout-sunny-day", `--quality=${q}`, "--end-before=closing", `--out-dir=${out}`], { cwd: root, encoding: "utf8" });
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/draft-only/);
    }
  }, 60_000);
});
