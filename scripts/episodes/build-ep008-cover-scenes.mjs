#!/usr/bin/env node
/**
 * EP008 COVER source scenes — concept A "two houses, two technologies" (owner choice, 2026-12-16).
 * Both houses + identical arrays, Sunny pointing between them (never in front of a house). Composed natively per
 * aspect by SceneCover (official logo PNG unmodified):
 *   node scripts/episodes/build-ep008-cover-scenes.mjs
 *   node scripts/render-stills.mjs renders/ep008-covers/cover-stills-plan.json
 * Output: public/assets/thumbnails/src/ep008cA-*.png (git-ignored). The 9:16 frame is the Stage 1 concept framing.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const ongrid = [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: 1, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 2, exportPermitted: false } }];
const TWIN = { id: "twin-solar-houses", options: { a: {}, b: { microinverters: true } } };
const fixed = (subject, f) => ({ preset: "roof-orbit", subject, params: { start: f, end: f } });
const sunny = (pos, rotY) => ({
  castId: "sunny", keyframes: [{ frame: 0, position: pos, rotationY: rotY }],
  clips: [{ clip: "point", from: 0, durationInFrames: 30, params: { target: "between" } }], expression: [{ frame: 0, expression: "happy" }],
});
const still = (id, shot, sunnyPos, rotY) => ({
  id, durationInFrames: 30, environment: TWIN, lighting: { preset: "midday-sun" }, camera: { shots: [{ from: 0, labels: false, ...shot }] },
  electrical: ongrid, energyFlow: { labels: false }, overlays: [], characters: [sunny(sunnyPos, rotY)],
});
export const scenes = [
  still("9x16", fixed([12, 4, 0], { distance: 38, height: 5, azimuth: 1.2, fov: 50 }), [35.8, 0, 6.7], 1.2),
  still("4x5", fixed([12, 3.4, 0], { distance: 40, height: 6, azimuth: 1.15, fov: 44 }), [34.8, 0, 7.4], 1.2),
  // 16:9 v2 (2026-12-16, with the 16:9 recomposition): along the street from house B's side — B's array large on the
  // right, A behind it, both clear of the headline column; Sunny on the lawn between the houses, facing the camera.
  still("16x9", fixed([9.6, 4, 9.57], { distance: 30, height: 13, azimuth: 0.9, fov: 46 }), [22, 0, 6.5], 0.9),
];
const ep = {
  schemaVersion: 1, id: "ep008-cover-a", title: "EP008 cover concept A scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes,
};
const out = path.join(root, "src/episodes/review/ep008-cover-a.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const plan = {
  outDir: "public/assets/thumbnails/src",
  jobs: scenes.map((s, i) => ({ episode: "src/episodes/review/ep008-cover-a.json", frame: i * 30 + 20, out: `ep008cA-${s.id}.png`, quality: "final", ...(s.id === "16x9" ? { aspect: "16:9" } : s.id === "4x5" ? { aspect: "4:5" } : {}) })),
};
fs.mkdirSync(path.join(root, "renders/ep008-covers"), { recursive: true });
fs.writeFileSync(path.join(root, "renders/ep008-covers/cover-stills-plan.json"), JSON.stringify(plan, null, 2));
console.log("wrote", path.relative(root, out), "+ cover stills plan");
