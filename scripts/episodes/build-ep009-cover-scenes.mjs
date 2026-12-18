#!/usr/bin/env node
/**
 * EP009 COVER source scenes — concept B "same bill, different lifestyles" (owner choice, 2026-12-17).
 * The twin solar houses rendered twice from the SAME camera per aspect (midday + night); a diagonal split
 * (scripts/review/day-night-split.py) joins them, then SceneCover adds the headline and the official logo PNG:
 *   node scripts/episodes/build-ep009-cover-scenes.mjs
 *   node scripts/render-stills.mjs renders/ep009-covers/cover-stills-plan.json
 *   python3 -I scripts/review/day-night-split.py <day.png> <night.png> <out.png> <topX> <bottomX>
 * Output: public/assets/thumbnails/src/ep009cB-*.png (git-ignored). The 9:16 frame is the Stage 1 concept framing.
 * No characters in front of the houses (house-first covers).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const ongrid = (irr) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 2, exportPermitted: true } }];
const TWIN = { id: "twin-solar-houses", options: { a: {}, b: {} } };
const still = (id, lighting, subject, f) => ({
  id, durationInFrames: 30, environment: TWIN, lighting: { preset: lighting },
  camera: { shots: [{ from: 0, preset: "roof-orbit", subject, params: { start: f, end: f }, labels: false }] },
  electrical: ongrid(lighting === "night" ? 0 : 1), energyFlow: { labels: false }, overlays: [],
});
const FRAMES = {
  "9x16": [[12, 3.6, 0], { distance: 40, height: 9, azimuth: 1.05, fov: 46 }],
  "4x5": [[12, 10, 0], { distance: 40, height: 6, azimuth: 1.05, fov: 46 }],
  // landscape: both houses in the right ~60 % (headline column on the left), A (day) left of B (night)
  "16x9": [[7.5, 4.5, 6], { distance: 38, height: 10, azimuth: 0.9, fov: 46 }],
};
export const scenes = Object.entries(FRAMES).flatMap(([k, [s, f]]) => [still(`${k}-day`, "midday-sun", s, f), still(`${k}-night`, "night", s, f)]);
const ep = {
  schemaVersion: 1, id: "ep009-cover-b", title: "EP009 cover concept B scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes,
};
const out = path.join(root, "src/episodes/review/ep009-cover-b.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const aspect = (id) => (id.startsWith("16x9") ? { aspect: "16:9" } : id.startsWith("4x5") ? { aspect: "4:5" } : {});
const plan = {
  outDir: "public/assets/thumbnails/src",
  jobs: scenes.map((s, i) => ({ episode: "src/episodes/review/ep009-cover-b.json", frame: i * 30 + 20, out: `ep009cB-src-${s.id}.png`, quality: "final", ...aspect(s.id) })),
};
fs.mkdirSync(path.join(root, "renders/ep009-covers"), { recursive: true });
fs.writeFileSync(path.join(root, "renders/ep009-covers/cover-stills-plan.json"), JSON.stringify(plan, null, 2));
console.log("wrote", path.relative(root, out), "+ cover stills plan");
