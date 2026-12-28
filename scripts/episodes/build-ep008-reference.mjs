#!/usr/bin/env node
/**
 * EP008 String vs Microinverter — Stage 1 REFERENCE frames (internal review, 2026-12-16). Not an episode render.
 * Approved houses + the Stage 1 twin-house prototype (`twin-solar-houses`, `twin-cutaway-houses`, `RoofPanel`
 * microinverter reveal). Both houses share ONE scenario (same sun, 10 × 500 Wp, same 2 kW load) — the independent
 * per-house simulation (module-level shading, string/MPPT model) is Stage 2 work.
 *
 *   node scripts/episodes/build-ep008-reference.mjs
 *   node scripts/render-stills.mjs renders/ep008-reference/stills-plan.json
 *   node scripts/render-stills.mjs renders/ep008-reference/stills-plan-16x9.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const LONG = 60;
const ongrid = (irr, houseKw) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: false } }];
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor = [0.5, 0.07]) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor });
const fixed = (preset, subject, f, extra = {}) => ({ from: 0, preset, subject, params: { start: f, end: f, ...extra }, labels: false });
const scene = (id, title, environment, lighting, shot, overlays = [], extra = {}) => ({
  id, title, durationInFrames: LONG, environment, lighting: { preset: lighting }, camera: { shots: [shot] }, electrical: ongrid(1, 2),
  energyFlow: { labels: false }, overlays, ...extra,
});

const GAP = 24; // twin-solar-houses: house B = house A + 24 m in x
const CGAP = 19; // twin-cutaway-houses
const TWIN = (a = {}, b = { microinverters: true }, extra = {}) => ({ id: "twin-solar-houses", options: { a, b, ...extra } });
const CUT = { id: "twin-cutaway-houses", options: { pvCols: 5, a: {}, b: { microinverters: true, centralInverter: false, revealPanel: { row: 1, col: 2, lift: 0.95 } } } };

// shared house-level tags (A left, B right)
const tagsAB = (aText, bText, worldA = "arrayCenterA", worldB = "arrayCenterB") => [
  wtag("a", worldA, aText, { style: "large", color: "solarDC" }),
  wtag("b", worldB, bText, { style: "large", color: "inverterAC" }),
];

const scenes = [
  // ---- 9:16 opening: houses on one diagonal so they stack in a portrait frame ----------------------------
  scene("f1-aerial", "0–3 s both houses + identical arrays, morning sun", TWIN(), "midday-sun",
    fixed("house-aerial", [GAP / 2 + 1, 2.5, 0.5], { distance: 46, height: 30, azimuth: 0.92, fov: 44 }), [
      wtag("a", "frontStepsA", "บ้าน A", { style: "large" }), wtag("b", "frontStepsB", "บ้าน B", { style: "large" }),
    ]),
  scene("f2-roofs", "3–6 s side-by-side roofs: same 10 × 500 W panels", TWIN(), "midday-sun",
    fixed("roof-orbit", [GAP / 2 - 0.9, 6.5, -1], { distance: 38, height: 22, azimuth: 0.95, fov: 42 }), [
      hook("h", "แผงเหมือนกัน\nอินเวอร์เตอร์ต่างกัน!"),
      ...tagsAB("10 แผง × 500 W", "10 แผง × 500 W"),
    ]),
  scene("f3-cutaway", "6–10 s cutaway: central string inverter (A) vs microinverters under the panels (B)", CUT, "midday-sun",
    fixed("cutaway-reveal", [CGAP / 2 + 1.6, 2.6, 0], { distance: 38, height: 22, azimuth: 1.0, fov: 46 }), [
      wtag("inv", "roofArrayA", "A: ส่ง DC ลงไปอินเวอร์เตอร์ส่วนกลาง", { color: "solarDC" }),
      wtag("micro", "roofArrayB", "B: Microinverter ใต้แผง", { color: "inverterAC" }),
    ]),
];

// ---- 16:9 versions of the same three beats (side by side) ----------------------------------------------
const scenes169 = [
  scene("w1-aerial", "16:9 both houses side by side", TWIN(), "midday-sun",
    fixed("house-aerial", [GAP / 2 + 1.5, 3, 0.5], { distance: 50, height: 22, azimuth: 0.32, fov: 34 }), [
      wtag("a", "frontStepsA", "บ้าน A", { style: "large" }), wtag("b", "frontStepsB", "บ้าน B", { style: "large" }),
    ]),
  scene("w2-roofs", "16:9 roofs", TWIN(), "midday-sun",
    fixed("roof-orbit", [GAP / 2 - 0.9, 6.9, -1], { distance: 34, height: 14, azimuth: 0.18, fov: 30 }), [
      hook("h", "แผงเหมือนกัน อินเวอร์เตอร์ต่างกัน!"), ...tagsAB("10 แผง × 500 W", "10 แผง × 500 W"),
    ]),
  scene("w3-cutaway", "16:9 cutaway", CUT, "midday-sun",
    fixed("cutaway-reveal", [CGAP / 2 + 1.6, 3.2, 0], { distance: 40, height: 13, azimuth: 0.3, fov: 32 }), [
      wtag("inv", "inverterA", "A: อินเวอร์เตอร์ส่วนกลาง", { color: "inverterAC" }),
      wtag("micro", "roofArrayB", "B: Microinverter ใต้แผง", { color: "inverterAC" }),
    ]),
];

// ---- cover source scenes ---------------------------------------------------------------------------------
const sunnyAt = (pos, rotY, clip = "point", target = "between") => ({
  castId: "sunny", keyframes: [{ frame: 0, position: pos, rotationY: rotY }],
  clips: [{ clip, from: 0, durationInFrames: LONG, params: { target } }], expression: [{ frame: 0, expression: "happy" }],
});
const coverScenes = [
  // A: two houses, two technologies (golden morning light, both roofs, Sunny between the houses)
  scene("cA", "Cover A two houses, two technologies", TWIN(), "midday-sun",
    fixed("roof-orbit", [12, 4, 0], { distance: 38, height: 5, azimuth: 1.2, fov: 50 }), [], { characters: [sunnyAt([35.8, 0, 6.7], 1.2)] }),
  // B: the shading challenge — one tree per house at the same spot, low sun, shadows across part of each array
  scene("cB", "Cover B shading challenge", TWIN({}, { microinverters: true }, { trees: [{ x: -6.4, z: -1.2, height: 14, spread: 3.8 }, { x: GAP - 6.4, z: -1.2, height: 14, spread: 3.8 }] }), "midday-sun",
    fixed("roof-orbit", [11.5, 5, -1], { distance: 36, height: 8, azimuth: 1.1, fov: 50 }), [], { characters: [sunnyAt([29.3, 0, 4.8], 1.1, "shade-eyes")] }),
  // C: inside the system — cutaway A with the central inverter, B with one panel lifted over its microinverter
  scene("cC", "Cover C inside the solar system", CUT, "midday-sun",
    fixed("cutaway-reveal", [CGAP / 2 + 1.6, 2.6, 0], { distance: 34, height: 14, azimuth: 1.0, fov: 50 }), [], { characters: [sunnyAt([27.5, 0, 9.5], 1.0, "explain", "roofArrayB")] }),
];

const ep = (id, title, list, aspectRatio = "9:16") => ({
  schemaVersion: 1, id, title, aspectRatio, fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes: list,
});
const dir = path.join(root, "src/episodes/review");
const write = (name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2) + "\n");
write("ep008-reference.json", ep("ep008-reference", "EP008 Stage 1 reference frames (internal)", scenes));
write("ep008-reference-16x9.json", ep("ep008-reference-16x9", "EP008 Stage 1 reference frames 16:9 (internal)", scenes169, "16:9"));
write("ep008-cover-scenes.json", ep("ep008-cover-scenes", "EP008 cover concept scenes (internal)", coverScenes));
const out = path.join(root, "renders/ep008-reference");
fs.mkdirSync(out, { recursive: true });
const plan = (episode, list, quality, extra = {}) => ({
  outDir: "renders/ep008-reference",
  jobs: list.map((s, i) => ({ episode, frame: i * LONG + 40, out: `ep008-${s.id}.png`, quality, ...extra })),
});
fs.writeFileSync(path.join(out, "stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep008-reference.json", scenes, "final"), null, 2));
fs.writeFileSync(path.join(out, "stills-plan-16x9.json"), JSON.stringify(plan("src/episodes/review/ep008-reference-16x9.json", scenes169, "final", { aspect: "16:9" }), null, 2));
fs.writeFileSync(path.join(out, "cover-stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep008-cover-scenes.json", coverScenes, "final"), null, 2));
console.log(`wrote ${scenes.length} + ${scenes169.length} reference scenes, ${coverScenes.length} cover scenes, 3 stills plans`);
