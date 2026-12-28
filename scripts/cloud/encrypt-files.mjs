#!/usr/bin/env node
/**
 * Encrypt named files (one name per stdin line) from <srcDir> into <destDir> as <name>.blenc (BLENC2,
 * context = the file name). Used for listening copies of new voice takes; names only, no contents logged.
 *   ARTIFACT_PASSPHRASE=… node scripts/cloud/encrypt-files.mjs <srcDir> <destDir> < names.txt
 */
import fs from "node:fs";
import path from "node:path";
import { encrypt } from "./encrypt-outputs.mjs";

const [src, dest] = process.argv.slice(2);
const pass = process.env.ARTIFACT_PASSPHRASE;
if (!src || !dest || !pass || pass.length < 16) { console.error("usage: ARTIFACT_PASSPHRASE=… encrypt-files.mjs <srcDir> <destDir> < names"); process.exit(2); }
const names = fs.readFileSync(0, "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
fs.mkdirSync(dest, { recursive: true });
for (const n of names) {
  const base = path.basename(n);
  fs.writeFileSync(path.join(dest, `${base}.blenc`), encrypt(fs.readFileSync(path.join(src, base)), pass, { context: base }));
}
console.log(`${names.length} file(s) encrypted (BLENC2)`);
