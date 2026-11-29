/**
 * Google Drive sync for the cloud studio (drive.file scope only).
 *
 *   npx tsx scripts/cloud/drive-sync.ts check                 # auth, scope, root access, sharing, quota
 *   npx tsx scripts/cloud/drive-sync.ts init                  # create the approved folder tree (missing folders only)
 *   npx tsx scripts/cloud/drive-sync.ts pull --episode=<id>   # approved voices + official logo needed by the episode
 *   npx tsx scripts/cloud/drive-sync.ts push <outDir> [--benchmark] [--report-only]
 *   npx tsx scripts/cloud/drive-sync.ts push-assets [--voices] [--logo]   # from a machine that has them
 *   npx tsx scripts/cloud/drive-sync.ts selftest              # upload / download / duplicate / recovery tests
 *
 * Env (GitHub Actions secrets): GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, GDRIVE_REFRESH_TOKEN, GDRIVE_ROOT_FOLDER_ID.
 * Logs never contain tokens, Drive IDs or links (the repository is public);
 * IDs and links go into the render report stored in Drive.
 * Private voice audio (cloned narrator) is never uploaded while the root folder
 * is shared by link (or its sharing cannot be checked).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Drive, DriveError, sha256File, uploadAssetByContent, uploadVersionedGroup, type DriveFile, type UploadResult } from "../../src/cloud/drive";
import { DRIVE_TREE, EPISODE_SUBFOLDERS, LOGO_FOLDER, PRIVATE_VOICE_KEYS, VOICE_FOLDER, episodeFolder, finalVideosFolder, qualityFolder } from "../../src/cloud/layout";
import { nextVersion, withVersion, type RenderQuality } from "../../src/cloud/naming";
import codes from "../../src/episodes/episode-codes.json";
import { checkTokenScopes, evaluateChain } from "../../src/cloud/security";
// @ts-expect-error — plain .mjs helper
import { sanitizeReport } from "./sanitize.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const [cmd, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(rest.filter((a) => a.startsWith("--")).map((a) => {
  const [k, ...v] = a.slice(2).split("=");
  return [k, v.length ? v.join("=") : "true"];
})) as Record<string, string>;
const positional = rest.filter((a) => !a.startsWith("--"));

const log = (m: string) => console.log(m);
const rootId = () => process.env.GDRIVE_ROOT_FOLDER_ID || (() => { throw new DriveError("GDRIVE_ROOT_FOLDER_ID is not set (GitHub Actions secret)"); })();

async function sharing(drive: Drive): Promise<"restricted" | "link-shared" | "unknown"> {
  try {
    const perms = await drive.permissions(rootId());
    return perms.some((p) => p.type === "anyone" || p.type === "domain") ? "link-shared" : "restricted";
  } catch {
    return "unknown";
  }
}

/** Fails unless the token carries drive.file only (broader or unverifiable scope = failure). */
async function requireScope(drive: Drive) {
  const scopes = await drive.tokenScopes().catch(() => null);
  const r = checkTokenScopes(scopes);
  if (!r.ok) throw new DriveError(`Drive scope check failed: ${r.reason}. Re-authorize with drive.file only (docs/google-drive-integration.md §2C).`);
  return r;
}

/**
 * Effective access of a destination for PRIVATE media: every folder from the
 * root to the destination must be owner-only (plus GDRIVE_ALLOWED_EMAILS).
 * Unreadable permissions count as a failure.
 */
async function privateDestinationOk(drive: Drive, parts: string[]): Promise<{ ok: boolean; reason: string }> {
  try {
    const chain = await drive.ensurePathChain(rootId(), parts);
    const allowed = [(await drive.userEmail()) ?? "", ...(process.env.GDRIVE_ALLOWED_EMAILS ?? "").split(",")].filter(Boolean);
    const withPerms = [];
    for (const f of chain) withPerms.push({ name: f.name, perms: await drive.permissions(f.id).catch(() => null) });
    return evaluateChain(withPerms, allowed);
  } catch (e) {
    return { ok: false, reason: `access could not be verified (${e instanceof Error ? e.message.slice(0, 80) : e})` };
  }
}

async function init(drive: Drive) {
  const created: string[] = [];
  for (const [top, subs] of Object.entries(DRIVE_TREE)) {
    const t = await drive.ensureFolder(rootId(), top, created);
    for (const s of subs) await drive.ensureFolder(t.id, s, created);
  }
  for (const ep of Object.values(codes.episodes)) for (const sub of EPISODE_SUBFOLDERS) await drive.ensurePath(rootId(), episodeFolder(ep.code, sub), created);
  log(created.length ? `created ${created.length} folder(s): ${created.join(", ")}` : "folder tree complete (nothing created)");
  return created;
}

