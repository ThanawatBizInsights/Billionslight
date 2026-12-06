#!/usr/bin/env node
/**
 * Package a cloud render for delivery as GitHub Actions artifacts (no external storage).
 *
 *   node scripts/cloud/package-artifact.mjs <outDir> --version=<n> [--github-output=<file>]
 *
 * Creates two folders:
 *   <outDir>/deliver/<NAME>/   video, thumbnail, Thai script, subtitles (one copy of each; large files once)
 *   <outDir>/reports/<NAME>_REPORT/   render report JSON, human summary, quality validation (sanitized)
 * NAME = BL_EP002_OnGrid_Basics_TH_9x16_DRAFT_v01 (scene tests add _SCN-<id>, draft main exports _MAIN).
 *
 * Retention (days, owner policy 2026-12-06, D4): test 3 · draft 7 · preview 14 · final 90 · reports 90 ·
 * parallel-render segments 1 (intermediates, deleted with the run's artifacts).
 * The repository is PUBLIC: anyone signed in to GitHub can download artifacts. Media that contains the
 * private (cloned) narrator voice is encrypted with ARTIFACT_PASSPHRASE; without it, the media is withheld.
 */
import fs from "node:fs";
import path from "node:path";
import { encrypt } from "./encrypt-outputs.mjs";
import { sanitizeReport } from "./sanitize.mjs";

export const RETENTION_DAYS = { test: 3, draft: 7, preview: 14, final: 90, reports: 90, segment: 1 };

export function retentionClass(job) {
  if (job.scope && job.scope !== "full" && job.scope !== "main") return "test";
  return job.quality;
}

export const versionName = (base, version) => `${base}_v${String(version).padStart(2, "0")}`;

/** Next version from existing artifact names (expired ones count too, so versions never repeat). */
export function nextArtifactVersion(base, names) {
  const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}_v(\\d{2,})$`);
  let max = 0;
  for (const n of names) {
    const m = re.exec(n);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/** Approved Thai script as Markdown (captions as written; spoken form noted when different). */
export function scriptMarkdown(ep, code) {
  const who = (castId) => (castId ? (ep.cast.find((c) => c.id === castId)?.id ?? castId) : "narrator");
  const names = { sunny: "Sunny", ton: "Ton (ต้น)", narrator: "Narrator" };
  const lines = [`# ${code.code} — ${code.titleTh || ep.title}`, "", code.titleEn ? `*${code.titleEn}*` : "", "", `Episode \`${ep.id}\` · approval: **${ep.approval?.status ?? "draft"}**`, ""];
  for (const s of ep.scenes) {
    if (!s.dialogue?.length) continue;
    lines.push(`## ${s.title ?? s.id}`, "");
    for (const d of s.dialogue) {
      const speaker = names[who(d.castId)] ?? who(d.castId);
      lines.push(`- **${speaker}:** ${d.text}`);
    }
    lines.push("");
  }
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outDir = process.argv[2];
  const args = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
  const job = JSON.parse(fs.readFileSync(path.join(outDir, "job.json"), "utf8"));
  const version = Number(args.version ?? 1);
  const name = versionName(job.base ?? `BL_${job.episode}`, version);
  const deliver = path.join(outDir, "deliver", name);
  const reports = path.join(outDir, "reports", `${name}_REPORT`);
  fs.mkdirSync(deliver, { recursive: true });
  fs.mkdirSync(reports, { recursive: true });
  const cls = retentionClass(job);
  const sensitive = (job.privateVoiceLines ?? []).length > 0;
  const pass = process.env.ARTIFACT_PASSPHRASE ?? "";
  const notes = [];

  // media + script
  let mediaBytes = 0;
  let mediaState = "none";
  for (const f of job.files ?? []) {
    const src = path.join(outDir, f.path);
    const dest = path.join(deliver, `${name}${f.suffix ?? ""}${f.ext}`);
    if (!sensitive) {
      fs.copyFileSync(src, dest);
      mediaState = "plain";
    } else if (pass.length >= 16) {
      fs.writeFileSync(dest + ".blenc", encrypt(fs.readFileSync(src), pass, { context: path.basename(dest) }));
      mediaState = "encrypted";
    } else {
      mediaState = "withheld";
    }
    mediaBytes += fs.statSync(src).size;
  }
  if (sensitive && mediaState === "withheld") notes.push("Media contains the private narrator voice and ARTIFACT_PASSPHRASE is not set — media withheld (reports only).");
  if (sensitive && mediaState === "encrypted") notes.push("Media contains the private narrator voice — encrypted (.blenc). Decrypt: ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file>.blenc");
  if (job.timedEpisode && fs.existsSync(path.join(outDir, job.timedEpisode))) {
    const ep = JSON.parse(fs.readFileSync(path.join(outDir, job.timedEpisode), "utf8"));
    fs.writeFileSync(path.join(deliver, `${name}_Script.md`), scriptMarkdown(ep, job.code ?? { code: job.episode }));
  }

  // reports (sanitized; small)
  for (const [src, dest] of [["report.json", `${name}_RenderReport.json`], ["summary.md", `${name}_Summary.md`]]) {
    const p = path.join(outDir, src);
    if (!fs.existsSync(p)) continue;
    const text = src.endsWith(".json") ? JSON.stringify(sanitizeReport(JSON.parse(fs.readFileSync(p, "utf8"))), null, 2) : sanitizeReport(fs.readFileSync(p, "utf8"));
    fs.writeFileSync(path.join(reports, dest), text);
  }
  if (fs.existsSync(path.join(outDir, "report.json"))) {
    const r = JSON.parse(fs.readFileSync(path.join(outDir, "report.json"), "utf8"));
    fs.writeFileSync(path.join(reports, `${name}_QualityValidation.json`), JSON.stringify({ ok: r.ok, checks: r.checks ?? [], warnings: r.warnings ?? [] }, null, 2));
  }

  const result = { name, reportsName: `${name}_REPORT`, retentionClass: cls, retentionDays: RETENTION_DAYS[cls], reportsRetentionDays: RETENTION_DAYS.reports, mediaState, mediaBytes, notes };
  fs.writeFileSync(path.join(outDir, "artifact.json"), JSON.stringify(result, null, 2));
  if (args["github-output"]) {
    fs.appendFileSync(args["github-output"], Object.entries({ name, reports_name: result.reportsName, retention: result.retentionDays, reports_retention: result.reportsRetentionDays, media: mediaState }).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
  }
  console.log(JSON.stringify(result, null, 2));
}
