#!/usr/bin/env node
/**
 * EP006 house-first COVER concepts (internal review, 2026-12-08): three source scenes, each composed natively
 * for 9:16 (headline over the sky, top) and 16:9 (headline left, house right) — never cropped from one another.
 *   1 "aerial"  full house + rooftop array, bright morning, elevated three-quarter
 *   2 "cutaway" architectural cutaway with live V3 flows (panels → inverter → battery → home)
 *   3 "roof"    golden-hour low angle with the array large in frame
 * Covers are composed by SceneCover (official logo PNG unmodified). Characters stay out of the house.
 *   node scripts/episodes/build-ep006-hf-cover-scenes.mjs
 *   node scripts/render-stills.mjs renders/ep006-house-first/cover-stills-plan.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const day = (irr, houseKw, soc = 0.6) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5,
  householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc } } }];
const HOUSE = [2, 3.4, 0.4];
const still = (id, env, lighting, shot, electrical, extra = {}) => ({
  id, durationInFrames: 30, environment: env, lighting, camera: { shots: [{ from: 0, labels: false, ...shot }] }, electrical, energyFlow: { labels: false, pathScale: 1.6 }, ...extra,
});
const fixed = (preset, subject, f) => ({ preset, subject, params: { start: f, end: f } });
const CUT = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"] } };

const scenes = [
  // 1 aerial: house in the lower 60 % (9:16) / right 60 % (16:9)
  still("aerial-9x16", { id: "modern-thai-house" }, { preset: "bright-morning" }, fixed("house-aerial", [2.4, 6.2, 0.4], { distance: 44, height: 17, azimuth: 0.62, fov: 34 }), day(0.7, 1)),
  still("aerial-16x9", { id: "modern-thai-house" }, { preset: "bright-morning" }, fixed("house-aerial", [-4.5, 3.2, 0.4], { distance: 26, height: 12, azimuth: 0.62, fov: 34 }), day(0.7, 1)),
  // 2 cutaway with flows
  still("cutaway-9x16", CUT, { preset: "bright-morning" }, fixed("cutaway-reveal", [3.8, 5.2, 0.2], { distance: 34, height: 14, azimuth: 0.39, fov: 34 }), day(0.75, 1.2)),
  still("cutaway-4x5", CUT, { preset: "bright-morning" }, fixed("cutaway-reveal", [3.0, 7.6, 0.2], { distance: 36, height: 13, azimuth: 0.39, fov: 34 }), day(0.75, 1.2)),
  still("cutaway-16x9", CUT, { preset: "bright-morning" }, fixed("cutaway-reveal", [-1.6, 2.4, 0.2], { distance: 25, height: 11, azimuth: 0.39, fov: 34 }), day(0.75, 1.2)),
  // 3 golden-hour roof, low angle, array big
  still("roof-9x16", { id: "modern-thai-house" }, { preset: "golden-hour" }, fixed("roof-orbit", [1.0, 8.6, -0.5], { distance: 22, height: 2.5, azimuth: 0.5, fov: 40 }), day(0.45, 1)),
  still("roof-16x9", { id: "modern-thai-house" }, { preset: "golden-hour" }, fixed("roof-orbit", [-4.0, 6.8, -1.0], { distance: 15, height: 3, azimuth: 0.45, fov: 40 }), day(0.45, 1)),
];

const ep = {
  schemaVersion: 1, id: "ep006-hf-cover-scenes", title: "EP006 house-first cover scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes,
};
const out = path.join(root, "src/episodes/review/ep006-hf-cover-scenes.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const plan = {
  outDir: "public/assets/thumbnails/src",
  jobs: scenes.map((s, i) => ({ episode: "src/episodes/review/ep006-hf-cover-scenes.json", frame: i * 30 + 20, out: `ep006hf-${s.id}.png`, quality: "final", ...(s.id.endsWith("16x9") ? { aspect: "16:9" } : s.id.endsWith("4x5") ? { aspect: "4:5" } : {}) })),
};
fs.mkdirSync(path.join(root, "renders/ep006-house-first"), { recursive: true });
fs.writeFileSync(path.join(root, "renders/ep006-house-first/cover-stills-plan.json"), JSON.stringify(plan, null, 2));
console.log("wrote", path.relative(root, out), "+ cover stills plan");