async function check(drive: Drive) {
  const scope = checkTokenScopes(await drive.tokenScopes().catch(() => null));
  log(`${scope.ok ? "✔" : "✖"} authenticated; token scope: ${scope.reason}`);
  let ok = scope.ok;
  try {
    const r = await drive.get(rootId());
    log(`✔ root folder reachable: "${r.name}" (can add children: ${r.capabilities?.canAddChildren ?? "?"})`);
    if (r.capabilities?.canAddChildren === false) ok = false;
  } catch (e) {
    ok = false;
    log(`✖ root folder NOT reachable with drive.file (${e instanceof DriveError ? `HTTP ${e.status}` : e}). Grant it once with the picker page (docs/google-drive-integration.md §3).`);
  }
  const share = await sharing(drive);
  log(`${share === "restricted" ? "✔" : "⚠"} root sharing: ${share}${share !== "restricted" ? " → private voice audio will NOT be uploaded" : ""}`);
  const q = await drive.storageQuota();
  if (q) log(`  storage: ${(Number(q.usage ?? 0) / 1e9).toFixed(2)} GB used of ${q.limit ? (Number(q.limit) / 1e9).toFixed(0) + " GB" : "unlimited"}`);
  return { ok, share, quota: q, scope };
}

/** Download the approved voices (from the timing lock) and the official logo if missing locally. */
async function pull(drive: Drive) {
  const id = args.episode ?? (() => { throw new Error("--episode=<id> required"); })();
  const lockFile = path.join(root, "src/episodes/timing", `${id}.timing.json`);
  const keys = fs.existsSync(lockFile) ? Object.values(JSON.parse(fs.readFileSync(lockFile, "utf8")).lines as Record<string, { cacheKey?: string }>).map((l) => l.cacheKey).filter(Boolean) as string[] : [];
  const cacheDir = path.join(root, "public/assets/audio/cache");
  const brandDir = path.join(root, "public/assets/branding");
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(brandDir, { recursive: true });
  const report = { voicesPulled: 0, voicesPresent: 0, voicesMissing: [] as string[], logoPulled: 0, logoMissing: [] as string[], bytes: 0 };

  const voiceFolder = await drive.ensurePath(rootId(), VOICE_FOLDER);
  const voices = new Map((await drive.children(voiceFolder.id)).map((f) => [f.name, f]));
  for (const k of keys) {
    for (const ext of [".wav", ".json"]) {
      const local = path.join(cacheDir, k + ext);
      if (fs.existsSync(local)) {
        if (ext === ".wav") report.voicesPresent++;
        continue;
      }
      const f = voices.get(k + ext);
      if (!f) {
        if (ext === ".wav") report.voicesMissing.push(k);
        continue;
      }
      report.bytes += await drive.download(f.id, local);
      if (f.appProperties?.bl_sha256 && sha256File(local) !== f.appProperties.bl_sha256) throw new DriveError(`checksum mismatch for ${f.name}`);
      if (ext === ".wav") report.voicesPulled++;
    }
  }
  const logoFolder = await drive.ensurePath(rootId(), LOGO_FOLDER);
  const logos = await drive.children(logoFolder.id);
  for (const name of ["billionslight-logo-horizontal.png", "billionslight-logo-stacked.png"]) {
    const local = path.join(brandDir, name);
    if (fs.existsSync(local)) continue;
    const f = logos.find((x) => x.name === name);
    if (!f) {
      report.logoMissing.push(name);
      continue;
    }
    report.bytes += await drive.download(f.id, local);
    report.logoPulled++;
  }
  log(`voices: ${report.voicesPulled} pulled, ${report.voicesPresent} already here, ${report.voicesMissing.length} not in Drive${report.voicesMissing.length ? " (placeholders keep the approved timing in draft/preview; final renders will refuse)" : ""}`);
  log(`official logo: ${report.logoPulled} pulled${report.logoMissing.length ? `, missing: ${report.logoMissing.join(", ")}` : ""}`);
  fs.writeFileSync(path.join(root, "out-pull.json"), JSON.stringify(report, null, 2));
  return report;
}

