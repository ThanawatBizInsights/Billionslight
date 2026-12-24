#!/usr/bin/env node
/**
 * GitHub Actions usage for the production dashboard (owner D1, 2026-12-07): job-minutes per workflow
 * (sum of job durations; GitHub bills public repositories $0 on standard runners), run counts and
 * results, and artifact storage (live vs expired). Read-only REST calls.
 *
 *   GITHUB_TOKEN=… node scripts/cloud/actions-usage.mjs [--repo=owner/name] [--days=7] [--json]
 *   node scripts/cloud/actions-usage.mjs --gh      (use the authenticated `gh` CLI, e.g. in a Claude session)
 */
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => { const [k, ...v] = a.slice(2).split("="); return [k, v.length ? v.join("=") : "true"]; }));
const repo = args.repo ?? process.env.GITHUB_REPOSITORY ?? "ThanawatBizInsights/Billionslight";
const days = Number(args.days ?? 7);
import { spawnSync } from "node:child_process";
const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
const viaGh = args.gh === "true";
if (!token && !viaGh) { console.error("✖ GITHUB_TOKEN is required (or --gh)"); process.exit(2); }
const api = (p) => viaGh ? Promise.resolve().then(() => { const r = spawnSync("gh", ["api", p], { encoding: "utf8", maxBuffer: 64 << 20 }); if (r.status !== 0) throw new Error(`${p}: ${r.stderr.trim()}`); return JSON.parse(r.stdout); }) : fetch(`https://api.github.com${p}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }).then((r) => { if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return r.json(); });

async function all(p, key) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const j = await api(`${p}${p.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    out.push(...j[key]);
    if (j[key].length < 100) break;
  }
  return out;
}

const since = new Date(Date.now() - days * 864e5);
const runs = (await all(`/repos/${repo}/actions/runs?created=>=${since.toISOString().slice(0, 10)}`, "workflow_runs")).filter((r) => new Date(r.created_at) >= since);
const byWf = {};
for (const r of runs) {
  const jobs = await all(`/repos/${repo}/actions/runs/${r.id}/jobs?filter=all`, "jobs");
  const sec = jobs.filter((j) => j.started_at && j.completed_at && j.conclusion !== "skipped").reduce((s, j) => s + (new Date(j.completed_at) - new Date(j.started_at)) / 1000, 0);
  const w = (byWf[r.name] ??= { runs: 0, success: 0, failure: 0, other: 0, jobMinutes: 0 });
  w.runs++;
  w[r.conclusion === "success" ? "success" : r.conclusion === "failure" ? "failure" : "other"]++;
  w.jobMinutes += sec / 60;
}
const arts = await all(`/repos/${repo}/actions/artifacts`, "artifacts");
const live = arts.filter((a) => !a.expired);
const storage = { liveArtifacts: live.length, liveMb: +(live.reduce((s, a) => s + a.size_in_bytes, 0) / 1048576).toFixed(1), expiredArtifacts: arts.length - live.length, nextExpiry: live.map((a) => a.expires_at).sort()[0] ?? null };
for (const w of Object.values(byWf)) w.jobMinutes = +w.jobMinutes.toFixed(1);
const total = +Object.values(byWf).reduce((s, w) => s + w.jobMinutes, 0).toFixed(1);
const report = { repo, days, since: since.toISOString(), totalJobMinutes: total, costUsd: 0, note: "public repository, standard GitHub-hosted runners: no charge", workflows: byWf, storage };
if (args.json) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Actions usage, last ${days} days (${repo}) — ${total} job-minutes, $0 (public repo, standard runners)`);
  for (const [n, w] of Object.entries(byWf)) console.log(`  ${n.padEnd(36)} ${String(w.runs).padStart(3)} runs  ${String(w.jobMinutes).padStart(7)} min  ✔${w.success} ✖${w.failure} ·${w.other}`);
  console.log(`Artifacts: ${storage.liveArtifacts} live (${storage.liveMb} MB), ${storage.expiredArtifacts} expired; next expiry ${storage.nextExpiry}`);
}
