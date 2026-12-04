#!/usr/bin/env node
/** Decrypt a .blenc artifact file: ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file.blenc> [dest] */
import fs from "node:fs";
import { decrypt } from "./encrypt-outputs.mjs";

const [file, dest] = process.argv.slice(2);
const pass = process.env.ARTIFACT_PASSPHRASE;
if (!file || !pass) {
  console.error("usage: ARTIFACT_PASSPHRASE=… node scripts/cloud/decrypt-output.mjs <file.blenc> [dest]");
  process.exit(1);
}
const out = dest ?? file.replace(/\.blenc$/, "");
fs.writeFileSync(out, decrypt(fs.readFileSync(file), pass));
console.log(`decrypted → ${out}`);
