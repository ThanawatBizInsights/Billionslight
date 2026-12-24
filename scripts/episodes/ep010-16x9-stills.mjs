#!/usr/bin/env node
/** EP010 16:9 reference stills from the timed episode (real voices' timing):
 *   npx tsx scripts/audio/prepare-episode-audio.ts src/episodes/ep010-solar-savings-payback.episode.json --audio=cache
 *   node scripts/episodes/ep010-16x9-stills.mjs && node scripts/render-stills.mjs renders/ep010-16x9/stills-plan.json */
import fs from "node:fs";
const ep = JSON.parse(fs.readFileSync("public/assets/audio/episodes/ep010-solar-savings-payback/timed.json", "utf8"));
const PICK = { "oA-house": [15, 85], "oC-cutaway": [80], "oD-characters": [90], "s02-available-used": [35, 90], "s03-savings": [55, 95], "s04-bill": [45, 95], "s05-payback": [35, 95], "s06-three-houses": [45, 95], "s07-battery-factors": [45, 92], "s08-summary": [30, 95] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: "public/assets/audio/episodes/ep010-solar-savings-payback/timed.json", frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview", aspect: "16:9" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep010-16x9/stills-plan.json", JSON.stringify({ outDir: "renders/ep010-16x9", jobs }, null, 1));
console.log(jobs.length, "stills");