async function shortcut(drive: Drive, parentId: string, target: DriveFile | UploadResult, name: string) {
  const existing = await drive.children(parentId, `name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`);
  return existing[0] ?? drive.createShortcut(parentId, target.id, name);
}

async function push(drive: Drive) {
  const outDir = path.resolve(root, positional[0] ?? "out");
  const job = JSON.parse(fs.readFileSync(path.join(outDir, "job.json"), "utf8"));
  const report = JSON.parse(fs.readFileSync(path.join(outDir, "report.json"), "utf8"));
  const code: string = job.code.code;
  const quality = job.quality as RenderQuality;
  const t0 = Date.now();
  const share = await sharing(drive);
  const results: (UploadResult & { folder: string })[] = [];
  let blocked: string | null = null;
  let version: number | null = null;

  if (report.sensitivity.containsPrivateVoice) {
    const dests = [qualityFolder(code, quality), episodeFolder(code, "Thumbnails"), ...(quality === "final" && job.scope === "full" ? [finalVideosFolder(job.aspect)] : [])];
    for (const d of dests) {
      const r = await privateDestinationOk(drive, d);
      if (!r.ok) {
        blocked = `contains the private narrator voice and ${d.join("/")} is not owner-only (${r.reason})`;
        break;
      }
    }
  }
  const doVideo = report.ok && !blocked && args["report-only"] !== "true";
  if (doVideo) {
    const folderPath = qualityFolder(code, quality);
    const folder = await drive.ensurePath(rootId(), folderPath);
    const items = job.files.filter((f: { kind: string }) => f.kind !== "thumbnail").map((f: { path: string; ext: string; suffix?: string; mimeType: string; kind: string }) => ({ file: path.join(outDir, f.path), ext: f.ext, suffix: f.suffix, mimeType: f.mimeType, kind: f.kind }));
    const g = await uploadVersionedGroup(drive, folder.id, job.base, items, { bl_episode: job.episode, bl_quality: quality, bl_private_voice: String(report.sensitivity.containsPrivateVoice) });
    version = g.version;
    results.push(...g.results.map((r) => ({ ...r, folder: folderPath.join("/") })));
    const thumb = job.files.find((f: { kind: string }) => f.kind === "thumbnail");
    if (thumb) {
      const tf = await drive.ensurePath(rootId(), episodeFolder(code, "Thumbnails"));
      const t = await uploadVersionedGroup(drive, tf.id, job.base, [{ file: path.join(outDir, thumb.path), ext: ".jpg", mimeType: "image/jpeg", kind: "thumbnail" }]);
      results.push(...t.results.map((r) => ({ ...r, folder: episodeFolder(code, "Thumbnails").join("/") })));
    }
    if (quality === "final" && job.scope === "full") {
      const fv = await drive.ensurePath(rootId(), finalVideosFolder(job.aspect));
      const main = g.results[0]!;
      await shortcut(drive, fv.id, main, main.name);
    }
  }

  // render report (always uploaded; contains no audio)
  const uploadSec = +((Date.now() - t0) / 1000).toFixed(1);
  const quota = await drive.storageQuota();
  const full = {
    ...report,
    drive: {
      uploadStatus: blocked ? "blocked-private-voice" : !report.ok ? "skipped-quality-checks-failed" : args["report-only"] === "true" ? "report-only" : "uploaded",
      blockedReason: blocked,
      rootSharing: share,
      version,
      uploadSeconds: uploadSec,
      files: results,
      requests: drive.requests,
      retries: drive.retries,
      storage: quota ? { usedBytes: Number(quota.usage ?? 0), limitBytes: quota.limit ? Number(quota.limit) : null, usedInDriveBytes: Number(quota.usageInDrive ?? 0) } : null,
    },
  };
  const reportsFolder = await drive.ensurePath(rootId(), episodeFolder(code, "Reports"));
  const existing = (await drive.children(reportsFolder.id)).map((f) => f.name);
  const rbase = `BL_${code}_RenderReport`;
  const rname = withVersion(rbase, nextVersion(rbase, existing), ".json");
  const tmp = path.join(os.tmpdir(), rname);
  fs.writeFileSync(tmp, JSON.stringify(full, null, 2));
  const rep = await drive.uploadResumable(tmp, { name: rname, parents: [reportsFolder.id], mimeType: "application/json", appProperties: { bl_kind: "render-report", bl_sha256: sha256File(tmp) } });
  const qc = await drive.ensurePath(rootId(), ["05_Render_Reports", args.benchmark === "true" ? "Benchmarks" : "Quality_Checks"]);
  await shortcut(drive, qc.id, rep, `${rname.replace(/\.json$/, "")}_${job.base}.json`);
  fs.rmSync(tmp, { force: true });
  // the full report (Drive IDs + links) lives only in Drive; public outputs get a sanitized copy
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(sanitizeReport(full), null, 2));

  // public-safe summary: names, sizes, status — no IDs or links
  const lines = [
    "",
    `### Google Drive — ${full.drive.uploadStatus}`,
    "",
    blocked ? `🔒 Video not uploaded: ${blocked}. It is kept as an **encrypted** artifact. Restrict the Drive folders, then re-run.` : "",
    ...results.map((r) => `- \`${r.folder}/${r.name}\` — ${(r.sizeBytes / 1048576).toFixed(1)} MB, ${r.deduplicated ? "already there (not duplicated)" : `uploaded in ${r.seconds}s`}, ${r.verified ? "verified ✔" : "NOT verified"}`),
    `- \`${episodeFolder(code, "Reports").join("/")}/${rname}\` — render report (links inside)`,
    quota ? `- Drive storage: ${(Number(quota.usage ?? 0) / 1e9).toFixed(2)} GB used${quota.limit ? ` of ${(Number(quota.limit) / 1e9).toFixed(0)} GB` : ""}` : "",
    `- Upload time ${uploadSec}s · ${drive.requests} API requests · ${drive.retries} retries`,
    "",
  ].filter((l) => l !== "");
  fs.appendFileSync(path.join(outDir, "summary.md"), "\n" + lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  if (blocked) process.exit(3);
}

