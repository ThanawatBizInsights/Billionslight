#!/usr/bin/env node
/**
 * Encrypt render outputs for a GitHub artifact (the repository is public, so
 * artifacts are downloadable by any GitHub user). AES-256-GCM, key from
 * scrypt(ARTIFACT_PASSPHRASE). Renders WITHOUT private voice audio may be
 * attached in plain form with --plain-if-safe.
 *
 *   node scripts/cloud/encrypt-outputs.mjs <outDir> <destDir> [--plain-if-safe]
 *   node scripts/cloud/decrypt-output.mjs <file.blenc> [dest]   (passphrase from ARTIFACT_PASSPHRASE)
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sanitizeReport } from "./sanitize.mjs";

export const MAGIC = Buffer.from("BLENC1");
export function encrypt(buf, pass) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
export function decrypt(buf, pass) {
  if (!buf.subarray(0, 6).equals(MAGIC)) throw new Error("not a Billionslight encrypted file");
  const salt = buf.subarray(6, 22), iv = buf.subarray(22, 34), tag = buf.subarray(34, 50);
  const key = crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const d = crypto.createDecipheriv("aes-256-gcm", key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(buf.subarray(50)), d.final()]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [outDir, dest] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const plainIfSafe = process.argv.includes("--plain-if-safe");
  const jobFile = path.join(outDir, "job.json");
  const job = fs.existsSync(jobFile) ? JSON.parse(fs.readFileSync(jobFile, "utf8")) : { files: [], privateVoiceLines: [] };
  const sensitive = (job.privateVoiceLines ?? []).length > 0;
  fs.mkdirSync(dest, { recursive: true });
  const reportFiles = ["report.json", "summary.md"].filter((f) => fs.existsSync(path.join(outDir, f)));
  // reports in public artifacts are always sanitized (no Drive IDs or links)
  for (const f of reportFiles) {
    const src = path.join(outDir, f);
    const text = f.endsWith(".json") ? JSON.stringify(sanitizeReport(JSON.parse(fs.readFileSync(src, "utf8"))), null, 2) : sanitizeReport(fs.readFileSync(src, "utf8"));
    fs.writeFileSync(path.join(dest, f), text);
  }
  const media = (job.files ?? []).map((f) => f.path);
  if (!media.length) {
    console.log("no media to attach (render did not produce output); reports only");
    process.exit(0);
  }
  if (!sensitive && plainIfSafe) {
    for (const f of media) fs.copyFileSync(path.join(outDir, f), path.join(dest, path.basename(f)));
    console.log(`no private voice audio → ${media.length} file(s) attached unencrypted`);
  } else {
    const pass = process.env.ARTIFACT_PASSPHRASE;
    if (!pass || pass.length < 16) {
      console.error("✖ ARTIFACT_PASSPHRASE secret missing or shorter than 16 characters — media NOT attached (reports only).");
      process.exit(sensitive ? 4 : 0);
    }
    for (const f of media) fs.writeFileSync(path.join(dest, path.basename(f) + ".blenc"), encrypt(fs.readFileSync(path.join(outDir, f)), pass));
    console.log(`${media.length} file(s) encrypted (AES-256-GCM)${sensitive ? " — contains the private narrator voice" : ""}`);
  }
}
