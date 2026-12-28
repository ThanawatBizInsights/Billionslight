#!/usr/bin/env node
/**
 * EP010 COVER source scenes — concept C "same solar, different payback" (owner choice, 2026-12-22).
 * Three identical houses (same 5 kWp system, cost and sun), midday, a use-% tag over each array; SceneCover adds
 * the headline, the payback callout (finance.ts S06: 12.89 / 6.98 / 4.78 yr, rounded) and the official logo PNG:
 *   node scripts/episodes/build-ep010-cover-scenes.mjs
 *   node scripts/render-stills.mjs renders/ep010-covers/cover-stills-plan.json
 *   npx remotion still src/index.ts SceneCover<9x16|4x5|16x9> <out> --props=renders/ep010-covers/props.json
 * Output: public/assets/thumbnails/src/ep010cC-*.png (git-ignored). The 9:16 frame is the Stage 1 concept framing.
 * No characters in front of the houses (house-first covers).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const GAP = 22; // triple-solar-houses: B = A + 22 m, C = A + 44 m
const TRIPLE = { id: "triple-solar-houses", options: { a: { pvPanels: 10 }, b: { pvPanels: 10 }, c: { pvPanels: 10 } } };
const ongrid = [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: 1, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 2, exportPermitted: false } }];
const wtag = (id, world, text) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: 30, style: "large", color: "solarDC" });
const TAGS = [wtag("a", "arrayCenterA", "A · ใช้ได้ 40%"), wtag("b", "arrayCenterB", "B · ใช้ได้ 70%"), wtag("c", "arrayCenterC", "C · ใช้ได้ 100%")];
const FRAMES = {
  "9x16": [[GAP + 7, 12, 0], { distance: 46, height: 12, azimuth: 1.28, fov: 46 }],
  "4x5": [[GAP + 7, 17, 0], { distance: 50, height: 9, azimuth: 1.28, fov: 46 }],
  // landscape: the three houses in the right ~60 % (headline column on the left), A nearest
  "16x9": [[GAP + 1, 5, 11], { distance: 52, height: 11, azimuth: 1.05, fov: 46 }],
};
export const scenes = Object.entries(FRAMES).map(([k, [s, f]]) => ({
  id: k, durationInFrames: 30, environment: TRIPLE, lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "roof-orbit", subject: s, params: { start: f, end: f }, labels: false }] },
  electrical: ongrid, energyFlow: { labels: false }, overlays: TAGS,
}));
const ep = {
  schemaVersion: 1, id: "ep010-cover-c", title: "EP010 cover concept C scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes,
};
fs.writeFileSync(path.join(root, "src/episodes/review/ep010-cover-c.json"), JSON.stringify(ep, null, 2) + "\n");
const aspect = (id) => (id === "16x9" ? { aspect: "16:9" } : id === "4x5" ? { aspect: "4:5" } : {});
const plan = {
  outDir: "public/assets/thumbnails/src",
  jobs: scenes.map((s, i) => ({ episode: "src/episodes/review/ep010-cover-c.json", frame: i * 30 + 20, out: `ep010cC-${s.id}.png`, quality: "final", ...aspect(s.id) })),
};
const dir = path.join(root, "renders/ep010-covers");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "cover-stills-plan.json"), JSON.stringify(plan, null, 2));
// SceneCover props (EP010_COVER in src/compositions/SceneCover.tsx)
fs.writeFileSync(path.join(dir, "props.json"), JSON.stringify({
  scenes: Object.fromEntries(scenes.map((s) => [s.id, `assets/thumbnails/src/ep010cC-${s.id}.png`])),
  headline: ["โซลาร์เหมือนกัน", "*ทำไมคืนทุน", "*ไม่เท่ากัน?"],
  episode: "EP010 · ความคุ้มค่าโซลาร์",
  callout: "คืนทุน ≈ 13 · 7 · 5 ปี (ตัวอย่าง)",
  detail: null, // no inset (house-first: nothing covers the houses)
  detailLabel: null,
}, null, 2));
console.log("wrote src/episodes/review/ep010-cover-c.json + cover stills plan + props");
