#!/usr/bin/env node
/** EP008 Stage 2 review stills (mock voice spacing, or the timed episode once real voices exist):
 *   npx tsx scripts/episodes/build-ep008.mjs && node scripts/episodes/ep008-stage2-stills.mjs [timed.json]
 *   node scripts/render-stills.mjs renders/ep008-stage2/stills-plan.json */
import fs from "node:fs";
const src = process.argv[2] ?? "src/episodes/ep008-inverter-comparison.episode.json";
const ep = JSON.parse(fs.readFileSync(src, "utf8"));
const PICK = { "oA-houses": [12, 85], "oC-cutaway": [85], "oD-characters": [40, 90], "s02-dc-ac": [40, 90], "s03-string": [85], "s04-micro": [45, 90], "s05-shading": [20, 55, 95], "s06-monitoring": [92], "s06b-access": [85], "s07-compare": [35, 92], "s08-decision": [40, 92] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: src, frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep008-stage2/stills-plan.json", JSON.stringify({ outDir: "renders/ep008-stage2", jobs }, null, 1));
console.log(jobs.length, "stills");
