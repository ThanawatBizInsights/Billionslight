#!/usr/bin/env node
/**
 * Reproducible production manifest for every delivery (owner D2, 2026-12-06). Public-safe: checksums,
 * versions and IDs only — never voice IDs, passphrases, file contents or private file names beyond the
 * delivered artifact names. Written to <out>/production-manifest.json and into the REPORT artifact.
 *
 *   node scripts/cloud/production-manifest.mjs <outDir> [--artifact-id=…] [--artifact-url=…]
 *     [--reports-dir=<dir>] [--started=<unix s>]
 * Uses GITHUB_TOKEN (read-only) to look up the artifact's real expiry date and the run's approvals.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MANIFEST_SCHEMA = "billionslight.production-manifest/1";
const sha256File = (f) => (fs.existsSync(f) ? crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex") : null);
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);
const cmdVersion = (cmd, a) => {
  const r = spawnSync(cmd, a, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.split("\n")[0].trim() : null;
};

/** Per-line approved-audio checksums from the timed episode (cache keys are already public in the timing lock). */
export function audioChecksums(timed, cacheDir) {
  const out = [];
  for (const s of timed?.scenes ?? []) for (const d of s.dialogue ?? []) {
    const a = d.audio ?? {};
    const wav = a.cacheKey ? path.join(cacheDir, `${a.cacheKey}.wav`) : null;
    out.push({ line: d.id, voiceKey: a.voiceKey ?? null, source: a.source ?? null, durationMs: a.durationMs ?? null, cacheKey: a.cacheKey ?? null, sha256: wav ? sha256File(wav) : null });
  }
  return out;
}

const lockVersion = (name) => {
  const lock = readJson(path.join(root, "package-lock.json"));
  return lock?.packages?.[`node_modules/${name}`]?.version ?? null;
};