async function pushAssets(drive: Drive) {
  if (args.voices === "true") {
    const privateOk = await privateDestinationOk(drive, VOICE_FOLDER);
    const folder = await drive.ensurePath(rootId(), VOICE_FOLDER);
    const existing = await drive.children(folder.id);
    const dir = path.join(root, "public/assets/audio/cache");
    let up = 0;
    let skipped = 0;
    for (const f of fs.readdirSync(dir).filter((n) => n.startsWith("el-") && n.endsWith(".json"))) {
      const meta = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      if (PRIVATE_VOICE_KEYS.includes(meta.voiceKey) && !privateOk.ok) {
        skipped++;
        continue;
      }
      for (const [file, mime] of [[f.replace(/\.json$/, ".wav"), "audio/wav"], [f, "application/json"]] as const) {
        const r = await uploadAssetByContent(drive, folder.id, path.join(dir, file), file, mime, "voice", existing);
        if (!r.deduplicated) up++;
      }
    }
    log(`voices: ${up} file(s) uploaded; ${skipped} private narrator line(s) withheld${skipped ? ` (${privateOk.reason})` : ""}`);
  }
  if (args.logo === "true") {
    const folder = await drive.ensurePath(rootId(), LOGO_FOLDER);
    for (const n of ["billionslight-logo-horizontal.png", "billionslight-logo-stacked.png"]) {
      const f = path.join(root, "public/assets/branding", n);
      if (fs.existsSync(f)) log(`logo ${n}: ${(await uploadAssetByContent(drive, folder.id, f, n, "image/png", "logo")).deduplicated ? "already there" : "uploaded"}`);
    }
  }
}

