#!/usr/bin/env node
/**
 * Compare a timed episode's voice durations with the approved timing lock (Markdown to stdout).
 *   node scripts/audio/timing-diff.mjs <timed.json> <src/episodes/timing/<id>.timing.json>
 * Exit 0 always for reporting; prints "no change" when every line matches.
 */
import fs from "node:fs";

const [timedFile, lockFile] = process.argv.slice(2);
const timed = JSON.parse(fs.readFileSync(timedFile, "utf8"));
const lock = fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile, "utf8")).lines ?? {} : {};
const rows = [];
for (const s of timed.scenes ?? []) for (const d of s.dialogue ?? []) {
  const now = d.audio?.durationMs ?? null, was = lock[d.id]?.durationMs ?? null;
  if (now !== was) rows.push(`| ${d.id} | ${was === null ? "new" : (was / 1000).toFixed(2) + " s"} | ${now === null ? "–" : (now / 1000).toFixed(2) + " s"} | ${was !== null && now !== null ? ((now - was) / 1000).toFixed(2) + " s" : ""} |`);
}
console.log(rows.length ? ["### Timing vs approved lock", "", "| Line | Locked | New | Δ |", "|---|---|---|---|", ...rows, "", "Scenes grow to fit longer lines (never shortened); the lock is updated only after the owner approves."].join("\n") : "### Timing vs approved lock\n\nno change — every line matches the approved timing lock.");
