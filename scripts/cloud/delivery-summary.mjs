#!/usr/bin/env node
/**
 * Delivery summary for the GitHub job summary and the reports artifact.
 *   node scripts/cloud/delivery-summary.mjs <outDir> --artifact-url=… --reports-url=… --started=<epoch s>
 * Uses GITHUB_SERVER_URL / GITHUB_REPOSITORY / GITHUB_RUN_ID. Prints Markdown; writes <outDir>/delivery.json.
 */
import fs from "node:fs";
import path from "node:path";

const outDir = process.argv[2];
const args = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
const read = (f) => (fs.existsSync(path.join(outDir, f)) ? JSON.parse(fs.readFileSync(path.join(outDir, f), "utf8")) : null);
const job = read("job.json") ?? {};
const report = read("report.json") ?? {};
const art = read("artifact.json") ?? {};
const man = read("production-manifest.json");
const runUrl = `${process.env.GITHUB_SERVER_URL ?? "https://github.com"}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
const now = Date.now();
const expires = (days) => (days ? new Date(now + days * 86400000).toISOString().slice(0, 10) : "–");
const minutes = args.started ? Math.ceil((now / 1000 - Number(args.started)) / 60) : null;
const video = (job.files ?? []).find((f) => f.kind === "video");
const videoBytes = video && fs.existsSync(path.join(outDir, video.path)) ? fs.statSync(path.join(outDir, video.path)).size : null;
const d = {
  episode: job.code?.code ?? job.episode,
  internalId: job.episode,
  quality: job.quality,
  aspect: job.aspect,
  scope: job.scope,
  runUrl,
  // real expiry from the GitHub API (production manifest) when available; otherwise computed from the retention
  artifact: { name: art.name, url: args["artifact-url"] || null, retentionDays: art.retentionDays, expires: man?.artifact?.expiresAt ? man.artifact.expiresAt.slice(0, 10) : expires(art.retentionDays), expiresVerified: Boolean(man?.artifact?.expiresAt), media: art.mediaState },
  sourceCommit: man?.source?.commit ?? process.env.GITHUB_SHA ?? null,
  vaultCommit: man?.vault?.commit ?? null,
  reports: { name: art.reportsName, url: args["reports-url"] || null, retentionDays: art.reportsRetentionDays, expires: expires(art.reportsRetentionDays) },
  durationSec: report.render?.durationSec ?? null,
  fileSizeMb: videoBytes ? +(videoBytes / 1048576).toFixed(1) : null,
  renderSec: report.timing?.renderSec ?? null,
  jobWallSec: report.timing?.jobWallSec ?? job.timing?.jobWallSec ?? null,
  peakMemoryMb: job.resources?.peakSystemMemoryMb ?? null,
  actionsMinutes: minutes,
  qualityChecks: report.ok === undefined ? "not run" : report.ok ? "passed" : "FAILED",
  warnings: [...(report.warnings ?? job.warnings ?? []), ...(art.notes ?? [])],
};
fs.writeFileSync(path.join(outDir, "delivery.json"), JSON.stringify(d, null, 2));
const md = [
  `## 📦 Download — ${d.episode} · ${String(d.quality).toUpperCase()} · ${d.aspect}`,
  "",
  "| | |",
  "|---|---|",
  `| Episode | ${d.episode} (\`${d.internalId}\`)${d.scope && d.scope !== "full" ? ` · ${d.scope === "main" ? "main video" : `scene \`${d.scope}\``}` : ""} |`,
  `| Video artifact | ${d.artifact.url ? `[**${d.artifact.name}**](${d.artifact.url})` : `**${d.artifact.name}** (see Artifacts below)`} — ${d.artifact.media === "encrypted" ? "🔒 encrypted" : d.artifact.media === "withheld" ? "🔒 media withheld" : "MP4 + thumbnail + script + subtitles"} |`,
  `| Expires | **${d.artifact.expires}** (${d.artifact.retentionDays} days${d.artifact.expiresVerified ? ", from GitHub" : ", computed"}) — download and archive before then |`,
  `| Source · vault | \`${String(d.sourceCommit ?? "–").slice(0, 7)}\` · ${d.vaultCommit ? `\`${d.vaultCommit.slice(0, 7)}\` (pinned)` : "no vault"} |`,
  `| Reports artifact | ${d.reports.url ? `[${d.reports.name}](${d.reports.url})` : d.reports.name} — expires ${d.reports.expires} (${d.reports.retentionDays} days) |`,
  `| Duration | ${d.durationSec ?? "–"} s |`,
  `| File size | ${d.fileSizeMb ?? "–"} MB |`,
  `| Render time | ${d.renderSec !== null ? (+d.renderSec).toFixed(0) : "–"} s (render job ${d.jobWallSec ?? "–"} s) |`,
  `| Peak memory | ${d.peakMemoryMb ?? "–"} MB |`,
  `| Actions minutes | ≈ ${d.actionsMinutes ?? "–"} (standard runners are free for public repositories) |`,
  `| Quality checks | ${d.qualityChecks === "passed" ? "✅ passed" : d.qualityChecks} |`,
  `| Run | ${runUrl} |`,
  "",
  ...(d.warnings.length ? ["**Warnings**", "", ...d.warnings.map((w) => `- ${w}`), ""] : []),
  "Artifacts are temporary delivery, not storage: they are deleted automatically on the expiry date.",
  "",
].join("\n");
console.log(md);
