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

export const MAGIC = Buffer.from("BLENC1"); // legacy: read-only (scrypt N=2^15, no AAD)
export const MAGIC2 = Buffer.from("BLENC2");
/**
 * BLENC2 (Phase 6, 2026-12-06) — written by every new pack/artifact:
 *   "BLENC2" | logN u8 | r u8 | p u8 | salt 16 | iv 12 | tag 16 | ctxLen u16 | context (utf8) | ciphertext
 * AES-256-GCM; key = scrypt(passphrase, salt, N=2^logN, r, p). The whole header (KDF parameters and
 * the context label, e.g. "billionslight-vault" or the artifact file name) is authenticated as AAD,
 * so parameters cannot be downgraded and a file cannot be passed off as a different one.
 * BLENC1 files (vault v1–v4, artifacts delivered before 2026-12-06) still decrypt unchanged.
 */
export const KDF_V2 = { logN: 17, r: 8, p: 1 };
const KDF_V1 = { logN: 15, r: 8, p: 1 };
const deriveKey = (pass, salt, k) => crypto.scryptSync(pass, salt, 32, { N: 1 << k.logN, r: k.r, p: k.p, maxmem: 2 * 128 * (1 << k.logN) * k.r + 1048576 });

export function encrypt(buf, pass, { context = "" } = {}) {
  const k = KDF_V2;
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const ctx = Buffer.from(String(context), "utf8");
  if (ctx.length > 1024) throw new Error("context label too long");
  const head = Buffer.concat([MAGIC2, Buffer.from([k.logN, k.r, k.p]), salt, iv]);
  const ctxLen = Buffer.alloc(2);
  ctxLen.writeUInt16BE(ctx.length);
  const c = crypto.createCipheriv("aes-256-gcm", deriveKey(pass, salt, k), iv);
  c.setAAD(Buffer.concat([head, ctxLen, ctx]));
  const body = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([head, c.getAuthTag(), ctxLen, ctx, body]);
}

/** Header info without decrypting (format, KDF parameters, context label). */
export function inspect(buf) {
  if (buf.subarray(0, 6).equals(MAGIC)) return { format: "BLENC1", kdf: { name: "scrypt", ...KDF_V1 }, context: null };
  if (!buf.subarray(0, 6).equals(MAGIC2)) throw new Error("not a Billionslight encrypted file");
  const ctxLen = buf.readUInt16BE(53);
  return { format: "BLENC2", kdf: { name: "scrypt", logN: buf[6], r: buf[7], p: buf[8] }, context: buf.subarray(55, 55 + ctxLen).toString("utf8") };
}

/** Decrypt BLENC2 (or legacy BLENC1). With `expectContext`, a BLENC2 file must carry that label. */
export function decrypt(buf, pass, { expectContext } = {}) {
  if (buf.subarray(0, 6).equals(MAGIC)) {
    const salt = buf.subarray(6, 22), iv = buf.subarray(22, 34), tag = buf.subarray(34, 50);
    const d = crypto.createDecipheriv("aes-256-gcm", deriveKey(pass, salt, KDF_V1), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(buf.subarray(50)), d.final()]);
  }
  if (!buf.subarray(0, 6).equals(MAGIC2)) throw new Error("not a Billionslight encrypted file");
  const k = { logN: buf[6], r: buf[7], p: buf[8] };
  if (k.logN < 15 || k.logN > 22 || k.r < 1 || k.r > 32 || k.p < 1 || k.p > 4) throw new Error("unsupported KDF parameters");
  const salt = buf.subarray(9, 25), iv = buf.subarray(25, 37), tag = buf.subarray(37, 53);
  const ctxLen = buf.readUInt16BE(53);
  const ctx = buf.subarray(55, 55 + ctxLen);
  if (expectContext !== undefined && ctx.toString("utf8") !== expectContext) throw new Error(`wrong file: expected "${expectContext}", found "${ctx.toString("utf8")}"`);
  const d = crypto.createDecipheriv("aes-256-gcm", deriveKey(pass, salt, k), iv);
  d.setAAD(Buffer.concat([buf.subarray(0, 37), buf.subarray(53, 55 + ctxLen)]));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(buf.subarray(55 + ctxLen)), d.final()]);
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
    for (const f of media) fs.writeFileSync(path.join(dest, path.basename(f) + ".blenc"), encrypt(fs.readFileSync(path.join(outDir, f)), pass, { context: path.basename(f) }));
    console.log(`${media.length} file(s) encrypted (BLENC2, AES-256-GCM)${sensitive ? " — contains the private narrator voice" : ""}`);
  }
}
