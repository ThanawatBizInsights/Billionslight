#!/usr/bin/env node
/** EP007 16:9 reference stills from the timed episode (real voices' timing):
 *   npx tsx scripts/audio/prepare-episode-audio.ts src/episodes/ep007-zero-export.episode.json --audio=cache
 *   node scripts/episodes/ep007-16x9-stills.mjs && node scripts/render-stills.mjs renders/ep007-16x9/stills-plan.json */
import fs from "node:fs";
const ep = JSON.parse(fs.readFileSync("public/assets/audio/episodes/ep007-zero-export/timed.json", "utf8"));
const PICK = { "oA-house": [15, 85], "oC-cutaway": [90], "oD-characters": [80], "s02-balanced": [85], "s03-export": [45, 75], "s04-zero-export": [30, 55, 90], "s05-more-load": [50, 92], "s06-battery-charge": [90], "s07-battery-full": [15, 95], "s08-summary": [30, 55, 80] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: "public/assets/audio/episodes/ep007-zero-export/timed.json", frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview", aspect: "16:9" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep007-16x9/stills-plan.json", JSON.stringify({ outDir: "renders/ep007-16x9", jobs }, null, 1));
console.log(jobs.length, "stills");
