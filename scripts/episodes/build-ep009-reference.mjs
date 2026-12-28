#!/usr/bin/env node
/**
 * EP009 Solar Sizing — Stage 1 REFERENCE frames (internal review, 2026-12-17). Not an episode render.
 * Approved houses + the Stage 1 prototypes: `triple-solar-houses` (configurable panel count 6 / 10 / 20 = 3 / 5 / 10 kWp
 * with 500 Wp modules) and per-house appliance `switches` on `twin-cutaway-houses`. One shared on-grid scenario;
 * the per-house 24-hour simulation (src/engine/energy-flow/sizing.ts) drives overlays in Stage 2.
 *
 *   node scripts/episodes/build-ep009-reference.mjs
 *   node scripts/render-stills.mjs renders/ep009-reference/stills-plan.json
 *   node scripts/render-stills.mjs renders/ep009-reference/stills-plan-16x9.json
 *   node scripts/render-stills.mjs renders/ep009-reference/cover-stills-plan.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const LONG = 60;
const ongrid = (irr, houseKw) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: true } }];
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor = [0.5, 0.07]) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor });
const fixed = (preset, subject, f, extra = {}) => ({ from: 0, preset, subject, params: { start: f, end: f, ...extra }, labels: false });
const scene = (id, title, environment, lighting, shot, overlays = [], extra = {}) => ({
  id, title, durationInFrames: LONG, environment, lighting: { preset: lighting }, camera: { shots: [shot] }, electrical: ongrid(1, 2),
  energyFlow: { labels: false }, overlays, ...extra,
});

const GAP = 22; // triple-solar-houses: B = A + 22 m, C = A + 44 m
const CGAP = 19; // twin-cutaway-houses
const TRIPLE = { id: "triple-solar-houses", options: { a: { pvPanels: 6 }, b: { pvPanels: 10 }, c: { pvPanels: 20 } } };
// daytime-heavy house A (AC, laptop, TV, fan on at midday) vs night-heavy house B (only fridge + router in the day)
const DAY_ON = { "light-living": 0, "light-kitchen": 0, "light-bedroom": 0, "light-study": 0 };
const NIGHT_OFF = { ...DAY_ON, tv: 0, "ac-living": 0, "ac-bedroom": 0, fan: 0, laptop: 0, washer: 0, "rice-cooker": 0 };
const CUT = { id: "twin-cutaway-houses", options: { pvCols: 5, a: { switches: DAY_ON }, b: { switches: NIGHT_OFF } } };
const sizes = [
  wtag("a", "arrayCenterA", "3 kWp · 6 แผง", { style: "large", color: "solarDC" }),
  wtag("b", "arrayCenterB", "5 kWp · 10 แผง", { style: "large", color: "solarDC" }),
  wtag("c", "arrayCenterC", "10 kWp · 20 แผง", { style: "large", color: "solarDC" }),
];

const scenes = [
  // 9:16 — the row seen along its length so the three houses stack in depth (C nearest, A furthest)
  scene("f1-aerial", "0–3 s three houses, three array sizes", TRIPLE, "midday-sun",
    fixed("house-aerial", [GAP + 1, 2.5, 0], { distance: 50, height: 34, azimuth: 1.18, fov: 48 }), sizes),
  scene("f2-roofs", "3–6 s across the roofs: 20 / 10 / 6 panels", TRIPLE, "midday-sun",
    fixed("roof-orbit", [2 * GAP - 4, 5.5, -1], { distance: 34, height: 20, azimuth: 1.35, fov: 44 }), [
      hook("h", "บ้านเราควรติดโซลาร์\nกี่ kW?"), ...sizes.slice(1),
    ]),
  scene("f3-cutaway", "6–10 s same 20 kWh/day, different hours", CUT, "midday-sun",
    fixed("cutaway-reveal", [CGAP / 2 + 2.5, 2.4, 0], { distance: 36, height: 11, azimuth: 0.62, fov: 48 }), [
      wtag("ua", "roofArrayA", "บ้าน A: ใช้ไฟกลางวันมาก", { color: "solarDC" }),
      wtag("ub", "roofArrayB", "บ้าน B: ใช้ไฟกลางคืนมาก", { color: "utilityGridAC" }),
    ]),
];

const scenes169 = [
  scene("w1-aerial", "16:9 three houses side by side", TRIPLE, "midday-sun",
    fixed("house-aerial", [GAP + 2, 3, 0.5], { distance: 52, height: 22, azimuth: 0.36, fov: 44 }), sizes),
  scene("w2-roofs", "16:9 across the roofs", TRIPLE, "midday-sun",
    fixed("roof-orbit", [GAP + 6, 6.5, -1], { distance: 44, height: 18, azimuth: 0.55, fov: 36 }), [hook("h", "บ้านเราควรติดโซลาร์กี่ kW?"), ...sizes]),
  scene("w3-cutaway", "16:9 two usage patterns", CUT, "midday-sun",
    fixed("cutaway-reveal", [CGAP / 2 + 1.6, 3.2, 0], { distance: 40, height: 13, azimuth: 0.3, fov: 32 }), [
      wtag("ua", "roofArrayA", "บ้าน A: ใช้ไฟกลางวันมาก", { color: "solarDC" }),
      wtag("ub", "roofArrayB", "บ้าน B: ใช้ไฟกลางคืนมาก", { color: "utilityGridAC" }),
    ]),
];

// ---- cover sources -----------------------------------------------------------------------------------------
const sunnyAt = (pos, rotY, clip = "point", target = "arrayCenterB") => ({
  castId: "sunny", keyframes: [{ frame: 0, position: pos, rotationY: rotY }],
  clips: [{ clip, from: 0, durationInFrames: LONG, params: { target } }], expression: [{ frame: 0, expression: "happy" }],
});
const TWIN = { id: "twin-solar-houses", options: { a: {}, b: {} } };
const twinShot = fixed("roof-orbit", [12, 3.6, 0], { distance: 40, height: 9, azimuth: 1.05, fov: 46 });
const coverScenes = [
  // A — three houses, three sizes: golden hour along the street, labels on each roof
  scene("cA", "Cover A three houses, three sizes", TRIPLE, "midday-sun",
    fixed("roof-orbit", [GAP + 7, 10, 0], { distance: 46, height: 12, azimuth: 1.28, fov: 46 }), sizes),
  // B — same bill, different lifestyles: the SAME twin view rendered at midday and at night, split diagonally later
  scene("cB-day", "Cover B source: day", TWIN, "midday-sun", twinShot),
  scene("cB-night", "Cover B source: night", TWIN, "night", twinShot, [], { electrical: ongrid(0, 2) }),
  // C — Sunny's sizing guide: one house, panels prominent, Sunny on the lawn
  scene("cC", "Cover C Sunny's sizing guide: house + panels", { id: "modern-thai-house" }, "midday-sun",
    fixed("roof-orbit", [0.5, 4.4, -0.5], { distance: 22, height: 7.5, azimuth: 0.62, fov: 50 })),
  // inset: Sunny with the tablet in front of the house (medium shot, framed by SceneCover's detail box)
  scene("cC-sunny", "Cover C inset: Sunny with tablet", { id: "modern-thai-house" }, "midday-sun",
    { from: 0, preset: "medium-character", subject: { castId: "sunny" }, params: { distance: 3.4, height: 0.2, azimuth: -0.4 }, labels: false }, [],
    { characters: [{ ...sunnyAt([3.0, 0, 6.4], -0.4, "explain", "arrayCenter"), props: [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }] }] }),
];

const ep = (id, title, list, aspectRatio = "9:16") => ({
  schemaVersion: 1, id, title, aspectRatio, fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes: list,
});
const dir = path.join(root, "src/episodes/review");
const write = (name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2) + "\n");
write("ep009-reference.json", ep("ep009-reference", "EP009 Stage 1 reference frames (internal)", scenes));
write("ep009-reference-16x9.json", ep("ep009-reference-16x9", "EP009 Stage 1 reference frames 16:9 (internal)", scenes169, "16:9"));
write("ep009-cover-scenes.json", ep("ep009-cover-scenes", "EP009 cover concept scenes (internal)", coverScenes));
const out = path.join(root, "renders/ep009-reference");
fs.mkdirSync(out, { recursive: true });
const plan = (episode, list, quality, extra = {}) => ({
  outDir: "renders/ep009-reference",
  jobs: list.map((s, i) => ({ episode, frame: i * LONG + 40, out: `ep009-${s.id}.png`, quality, ...extra })),
});
fs.writeFileSync(path.join(out, "stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep009-reference.json", scenes, "final"), null, 2));
fs.writeFileSync(path.join(out, "stills-plan-16x9.json"), JSON.stringify(plan("src/episodes/review/ep009-reference-16x9.json", scenes169, "final", { aspect: "16:9" }), null, 2));
fs.writeFileSync(path.join(out, "cover-stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep009-cover-scenes.json", coverScenes, "final"), null, 2));
console.log(`wrote ${scenes.length} + ${scenes169.length} reference scenes, ${coverScenes.length} cover scenes, 3 stills plans`);
