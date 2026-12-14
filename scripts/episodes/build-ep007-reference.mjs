#!/usr/bin/env node
/**
 * EP007 Zero Export — Stage 1 REFERENCE frames (internal review, 2026-12-14). Not an episode render.
 * Approved assets + today's engine only (house, cutaway, flows from the rules engine, world tags, energy-balance).
 * New Stage 2 components (CT, available-vs-actual meter, zero-export indicator, comparison cards) are HTML mock-ups
 * in the dashboard until the owner approves Stage 1.
 *
 *   node scripts/episodes/build-ep007-reference.mjs
 *   node scripts/render-stills.mjs renders/ep007-reference/stills-plan.json
 *   node scripts/render-stills.mjs renders/ep007-reference/cover-stills-plan.json
 *
 * Every number comes from the scenario (exportPermitted, battery, irradiance, load) — nothing typed except the
 * static labels the Stage 2 "actual / curtailed" values will replace.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** On-grid (no battery): available = irr × 5 kW; export only when permitted. */
const ongrid = (irr, houseKw, exportPermitted) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted } }];
/** Hybrid + 10 kWh battery, zero export. */
const hybrid = (irr, houseKw, soc) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc } } }];

const HOUSE = [2, 3.4, 0.4];
const LONG = 60;
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor = [0.5, 0.06]) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor });
const fixed = (preset, subject, f, extra = {}) => ({ from: 0, preset, subject, params: { start: f, end: f, ...extra }, labels: false });
const ONGRID_CUT = { id: "energy-cutaway-house", options: { system: "on-grid", extraAppliances: ["water-heater"] } };
const HYBRID_CUT = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"] } };
const balance = (rows, anchor = [0.5, 0.74]) => ({ id: "bal", kind: "energy-balance", from: 0, durationInFrames: LONG, anchor, rows });
const scene = (id, title, environment, lighting, shot, electrical, overlays = [], extra = {}) => ({
  id, title, durationInFrames: LONG, environment, lighting: { preset: lighting }, camera: { shots: [shot] }, electrical,
  energyFlow: { labels: false, pathScale: 1.4 }, overlays, ...extra,
});

const scenes = [
  // ---- opening (mandatory house-first) --------------------------------------------------------------
  scene("f1-aerial", "0–3 s full house + panels, sunny afternoon", { id: "modern-thai-house" }, "midday-sun",
    fixed("house-aerial", [3.2, 3.4, 0.6], { distance: 46, height: 20, azimuth: 0.62 }), ongrid(1, 2, false)),
  scene("f2-roof", "3–6 s orbit to the array: 5 kW available vs house 2 kW", { id: "modern-thai-house" }, "midday-sun",
    fixed("roof-orbit", [1.0, 5.0, 0.0], { distance: 22, height: 11, azimuth: 0.4 }), ongrid(1, 2, false), [
      wtag("pv", "arrayCenter", "แดดตอนนี้ ผลิตได้ถึง 5 kW", { style: "large", color: "solarDC" }),
      wtag("house", "houseEntry", "บ้านใช้ไฟ 2 kW", { style: "large", color: "householdLoad" }),
    ]),
  scene("f3-cutaway", "6–10 s cutaway: inverter, loads, meter, grid — where do the other 3 kW go?", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [3.6, 3.6, 0.2], { distance: 30, height: 13, azimuth: 0.39, fov: 33 }), ongrid(1, 2, false), [
      hook("q", "ผลิตได้ 5 kW ใช้แค่ 2 kW\nที่เหลือไปไหน?"),
      wtag("pv", "roofArray", "โซลาร์ผลิตได้ถึง 5 kW", { color: "solarDC" }),
      wtag("house", "livingRoom", "บ้านใช้ไฟ {v}", { value: "houseKw" }),
      wtag("meter", "meter", "มิเตอร์การไฟฟ้า", { color: "utilityGridAC" }),
      wtag("left", "utilityPole", "อีก 3 kW ?", { style: "large", color: "solarDC" }),
    ]),
  // ---- representative explanation frames -------------------------------------------------------------
  scene("s02-match", "S02 solar 2 kW = house 2 kW (grid idle)", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [2.4, 2.8, 0.2], { distance: 24, height: 10, azimuth: 0.39, fov: 34 }), ongrid(0.4, 2, true), [
      balance(["solarActual", "house", "gridImport", "gridExport"]),
    ]),
  scene("s03-export", "S03 export enabled + permitted: 3 kW to the grid", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [4.6, 3.4, 0.2], { distance: 24, height: 10, azimuth: 0.39, fov: 34 }), ongrid(1, 2, true), [
      wtag("exp", "utilityPole", "ส่งไฟเข้าระบบ {v}", { value: "gridKw", color: "utilityGridAC", style: "large" }),
      balance(["solarActual", "house", "gridExport"]),
    ]),
  scene("s04-zero", "S04 zero export, no battery: actual 2 kW, 3 kW potential unused", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [3.0, 3.2, 0.2], { distance: 24, height: 10, azimuth: 0.39, fov: 34 }), ongrid(1, 2, false), [
      wtag("ct", "meter", "CT วัดไฟที่จุดเชื่อมต่อ: 0 kW", { color: "utilityGridAC" }),
      balance(["solarAvailable", "solarActual", "house", "gridExport", "curtailed"]),
    ]),
  scene("s05-import", "S05 example C: house 6 kW, solar 5 kW, import 1 kW", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [3.0, 3.2, 0.2], { distance: 24, height: 10, azimuth: 0.39, fov: 34 }), ongrid(1, 6, false), [
      balance(["solarActual", "house", "gridImport", "gridExport"]),
    ]),
  scene("s06-charge", "S06 hybrid: 3 kW surplus charges the battery", HYBRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [5.0, 2.2, -1.0], { distance: 22, height: 9, azimuth: 0.42, fov: 34 }), hybrid(1, 2, 0.6), [
      wtag("bat", "battery", "ชาร์จแบตเตอรี่ {v}", { value: "batteryKw", color: "batteryDC", style: "large" }),
      balance(["solarActual", "house", "batteryCharge", "gridExport"], [0.36, 0.8]),
    ]),
  scene("s07-full", "S07 battery full (early afternoon, sun unchanged): actual drops to 2 kW, 3 kW potential unused", HYBRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [5.0, 2.2, -1.0], { distance: 22, height: 9, azimuth: 0.42, fov: 34 }), hybrid(1, 2, 1), [
      wtag("bat", "battery", "แบตเตอรี่เต็ม {v}", { value: "batterySoc", color: "batteryDC", style: "large" }),
      balance(["solarAvailable", "solarActual", "house", "gridExport", "curtailed"], [0.36, 0.8]),
    ]),
];

