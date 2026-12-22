#!/usr/bin/env node
/** EP010 Stage 2 review stills (mock voice spacing, or the timed episode once real voices exist):
 *   npx tsx scripts/episodes/build-ep010.mjs && node scripts/episodes/ep010-stage2-stills.mjs [timed.json]
 *   node scripts/render-stills.mjs renders/ep010-stage2/stills-plan.json */
import fs from "node:fs";
const src = process.argv[2] ?? "src/episodes/ep010-solar-savings-payback.episode.json";
const ep = JSON.parse(fs.readFileSync(src, "utf8"));
const PICK = { "oA-house": [20, 85], "oC-cutaway": [80], "oD-characters": [85], "s02-available-used": [35, 90], "s03-savings": [55, 95], "s04-bill": [45, 95], "s05-payback": [35, 95], "s06-three-houses": [45, 95], "s07-battery-factors": [45, 92], "s08-summary": [30, 95] };
let t = 0; const jobs = [];
for (const s of ep.scenes) {
  if (s.transitionIn?.type === "fade") t -= s.transitionIn.durationInFrames; // fades overlap the previous scene
  for (const p of PICK[s.id] ?? []) jobs.push({ episode: src, frame: t + Math.round((s.durationInFrames * p) / 100), out: `${s.id}-${p}.png`, quality: "preview" });
  t += s.durationInFrames;
}
fs.writeFileSync("renders/ep010-stage2/stills-plan.json", JSON.stringify({ outDir: "renders/ep010-stage2", jobs }, null, 1));
console.log(jobs.length, "stills");
