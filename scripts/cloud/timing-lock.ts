/**
 * Write the timing lock of an approved episode from its timed episode (real voices):
 *   npx tsx scripts/cloud/timing-lock.ts public/assets/audio/episodes/<id>/timed-cache.json
 * → src/episodes/timing/<id>.timing.json (line durations + text hashes; contains no audio).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Episode } from "../../src/schemas/episode";
import { buildTimingLock } from "../../src/audio-pipeline/prepare";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const file = process.argv[2];
if (!file) throw new Error("usage: timing-lock.ts <timed episode json>");
const timed = Episode.parse(JSON.parse(fs.readFileSync(path.resolve(root, file), "utf8")));
const lock = buildTimingLock(timed);
const n = Object.keys(lock.lines).length;
const total = timed.scenes.reduce((s, sc) => s + sc.dialogue.length, 0);
if (n !== total) console.warn(`⚠ only ${n}/${total} lines have approved (non-mock) audio`);
const out = path.join(root, "src/episodes/timing", `${timed.id}.timing.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(lock, null, 1) + "\n");
console.log(`timing lock: ${path.relative(root, out)} (${n} lines)`);
