#!/usr/bin/env node
/**
 * Restore the PINNED encrypted asset vault (Phase 6 Stage B): fetches exactly the asset-vault commit in
 * src/cloud/vault-pin.json (or an explicit --commit=<40-hex> for vault-check), checks the blob's SHA-256
 * against the pin AND vault.json, decrypts (BLENC2 or legacy BLENC1), verifies every file and writes
 * <out>/vault-used.json (commit, version, sha256, format — no file names, no contents).
 *
 *   ARTIFACT_PASSPHRASE=… node scripts/cloud/vault-fetch.mjs [--commit=<sha>] [--verify-only] [--out=out]
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)).map(([k, v]) => [k, v ?? "true"]));
const pin = JSON.parse(fs.readFileSync(path.join(root, "src/cloud/vault-pin.json"), "utf8"));
const commit = args.commit && args.commit !== "pinned" ? args.commit : pin.commit;
const fail = (m, c = 1) => { console.error(`✖ ${m}`); if (process.env.GITHUB_ACTIONS) console.log(`::error::${m}`); process.exit(c); };
if (!/^[0-9a-f]{40}$/.test(commit)) fail("vault commit must be a full 40-character SHA", 2);
const git = (...a) => {
  const r = spawnSync("git", a, { cwd: root, maxBuffer: 512 * 1024 * 1024 });
  if (r.status !== 0) fail(`git ${a[0]} failed: ${r.stderr.toString().trim().split("\n").pop()}`);
  return r.stdout;
};
git("fetch", "--no-tags", "--depth=1", "origin", commit);
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), "vault-"));
try {
  const blobFile = path.join(tmp, "assets.blenc"), manFile = path.join(tmp, "vault.json");
  fs.writeFileSync(blobFile, git("show", `${commit}:vault/assets.blenc`));
  fs.writeFileSync(manFile, git("show", `${commit}:vault/vault.json`));
  const sha = crypto.createHash("sha256").update(fs.readFileSync(blobFile)).digest("hex");
  const pinned = commit === pin.commit;
  if (pinned && sha !== pin.sha256) fail(`vault blob at the pinned commit does not match src/cloud/vault-pin.json (got ${sha.slice(0, 12)}…)`, 5);
  const r = spawnSync("node", ["scripts/cloud/vault.mjs", "unpack", `--in=${blobFile}`, `--manifest=${manFile}`, ...(args["verify-only"] === "true" ? ["--verify-only"] : [])], { cwd: root, stdio: "inherit" });
  if (r.status !== 0) fail("vault decrypt / checksum verification failed", r.status ?? 1);
  const man = JSON.parse(fs.readFileSync(manFile, "utf8"));
  const used = { commit, pinned, version: pinned ? pin.version : null, format: man.format, kdf: man.kdf ?? { name: "scrypt", logN: 15, r: 8, p: 1 }, sha256: sha, archiveSha256: man.archiveSha256 ?? null, files: man.files, verifiedAt: new Date().toISOString() };
  const out = path.resolve(root, args.out ?? "out");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "vault-used.json"), JSON.stringify(used, null, 2));
  console.log(`✔ vault ${pinned ? `v${pin.version} (pinned)` : "(explicit commit)"} ${commit.slice(0, 7)} · ${man.format} · sha256 ${sha.slice(0, 12)}…`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
