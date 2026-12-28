#!/usr/bin/env node
/**
 * EP007 COVER source scenes — concept 2 "cutaway question" (owner choice, 2026-12-15).
 * Cutaway with live V3 flows (zero-export state: solar → house only), "3 kW ?" at the pole, Sunny in the foreground
 * (never in front of the house). Composed natively per aspect by SceneCover (official logo PNG unmodified):
 *   node scripts/episodes/build-ep007-cover-scenes.mjs
 *   node scripts/render-stills.mjs renders/ep007-covers/cover-stills-plan.json
 * Output: public/assets/thumbnails/src/ep007c2-*.png (git-ignored).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const ongrid = [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: 1, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 2, exportPermitted: false } }];
const CUT = { id: "energy-cutaway-house", options: { system: "on-grid", extraAppliances: ["water-heater"], ctSensor: true } };
const fixed = (subject, f) => ({ preset: "cutaway-reveal", subject, params: { start: f, end: f } });
const sunny = (pos, rotY) => ({
  castId: "sunny", keyframes: [{ frame: 0, position: pos, rotationY: rotY }],
  clips: [{ clip: "explain", from: 0, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }],
  lookAt: [{ frame: 0, target: "roofArray" }],
});
const tag = { id: "left", kind: "world-tag", world: "utilityPole", text: "3 kW ?", style: "large", color: "solarDC", from: 0, durationInFrames: 30 };
const still = (id, shot, sunnyPos, rotY, extra = {}) => ({
  id, durationInFrames: 30, environment: CUT, lighting: { preset: "midday-sun" }, camera: { shots: [{ from: 0, labels: false, ...shot }] },
  electrical: ongrid, energyFlow: { labels: false, pathScale: 1.6 }, overlays: [tag], characters: [sunny(sunnyPos, rotY)], ...extra,
});
const F916 = { distance: 30, height: 5, azimuth: 0.39, fov: 38 };
export const scenes = [
  still("9x16", fixed([3.8, 5.5, 0.6], F916), [10.4, 0, 10.5], 0.28), // open ground lower right, ≈ 8 % of the height (as in the Stage 1 concept)
  still("4x5", fixed([3.6, 6.4, 0.6], { distance: 32, height: 5, azimuth: 0.39, fov: 36 }), [11.0, 0, 7.3], 0.22),
  still("16x9", fixed([0.4, 3.4, 0.6], { distance: 29, height: 7, azimuth: 0.39, fov: 34 }), [9.3, 0, 6.5], 0.1),
];
const ep = {
  schemaVersion: 1, id: "ep007-cover-c2", title: "EP007 cover concept 2 scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes,
};
const out = path.join(root, "src/episodes/review/ep007-cover-c2.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const plan = {
  outDir: "public/assets/thumbnails/src",
  jobs: scenes.map((s, i) => ({ episode: "src/episodes/review/ep007-cover-c2.json", frame: i * 30 + 20, out: `ep007c2-${s.id}.png`, quality: "final", ...(s.id === "16x9" ? { aspect: "16:9" } : s.id === "4x5" ? { aspect: "4:5" } : {}) })),
};
fs.mkdirSync(path.join(root, "renders/ep007-covers"), { recursive: true });
fs.writeFileSync(path.join(root, "renders/ep007-covers/cover-stills-plan.json"), JSON.stringify(plan, null, 2));
console.log("wrote", path.relative(root, out), "+ cover stills plan");
