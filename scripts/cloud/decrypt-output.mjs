#!/usr/bin/env node
/**
 * Decrypt a .blenc artifact file (BLENC2, or legacy BLENC1):
 *   ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file.blenc> [dest]
 *   node scripts/cloud/decrypt-output.mjs <file.blenc> [dest] --passphrase-file=.secrets/ARTIFACT_PASSPHRASE.txt
 * BLENC2 files carry their original file name (authenticated); it is shown and used when no dest is given.
 */
import fs from "node:fs";
import path from "node:path";
import { decrypt, inspect } from "./encrypt-outputs.mjs";

const pos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const pf = process.argv.find((a) => a.startsWith("--passphrase-file="))?.split("=").slice(1).join("=");
const [file, dest] = pos;
const pass = pf ? fs.readFileSync(pf, "utf8").trim() : process.env.ARTIFACT_PASSPHRASE;
if (!file || !pass) {
  console.error("usage: ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file.blenc> [dest] [--passphrase-file=<f>]");
  process.exit(1);
}
const buf = fs.readFileSync(file);
const info = inspect(buf);
const out = dest ?? (info.context ? path.join(path.dirname(file), path.basename(info.context)) : file.replace(/\.blenc$/, ""));
fs.writeFileSync(out, decrypt(buf, pass));
console.log(`decrypted (${info.format}${info.context ? `, original name ${info.context}` : ""}) → ${out}`);