/** Validation suite run in GitHub Actions after authorization. Uses only non-sensitive test files. */
async function selftest(drive: Drive) {
  const results: { test: string; ok: boolean; detail: string }[] = [];
  const t = (test: string, ok: boolean, detail: string) => {
    results.push({ test, ok, detail });
    log(`${ok ? "✔" : "✖"} ${test}: ${detail}`);
  };
  const c = await check(drive);
  t("drive.file scope", c.scope.ok, c.scope.reason);
  t("authentication + root access", c.ok || !c.scope.ok, c.ok ? "token valid, root folder reachable and writable" : c.scope.ok ? "root folder not reachable — grant it with the picker page" : "skipped (scope check failed)");
  if (!c.ok) return finish(results);
  const created = await init(drive);
  t("folder structure", true, created.length ? `created ${created.length} missing folder(s)` : "already complete");
  const folder = await drive.ensurePath(rootId(), ["05_Render_Reports", "Quality_Checks"]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bl-selftest-"));
  const small = path.join(dir, "selftest.txt");
  fs.writeFileSync(small, `Billionslight Drive self-test (non-sensitive)\nrun ${process.env.GITHUB_RUN_ID ?? "local"} at ${new Date().toISOString()}\n`);
  const up = await uploadVersionedGroup(drive, folder.id, "BL_SelfTest_Upload", [{ file: small, ext: ".txt", mimeType: "text/plain", kind: "selftest" }]);
  t("small file upload", up.results[0]!.verified, `${up.results[0]!.name} verified by checksum`);
  const back = path.join(dir, "back.txt");
  await drive.download(up.results[0]!.id, back);
  t("download", sha256File(back) === sha256File(small), "downloaded copy matches (SHA-256)");
  const again = await uploadVersionedGroup(drive, folder.id, "BL_SelfTest_Upload", [{ file: small, ext: ".txt", mimeType: "text/plain", kind: "selftest" }]);
  t("duplicate prevention", again.results[0]!.deduplicated && again.version === up.version, again.results[0]!.deduplicated ? "same content was recognised; nothing new uploaded" : "a duplicate was created!");
  // failed-upload recovery: a ~1.3 MB file in 256 KiB chunks, the 3rd chunk is dropped once
  const big = path.join(dir, "recovery.bin");
  fs.writeFileSync(big, crypto.createHash("sha256").update("bl").digest().toString("hex").repeat(20000));
  let dropped = false;
  let puts = 0;
  const flaky = new Drive({ clientId: process.env.GDRIVE_CLIENT_ID!, clientSecret: process.env.GDRIVE_CLIENT_SECRET!, refreshToken: process.env.GDRIVE_REFRESH_TOKEN! }, {
    chunkSize: 256 * 1024,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2000))),
    log,
    fetchImpl: async (input, init) => {
      const url = String(input);
      if (init?.method === "PUT" && url.includes("upload_id") && String((init.headers as Record<string, string>)?.["content-range"] ?? "").startsWith("bytes ") && !String((init.headers as Record<string, string>)["content-range"]).startsWith("bytes */")) {
        puts++;
        if (puts === 3 && !dropped) {
          dropped = true;
          throw new TypeError("simulated network failure (self-test)");
        }
      }
      return fetch(input, init);
    },
  });
  const rec = await uploadVersionedGroup(flaky, folder.id, "BL_SelfTest_Recovery", [{ file: big, ext: ".bin", mimeType: "application/octet-stream", kind: "selftest" }]);
  t("failed-upload recovery", dropped && rec.results[0]!.verified, dropped ? `chunk 3 dropped, upload resumed and verified (${flaky.retries} retry)` : "failure was not injected");
  // asset download: the official logo if it has been granted to the app
  const logoFolder = await drive.ensurePath(rootId(), LOGO_FOLDER);
  const logos = await drive.children(logoFolder.id);
  if (logos[0]) {
    const n = await drive.download(logos[0].id, path.join(dir, "logo"));
    t("reusable asset download", n > 1000, `${logos[0].name} (${(n / 1024).toFixed(0)} KB)`);
  } else t("reusable asset download", true, "no granted asset in Official_Logo yet (downloaded the test file instead)");
  // private-media guard: reports whether the real destinations would accept private media
  const guard = await privateDestinationOk(drive, qualityFolder("EP001", "draft"));
  t("private media guard", true, guard.ok ? "destinations are owner-only — private media allowed" : `private media will be withheld: ${guard.reason}`);
  return finish(results);
}

function finish(results: { test: string; ok: boolean; detail: string }[]) {
  const ok = results.every((r) => r.ok);
  const md = ["## Google Drive self-test " + (ok ? "✅" : "❌"), "", "| Test | Result | Detail |", "|---|---|---|", ...results.map((r) => `| ${r.test} | ${r.ok ? "✅" : "❌"} | ${r.detail} |`), ""].join("\n");
  fs.writeFileSync(path.join(root, "selftest-summary.md"), md);
  if (!ok) process.exit(1);
}

async function main() {
  const drive = Drive.fromEnv(process.env, { log });
  if (!["check", "selftest"].includes(cmd ?? "")) await requireScope(drive);
  switch (cmd) {
    case "check": {
      const c = await check(drive);
      if (!c.ok) process.exit(1);
      break;
    }
    case "init":
      await init(drive);
      break;
    case "pull":
      await pull(drive);
      break;
    case "push":
      await push(drive);
      break;
    case "push-assets":
      await pushAssets(drive);
      break;
    case "selftest":
      await selftest(drive);
      break;
    default:
      throw new Error("usage: drive-sync.ts check|init|pull|push|push-assets|selftest");
  }
}

main().catch((e) => {
  console.error(`✖ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