export async function buildManifest(outDir, opts = {}) {
  const job = readJson(path.join(outDir, "job.json")) ?? {};
  const art = readJson(path.join(outDir, "artifact.json")) ?? {};
  const qc = readJson(path.join(outDir, "report.json"));
  const vault = readJson(path.join(outDir, "vault-used.json"));
  const gate = readJson(path.join(outDir, "approval-gate.json"));
  const timed = job.timedEpisode ? readJson(path.join(outDir, job.timedEpisode)) : null;
  const episodeFile = path.join(root, "src/episodes", `${job.episode}.episode.json`);
  const lockFile = path.join(root, "src/episodes/timing", `${job.episode}.timing.json`);
  const gh = process.env.GITHUB_RUN_ID ? { repository: process.env.GITHUB_REPOSITORY, runId: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT, runUrl: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`, workflow: process.env.GITHUB_WORKFLOW, ref: process.env.GITHUB_REF_NAME } : null;

  // real expiry + approvals from the API (read-only token); null when unavailable — never guessed
  let artifact = { name: art.name ?? null, id: opts.artifactId ? Number(opts.artifactId) : null, url: opts.artifactUrl || null, retentionDays: art.retentionDays ?? null, expiresAt: null, mediaState: art.mediaState ?? null };
  let approvals = null;
  const token = process.env.GITHUB_TOKEN, api = process.env.GITHUB_API_URL ?? "https://api.github.com";
  if (token && gh) {
    const get = async (p) => { try { const r = await fetch(`${api}/repos/${gh.repository}${p}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }); return r.ok ? r.json() : null; } catch { return null; } };
    if (artifact.id) artifact.expiresAt = (await get(`/actions/artifacts/${artifact.id}`))?.expires_at ?? null;
    const ap = await get(`/actions/runs/${gh.runId}/approvals`);
    if (Array.isArray(ap)) approvals = ap.map((a) => ({ state: a.state, reviewer: a.user?.login, environments: (a.environments ?? []).map((e) => e.name), comment: a.comment || undefined }));
  }
  const quality = job.quality;
  const approval = quality === "final"
    ? { required: true, environment: "final-approval", gate: gate ? { ok: gate.ok, reviewers: gate.reviewers } : null, approvals, status: approvals?.some((a) => a.state === "approved") ? "approved-in-github" : "not-recorded" }
    : { required: false, status: "not-required (" + quality + ")" };

  const media = (job.files ?? []).map((f) => ({ kind: f.kind, file: path.basename(f.path), bytes: fs.existsSync(path.join(outDir, f.path)) ? fs.statSync(path.join(outDir, f.path)).size : null, sha256: sha256File(path.join(outDir, f.path)) }));
  const delivered = art.name && fs.existsSync(path.join(outDir, "deliver", art.name)) ? fs.readdirSync(path.join(outDir, "deliver", art.name)).sort().map((f) => ({ file: f, sha256: sha256File(path.join(outDir, "deliver", art.name, f)) })) : [];
  const chrome = (() => {
    const d = path.join(root, "node_modules/.remotion/chrome-headless-shell");
    try { return fs.readdirSync(d, { recursive: true }).find((f) => String(f).endsWith("VERSION")) ? fs.readFileSync(path.join(d, fs.readdirSync(d, { recursive: true }).find((f) => String(f).endsWith("VERSION"))), "utf8").trim() : null; } catch { return null; }
  })();

  return {
    schema: MANIFEST_SCHEMA,
    createdAt: new Date().toISOString(),
    episode: { id: job.episode, code: job.code?.code ?? null, tag: job.code?.tag ?? null, version: art.name ? Number(/_v(\d+)$/.exec(art.name)?.[1] ?? 0) || null : null, approvalStatus: timed?.approval?.status ?? null },
    source: { commit: process.env.GITHUB_SHA ?? cmdVersion("git", ["rev-parse", "HEAD"]), episodeSha256: sha256File(episodeFile), timingLockSha256: sha256File(lockFile), vaultPinSha256: sha256File(path.join(root, "src/cloud/vault-pin.json")) },
    vault: vault ? { commit: vault.commit, version: vault.version, pinned: vault.pinned, format: vault.format, sha256: vault.sha256, archiveSha256: vault.archiveSha256, files: vault.files } : { commit: null, note: "no vault on this run (placeholder voices)" },
    audio: { mode: job.audioMode ?? null, privateVoiceLines: (job.privateVoiceLines ?? []).length, placeholderLines: job.placeholderLines ?? [], lines: audioChecksums(timed, path.join(root, "public/assets/audio/cache")), outro: job.outro ?? null },
    render: { quality, aspect: job.aspect, resolution: job.resolution, scope: job.scope, endBefore: job.endBefore ?? null, segments: job.segments, concurrency: job.resources?.concurrencyRequested ?? null, frames: job.renders?.[0]?.frames ?? null, attempts: job.attempts ?? [], warnings: job.warnings ?? [] },
    environment: { node: process.version, remotion: lockVersion("remotion"), three: lockVersion("three"), react: lockVersion("react"), chromeHeadlessShell: chrome, ffmpeg: cmdVersion("ffmpeg", ["-version"]), runner: job.resources ? { cpus: job.resources.cpus, cpuModel: job.resources.cpuModel, memoryGb: job.resources.totalMemoryGb } : null, renderGl: process.env.RENDER_GL ?? null },
    outputs: { media, delivered },
    quality: qc ? { ok: qc.ok, passed: (qc.checks ?? []).filter((c) => c.ok).length, failed: (qc.checks ?? []).filter((c) => !c.ok).map((c) => c.name ?? c.id), warnings: qc.warnings ?? [] } : null,
    github: gh,
    artifact,
    approval,
    performance: { jobWallSec: job.timing?.jobWallSec ?? null, peakSystemMemoryMb: job.resources?.peakSystemMemoryMb ?? null, peakTempDiskMb: job.resources?.peakTempDiskMb ?? null, workflowWallSec: opts.started ? Math.round(Date.now() / 1000 - Number(opts.started)) : null },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outDir = process.argv[2];
  const args = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
  const m = await buildManifest(outDir, { artifactId: args["artifact-id"], artifactUrl: args["artifact-url"], started: args.started });
  const text = JSON.stringify(m, null, 2);
  // defence in depth: refuse to publish anything that looks like an ElevenLabs voice ID from the environment
  for (const k of ["ELEVENLABS_VOICE_NARRATOR", "ELEVENLABS_VOICE_SUNNY", "ELEVENLABS_VOICE_HOMEOWNER", "ARTIFACT_PASSPHRASE", "ELEVENLABS_API_KEY"]) {
    const v = process.env[k];
    if (v && v.length >= 8 && text.includes(v)) { console.error(`✖ manifest would contain ${k}; not written`); process.exit(3); }
  }
  fs.writeFileSync(path.join(outDir, "production-manifest.json"), text);
  if (args["reports-dir"]) fs.writeFileSync(path.join(args["reports-dir"], `${m.artifact.name ?? "BL"}_ProductionManifest.json`), text);
  console.log(`✔ production manifest: ${m.episode.code ?? m.episode.id} ${m.render.quality} ${m.render.aspect} · source ${String(m.source.commit).slice(0, 7)} · vault ${m.vault.commit ? m.vault.commit.slice(0, 7) : "none"} · expires ${m.artifact.expiresAt ?? "n/a"}`);
}
