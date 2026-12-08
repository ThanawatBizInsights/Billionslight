#!/usr/bin/env node
/**
 * Verify that a deployment environment really pauses for a human (owner D1, 2026-12-06).
 * Runs in GitHub Actions BEFORE the gated job; fails closed when the environment has no required
 * reviewer, when "prevent self-review" would stop the solo owner from approving his own run, or
 * when the setting cannot be read.
 *
 *   GITHUB_TOKEN=… node scripts/cloud/check-approval-gate.mjs [--environment=final-approval] [--report-only]
 */
import fs from "node:fs";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)).map(([k, v]) => [k, v ?? "true"]));
const env = args.environment ?? "final-approval";
const repo = process.env.GITHUB_REPOSITORY;
const api = process.env.GITHUB_API_URL ?? "https://api.github.com";

export function evaluateGate(data) {
  const problems = [];
  if (!data || data.status === "404") return { ok: false, reviewers: [], problems: [`environment "${env}" does not exist`] };
  const rule = (data.protection_rules ?? []).find((r) => r.type === "required_reviewers");
  const reviewers = (rule?.reviewers ?? []).map((r) => r.reviewer?.login ?? r.reviewer?.name ?? r.type);
  if (!rule || !reviewers.length) problems.push("no required reviewer — the gate would not pause");
  if (rule?.prevent_self_review) problems.push("“Prevent self-review” is on — the owner could not approve his own run");
  if (data.can_admins_bypass) problems.push("note: administrators can bypass (allowed for a solo owner; never used by Claude)");
  const blocking = problems.filter((p) => !p.startsWith("note:"));
  return { ok: blocking.length === 0, reviewers, waitTimer: (data.protection_rules ?? []).find((r) => r.type === "wait_timer")?.wait_timer ?? 0, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let data = null, readError = null;
  try {
    const res = await fetch(`${api}/repos/${repo}/environments/${encodeURIComponent(env)}`, { headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" } });
    data = res.status === 404 ? { status: "404" } : res.ok ? await res.json() : null;
    if (!res.ok && res.status !== 404) readError = `HTTP ${res.status}`;
  } catch (e) { readError = String(e); }
  const result = readError ? { ok: false, reviewers: [], problems: [`could not read the environment (${readError})`] } : evaluateGate(data);
  const line = result.ok ? `✔ ${env}: pauses for ${result.reviewers.join(", ")}` : `✖ ${env}: ${result.problems.join("; ")}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Approval gate\n${line}\n\nSettings → Environments → ${env} → Required reviewers.\n`);
  if (args.out) fs.writeFileSync(args.out, JSON.stringify({ environment: env, checkedAt: new Date().toISOString(), ...result }, null, 2));
  if (!result.ok && args["report-only"] !== "true") {
    console.log(`::error::${env} is not configured to pause for the owner — refusing to continue. ${result.problems.join("; ")}`);
    process.exit(1);
  }
}
