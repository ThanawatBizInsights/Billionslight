#!/usr/bin/env node
/**
 * Encrypted asset vault (owner decision, 2026-11-30): the repository stays PUBLIC, and the
 * private production assets a fresh GitHub runner needs travel as ONE encrypted file on the
 * orphan branch `asset-vault`:
 *   - the approved voice cache (incl. the owner's cloned narrator voice),
 *   - the owner's branded outro (9:16 original + 16:9 recomposition) and its Sunny voice take,
 *   - the official logo PNGs and the owner's building photo crop (licence plates censored),
 *   - the owner's episode thumbnails (public/assets/thumbnails/<episodeId>_<9x16|16x9>.jpg).
 *
 * Format: BLENC2 since vault v5 (AES-256-GCM, scrypt N=2^17 key from ARTIFACT_PASSPHRASE, header + context
 * "billionslight-vault" authenticated — scripts/cloud/encrypt-outputs.mjs); v1–v4 are BLENC1 and still unpack
 * around a BLVAULT1 archive: magic + uint32 header length + JSON header {files:[{path,size,sha256}]}
 * + file bodies. Every file is checksum-verified on unpack. Paths are restricted to public/assets/.
 * The plain `vault.json` beside it holds only the blob's size, SHA-256 and file count (no names).
 *
 *   ARTIFACT_PASSPHRASE=… node scripts/cloud/vault.mjs pack --out=<dir>        (or --passphrase-file=<f>)
 *   ARTIFACT_PASSPHRASE=… node scripts/cloud/vault.mjs unpack --in=<assets.blenc> [--manifest=<vault.json>] [--verify-only]
 *
 * Output never contains file contents, the passphrase or voice IDs — only counts and sizes.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decrypt, encrypt, inspect } from "./encrypt-outputs.mjs";

/** Context label authenticated inside every BLENC2 vault blob (a different encrypted file is refused). */
export const VAULT_CONTEXT = "billionslight-vault";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const VAULT_MAGIC = Buffer.from("BLVAULT1");

/** What goes into the vault (repo-relative). Directories are taken whole (non-recursive). */
export const VAULT_CONTENTS = [
  "public/assets/audio/cache/",
  "public/assets/thumbnails/",
  "public/assets/brand/billionslight-outro-9x16.mp4",
  "public/assets/brand/billionslight-outro-16x9.mp4",
  "public/assets/brand/outro-sunny-voice.wav",
  "public/assets/brand/building-sign-crop.jpg",
  "public/assets/branding/billionslight-logo-horizontal.png",
  "public/assets/branding/billionslight-logo-stacked.png",
];

const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");

/** Only plain relative paths under public/assets/ (no traversal, no hidden segments). */
export function safeVaultPath(p) {
  return typeof p === "string" && /^public\/assets\/[A-Za-z0-9._/-]+$/.test(p) && !p.split("/").some((s) => s === ".." || s === "." || s === "" || s.startsWith("."));
}

/** entries: [{ path, data: Buffer }] → archive Buffer. */
export function packArchive(entries) {
  const files = entries.map((e) => {
    if (!safeVaultPath(e.path)) throw new Error(`unsafe vault path: ${e.path}`);
    return { path: e.path, size: e.data.length, sha256: sha256(e.data) };
  });
  const header = Buffer.from(JSON.stringify({ version: 1, files }));
  const len = Buffer.alloc(4);
  len.writeUInt32BE(header.length);
  return Buffer.concat([VAULT_MAGIC, len, header, ...entries.map((e) => e.data)]);
}

/** archive Buffer → [{ path, data }], every file checksum-verified. Throws on any mismatch. */
export function unpackArchive(buf) {
  if (!buf.subarray(0, 8).equals(VAULT_MAGIC)) throw new Error("not a Billionslight vault archive");
  const hl = buf.readUInt32BE(8);
  const { files } = JSON.parse(buf.subarray(12, 12 + hl).toString("utf8"));
  let off = 12 + hl;
  const out = files.map((f) => {
    if (!safeVaultPath(f.path)) throw new Error(`unsafe vault path: ${f.path}`);
    const data = buf.subarray(off, off + f.size);
    off += f.size;
    if (data.length !== f.size || sha256(data) !== f.sha256) throw new Error(`checksum mismatch: ${f.path}`);
    return { path: f.path, data };
  });
  if (off !== buf.length) throw new Error("vault archive has trailing bytes");
  return out;
}

export function collectEntries(base = root, contents = VAULT_CONTENTS) {
  const entries = [];
  for (const item of contents) {
    const abs = path.join(base, item);
    if (item.endsWith("/")) {
      if (!fs.existsSync(abs)) continue;
      for (const f of fs.readdirSync(abs).sort()) {
        const p = path.join(abs, f);
        if (fs.statSync(p).isFile() && !f.startsWith(".")) entries.push({ path: item + f, data: fs.readFileSync(p) });
      }
    } else {
      if (!fs.existsSync(abs)) throw new Error(`missing vault file: ${item}`);
      entries.push({ path: item, data: fs.readFileSync(abs) });
    }
  }
  return entries;
}

