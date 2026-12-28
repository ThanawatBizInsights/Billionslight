#!/usr/bin/env node
/** EP009 Stage 2 review stills (mock voice spacing, or the timed episode once real voices exist):
 *   npx tsx scripts/episodes/build-ep009.mjs && node scripts/episodes/ep009-stage2-stills.mjs [timed.json]
 *   node scripts/render-stills.mjs renders/ep009-stage2/stills-plan.json */
import fs from "node:fs";
const src = process.argv[2] ?? "src/episodes/ep009-solar-sizing.episode.json";
const ep = JSON.parse(fs.readFileSync(src, "utf8"));
const PICK = { "oA-houses": [15, 85], "oC-cutaway": [80], "oD-characters": [85], "s02-units": [92], "s03-day-night": [15, 40, 62, 95], "s04-yield": [30, 62, 95], "s05-sizing": [55, 95], "s06-compare": [80], "s07-roof-checks": [85], "s07b-future": [85], "s08-summary": [55, 95] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: src, frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep009-stage2/stills-plan.json", JSON.stringify({ outDir: "renders/ep009-stage2", jobs }, null, 1));
console.log(jobs.length, "stills");
