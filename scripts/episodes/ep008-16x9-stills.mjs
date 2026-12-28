#!/usr/bin/env node
/** EP008 16:9 reference stills from the timed episode (real voices' timing):
 *   npx tsx scripts/audio/prepare-episode-audio.ts src/episodes/ep008-inverter-comparison.episode.json --audio=cache
 *   node scripts/episodes/ep007-16x9-stills.mjs && node scripts/render-stills.mjs renders/ep008-16x9/stills-plan.json */
import fs from "node:fs";
const ep = JSON.parse(fs.readFileSync("public/assets/audio/episodes/ep008-inverter-comparison/timed.json", "utf8"));
const PICK = { "oA-houses": [12, 85], "oC-cutaway": [85], "oD-characters": [40, 90], "s02-dc-ac": [40, 90], "s03-string": [85], "s04-micro": [45, 90], "s05-shading": [20, 55, 95], "s06-monitoring": [92], "s06b-access": [40, 85], "s07-compare": [35, 92], "s08-decision": [40, 92] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: "public/assets/audio/episodes/ep008-inverter-comparison/timed.json", frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview", aspect: "16:9" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep008-16x9/stills-plan.json", JSON.stringify({ outDir: "renders/ep008-16x9", jobs }, null, 1));
console.log(jobs.length, "stills");