function passphrase(args) {
  const p = args["passphrase-file"] ? fs.readFileSync(args["passphrase-file"], "utf8").trim() : process.env.ARTIFACT_PASSPHRASE;
  if (!p || p.length < 16) {
    console.error("✖ ARTIFACT_PASSPHRASE is missing or shorter than 16 characters.");
    process.exit(3);
  }
  return p;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = Object.fromEntries(rest.map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)).map(([k, v]) => [k, v ?? "true"]));
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
  if (cmd === "pack") {
    const entries = collectEntries();
    const blob = encrypt(packArchive(entries), passphrase(args), { context: VAULT_CONTEXT });
    const dir = path.resolve(args.out ?? "vault");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "assets.blenc"), blob);
    const archive = packArchive(entries);
    const manifest = { format: "BLENC2+BLVAULT1", kdf: inspect(blob).kdf, files: entries.length, archiveSha256: sha256(archive), contentBytes: entries.reduce((s, e) => s + e.data.length, 0), bytes: blob.length, sha256: sha256(blob), packedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(dir, "vault.json"), JSON.stringify(manifest, null, 2) + "\n");
    console.log(`✔ vault packed: ${entries.length} files, ${mb(manifest.contentBytes)} → ${mb(blob.length)} encrypted`);
  } else if (cmd === "unpack") {
    const blob = fs.readFileSync(args.in ?? "assets.blenc");
    if (args.manifest) {
      const m = JSON.parse(fs.readFileSync(args.manifest, "utf8"));
      if (m.sha256 !== sha256(blob) || m.bytes !== blob.length) {
        console.error("✖ vault blob does not match vault.json (size / SHA-256) — incomplete or tampered download.");
        process.exit(5);
      }
    }
    let entries;
    try {
      entries = unpackArchive(decrypt(blob, passphrase(args), { expectContext: VAULT_CONTEXT }));
    } catch (e) {
      console.error(`✖ vault could not be decrypted or verified: ${/auth|unable to authenticate/i.test(String(e)) ? "wrong ARTIFACT_PASSPHRASE (authentication failed)" : e.message}`);
      process.exit(4);
    }
    const total = entries.reduce((s, e) => s + e.data.length, 0);
    const voices = entries.filter((e) => e.path.startsWith("public/assets/audio/cache/") && e.path.endsWith(".wav")).length;
    if (args["verify-only"] !== "true") {
      for (const e of entries) {
        const abs = path.join(root, e.path);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, e.data, { mode: 0o600 });
      }
    }
    console.log(`✔ vault (${inspect(blob).format}) ${args["verify-only"] === "true" ? "verified (decrypt + checksums, nothing written)" : "restored"}: ${entries.length} files, ${mb(total)}, ${voices} cached voice takes, ${entries.length - voices - entries.filter((e) => e.path.endsWith(".json")).length} other assets`);
  } else if (cmd === "rewrap") {
    // Re-encrypt an existing vault blob in the current format WITHOUT changing its contents:
    // decrypt (any format) → verify every checksum → encrypt BLENC2 → decrypt again and compare.
    const inBlob = fs.readFileSync(args.in);
    if (args.manifest) {
      const m = JSON.parse(fs.readFileSync(args.manifest, "utf8"));
      if (m.sha256 !== sha256(inBlob)) { console.error("✖ input blob does not match its vault.json"); process.exit(5); }
    }
    const pass = passphrase(args);
    const archive = decrypt(inBlob, pass);
    const entries = unpackArchive(archive);
    const blob = encrypt(archive, pass, { context: VAULT_CONTEXT });
    const back = decrypt(blob, pass, { expectContext: VAULT_CONTEXT });
    if (!back.equals(archive)) { console.error("✖ round-trip mismatch"); process.exit(6); }
    const dir = path.resolve(args.out ?? "vault");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "assets.blenc"), blob);
    const manifest = { format: "BLENC2+BLVAULT1", kdf: inspect(blob).kdf, files: entries.length, contentBytes: entries.reduce((s, e) => s + e.data.length, 0), archiveSha256: sha256(archive), bytes: blob.length, sha256: sha256(blob), rewrappedFrom: { format: inspect(inBlob).format, sha256: sha256(inBlob) }, packedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(dir, "vault.json"), JSON.stringify(manifest, null, 2) + "\n");
    console.log(`✔ vault re-wrapped ${inspect(inBlob).format} → BLENC2: ${entries.length} files, identical archive (sha256 ${manifest.archiveSha256.slice(0, 12)}…), every checksum verified`);
  } else {
    console.error("usage: vault.mjs pack --out=<dir> | unpack --in=<assets.blenc> [--manifest=<vault.json>] [--verify-only]");
    process.exit(2);
  }
}
