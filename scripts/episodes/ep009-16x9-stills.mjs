#!/usr/bin/env node
/** EP009 16:9 reference stills from the timed episode (real voices' timing):
 *   npx tsx scripts/audio/prepare-episode-audio.ts src/episodes/ep009-solar-sizing.episode.json --audio=cache
 *   node scripts/episodes/ep009-16x9-stills.mjs && node scripts/render-stills.mjs renders/ep009-16x9/stills-plan.json */
import fs from "node:fs";
const ep = JSON.parse(fs.readFileSync("public/assets/audio/episodes/ep009-solar-sizing/timed.json", "utf8"));
const PICK = { "oA-houses": [12, 85], "oC-cutaway": [80], "oD-characters": [90], "s02-units": [92], "s03-day-night": [30, 80], "s04-yield": [30, 95], "s05-sizing": [55, 95], "s06-compare": [80], "s07-roof-checks": [85], "s07b-future": [90], "s08-summary": [55, 95] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: "public/assets/audio/episodes/ep009-solar-sizing/timed.json", frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview", aspect: "16:9" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep009-16x9/stills-plan.json", JSON.stringify({ outDir: "renders/ep009-16x9", jobs }, null, 1));
console.log(jobs.length, "stills");