// ---- cover source scenes (Sunny in the foreground, house + panels + grid pole in frame, afternoon sun) ----
const sunnyAt = (pos, rotY, clip = "point", target = "arrayCenter") => ({
  castId: "sunny", keyframes: [{ frame: 0, position: pos, rotationY: rotY }],
  clips: [{ clip, from: 0, durationInFrames: LONG, params: { target } }], expression: [{ frame: 0, expression: "happy" }],
});
const coverScenes = [
  // A "street corner": house + pole + Sunny pointing up at the roof (bright afternoon)
  scene("cA-9x16", "Cover A street corner", { id: "modern-thai-house" }, "midday-sun",
    fixed("house-aerial", [5, 5.5, 2], { distance: 26, height: -2.5, azimuth: 0.55, fov: 40 }, { lookLift: 1.2 }), ongrid(1, 2, false), [], { characters: [sunnyAt([15.47, 0, 16.68], 0.45)] }),
  // B cutaway with live flows + the remaining "3 kW?" at the meter/pole; Sunny low right
  scene("cB-9x16", "Cover B cutaway question", ONGRID_CUT, "midday-sun",
    fixed("cutaway-reveal", [3.8, 5.5, 0.6], { distance: 30, height: 5, azimuth: 0.39, fov: 38 }), ongrid(1, 2, false), [
      wtag("left", "utilityPole", "3 kW ?", { style: "large", color: "solarDC" }),
    ], { characters: [sunnyAt([10.06, 0, 9.25], 0.29, "explain", "roofArray")] }),
  // C golden-hour low angle: array big against the sky, pole + wires, Sunny with hand shading eyes
  scene("cC-9x16", "Cover C golden hour roof + grid", { id: "modern-thai-house" }, "golden-hour",
    fixed("house-aerial", [3, 7.5, 1], { distance: 24, height: 2.5, azimuth: 0.62, fov: 42 }, { lookLift: 1.2 }), ongrid(0.5, 2, false), [], { characters: [sunnyAt([11.2, 0, 10.4], 0.45, "shade-eyes")] }),
];

const ep = (id, title, list) => ({
  schemaVersion: 1, id, title, aspectRatio: "9:16", fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes: list,
});
const dir = path.join(root, "src/episodes/review");
fs.writeFileSync(path.join(dir, "ep007-reference.json"), JSON.stringify(ep("ep007-reference", "EP007 Stage 1 reference frames (internal)", scenes), null, 2) + "\n");
fs.writeFileSync(path.join(dir, "ep007-cover-scenes.json"), JSON.stringify(ep("ep007-cover-scenes", "EP007 cover concept scenes (internal)", coverScenes), null, 2) + "\n");
const plan = (episode, list, quality, prefix) => ({
  outDir: "renders/ep007-reference",
  jobs: list.map((s, i) => ({ episode, frame: i * LONG + 40, out: `${prefix}${s.id}.png`, quality })),
});
fs.mkdirSync(path.join(root, "renders/ep007-reference"), { recursive: true });
fs.writeFileSync(path.join(root, "renders/ep007-reference/stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep007-reference.json", scenes, "final", "ep007-"), null, 2));
fs.writeFileSync(path.join(root, "renders/ep007-reference/cover-stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep007-cover-scenes.json", coverScenes, "final", "ep007-"), null, 2));
console.log(`wrote ${scenes.length} reference scenes + ${coverScenes.length} cover scenes + 2 stills plans`);
