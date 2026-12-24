#!/usr/bin/env node
/**
 * EP007 — ไฟโซลาร์ส่วนเกินไปไหน? (ep007-zero-export)
 * Builds src/episodes/ep007-zero-export.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep007-stage1-plan.md, decisions D1–D10 approved 2026-12-14).
 *
 *   node scripts/episodes/build-ep007.mjs
 *
 * Every kW on screen is DERIVED by the rules engine from the scenarios below (sunlight, load, export setting,
 * battery) — the builder only sets conditions and reveal anchors. Illustrative system: 5 kWp array, 5 kW inverter
 * (grid-tied for S02–S05, hybrid + 10 kWh battery for S06–S07, EP003 example values). Not a product, not an
 * installation drawing, no utility thresholds or buyback rates on screen (D2/D3).
 *
 * House-first (permanent standard): A whole house → B rooftop → C cutaway reveal → D Sunny + Ton in front of the house.
 * "Unused" solar is always shown as generation the inverter does not draw — never as energy thrown away (D4/D5).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EP007_LINES } from "./ep007-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative system (Stage 1)
const PV_KWP = 5;
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** On-grid (no battery): available = irradiance × 5 kW; export only when permitted (never assumed). */
export const ongrid = (irr, houseKw, exportPermitted) => ({
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: PV_KWP, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted,
});
/** Hybrid + 10 kWh example battery, zero export (D6). */
export const hybrid = (irr, houseKw, soc) => ({
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: PV_KWP, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc },
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

// ---------------------------------------------------------------- dialogue (approved lines; mock spacing until the timing lock)
const BY_ID = Object.fromEntries(EP007_LINES.map(([id, castId, , text, speak]) => [id, { id, castId, text, speak }]));
const est = (speak) => Math.ceil((speak.replace(/\[[^\]]+\]/g, "").replace(/\s/g, "").length / 13) * 30);
const lines = (start, ...ids) => {
  let t = start;
  return ids.map((id) => {
    const { castId, text, speak } = BY_ID[id];
    const l = { id, ...(castId ? { castId } : {}), text, speak, from: t };
    t += est(speak) + 14;
    return l;
  });
};
const lenOf = (dialogue, tail = 60) => {
  const last = dialogue[dialogue.length - 1];
  return last.from + est(last.speak) + tail;
};

const LONG = 3000;
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor, extra = {}) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor, ...extra });
const panel = (id, kind, anchor, extra = {}) => ({ id, kind, from: 0, durationInFrames: LONG, anchor, ...extra });

// ---------------------------------------------------------------- shared sets
const HOUSE = [2, 3.4, 0.4];
const FRONT = [3.25, 1.1, 7.7]; // between Sunny and Ton in front of the house
const ONGRID_CUT = (extra = {}) => ({ id: "energy-cutaway-house", options: { system: "on-grid", extraAppliances: ["water-heater"], ctSensor: true }, ...extra });
const HYBRID_CUT = (extra = {}) => ({ id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"], ctSensor: true }, ...extra });
const fixed = (from, subject, f, extra = {}) => ({ from, preset: "cutaway-reveal", subject, params: { start: f, end: f }, labels: false, ...extra });
const move = (from, subject, subject2, start, end, extra = {}) => ({ from, preset: "cutaway-reveal", subject, subject2, params: { start, end }, labels: false, ...extra });
/** Wide cutaway framing used in Stage 1 (whole house, garage equipment, meter + pole in frame). */
const WIDE_S = [3.0, 3.2, 0.2];
const WIDE = { distance: 24, height: 10, azimuth: 0.39, fov: 34 };
const METER_CLOSE = { distance: 9, height: 3, azimuth: 0.5, fov: 34 };
const GARAGE_S = [5.0, 2.2, -1.0];
const GARAGE = { distance: 22, height: 9, azimuth: 0.42, fov: 34 };
/** Appliance sets for the household demand examples (switches only; the kW comes from the scenario). */
const LOADS = {
  base: { "light-living": 1, tv: 1, "ac-living": 1, fridge: 1, "light-kitchen": 1, "rice-cooker": 0, washer: 0, "ac-bedroom": 0, "water-heater": 0 },
  four: { "rice-cooker": 1, washer: 1, "ac-bedroom": 1 },
  six: { "water-heater": 1 },
};
const LAND = { "16:9": "from the 9:16 shots" };

// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 final, 2026-12-15)
// Landscape is recomposed, never cropped: panels sit in a left column, so every cutaway camera aims ~K m to camera-left
// (along the screen-right vector at the shot's azimuth) and backs off a little — the house, meter and pole fill the right.
// Same shots, same line anchors, same timing lock as 9:16; only the framing changes.
const ANCHOR_XYZ = { roofArray: [0, 6.5, -0.8], inverter: [5.4, 1.75, -2.8], ctSensor: [9.3, 0.75, 2.55] };
const K169 = 4.2;
const BACK169 = 1.12;
const shiftL = (p, az, k = K169) => {
  const v = typeof p === "string" ? ANCHOR_XYZ[p] : p;
  return [+(v[0] - k * Math.cos(az)).toFixed(2), v[1], +(v[2] + k * Math.sin(az)).toFixed(2)];
};
const back = (f) => (f ? { ...f, distance: +(f.distance * BACK169).toFixed(2) } : f);
/** 16:9 version of a 9:16 cutaway shot list. */
const land = (shots, k = K169) => ({
  "16:9": {
    camera: {
      shots: shots.map((sh) => {
        const az = sh.params.end?.azimuth ?? sh.params.start?.azimuth ?? 0.39;
        return { ...sh, subject: shiftL(sh.subject, az, k), ...(sh.subject2 ? { subject2: shiftL(sh.subject2, az, k) } : {}), params: { ...sh.params, start: back(sh.params.start), end: back(sh.params.end) } };
      }),
    },
  },
});

// ---------------------------------------------------------------- OPENING A–D (mandatory house-first, D5)
// A 0–3 s whole house + panels · B 3–6 s to the roof: available 5 kW vs house 2 kW · C 6–10 s cutaway + Ton's question
// · D 10–15 s front of the house → Sunny + Ton. Zero-export state, so only solar → house flows (no answer shown yet).
const dAB = lines(4, "narr-o1", "narr-o2");
const sAB = {
  id: "oA-house",
  title: "A/B Whole house → rooftop: available 5 kW, house uses 2 kW",
  durationInFrames: lenOf(dAB, 16),
  environment: { id: "modern-thai-house" },
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: HOUSE, params: { start: { distance: 46, height: 20, azimuth: 0.66 }, end: { distance: 40, height: 18, azimuth: 0.6 } }, labels: false },
      { from: 0, onLine: "narr-o2", offset: -6, preset: "aerial-to-roof", subject: HOUSE, subject2: "arrayCenter", params: { start: { distance: 40, height: 18, azimuth: 0.6 }, end: { distance: 22, height: 11, azimuth: 0.4 } }, labels: false },
    ],
  },
  electrical: [key(ongrid(1, 2, false))],
  energyFlow: { labels: false },
  dialogue: dAB,
  overlays: [
    wtag("avail", "arrayCenter", "ผลิตได้ถึง {v}", { value: "pvAvailableKw", style: "large", from: 12 }),
    wtag("house", "houseEntry", "บ้านใช้ไฟ {v}", { value: "houseKw", style: "large", onLine: "narr-o2", offset: 18 }),
  ],
  claimIds: ["c-available-vs-actual"],
};

const dC = lines(8, "ton-o1");
const sC = {
  id: "oC-cutaway",
  title: "C Cutaway reveal: panels → inverter → house → meter → grid; where do the other 3 kW go?",
  durationInFrames: lenOf(dC, 36),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: ONGRID_CUT(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "inverter", [3.6, 3.6, 0.2], { distance: 11, height: 6, azimuth: 0.39 }, { distance: 30, height: 13, azimuth: 0.39, fov: 33 })] },
  formats: LAND,
  electrical: [key(ongrid(1, 2, false))],
  energyFlow: { labels: false },
  dialogue: dC,
  overlays: [
    wtag("pv", "roofArray", "ผลิตได้ถึง {v}", { value: "pvAvailableKw", color: "solarDC", from: 4 }),
    wtag("house", "livingRoom", "บ้านใช้ไฟ {v}", { value: "houseKw", from: 16 }),
    wtag("meter", "meter", "มิเตอร์การไฟฟ้า", { color: "utilityGridAC", from: 28 }),
    wtag("left", "utilityPole", "อีก 3 kW ?", { style: "large", color: "solarDC", onLine: "ton-o1", offset: 20 }),
    hook("q", "ผลิตได้ 5 kW ใช้แค่ 2 kW\nที่เหลือไปไหน?", [0.5, 0.06], { onLine: "ton-o1", offset: 6, layouts: { "16:9": { anchor: [0.25, 0.1] } } }),
  ],
  claimIds: ["c-available-vs-actual"],
};

const dD = lines(30, "sunny-o1");
const SUNNY_FRONT = { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: 0.25 }] };
const TON_FRONT = { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.45 }] };
const sD = {
  id: "oD-characters",
  title: "D House front → Sunny + Ton",
  durationInFrames: lenOf(dD, 24),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: { id: "modern-thai-house" },
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: FRONT, params: { end: { distance: 7, height: 0.9, azimuth: 0.08 } }, labels: false }] },
  formats: { "16:9": { camera: { shots: [{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: [3.25, 1.4, 7.7], params: { end: { distance: 9.5, height: 1.6, azimuth: 0.08, fov: 34 } }, labels: false }] } } },
  characters: [
    { ...SUNNY_FRONT, clips: [{ clip: "wave", from: 0, onLine: "sunny-o1", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-o1", offset: 50, durationInFrames: 80 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: [3.25, 1.2, 14] }] },
    { ...TON_FRONT, clips: [{ clip: "nod", from: 0, onLine: "sunny-o1", offset: 40, durationInFrames: 30 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key(ongrid(1, 2, false))],
  energyFlow: { labels: false },
  dialogue: dD,
  overlays: [],
  claimIds: [],
};

// ---------------------------------------------------------------- S02 solar = house (grid idle)
const d2 = lines(10, "narr-01");
const s02 = {
  id: "s02-balanced",
  title: "S02 Solar 2 kW = house 2 kW, nothing through the grid connection",
  durationInFrames: lenOf(d2, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: ONGRID_CUT({ states: [{ frame: 0, values: LOADS.base, transitionFrames: 0 }] }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "roofArray", WIDE_S, { distance: 14, height: 6, azimuth: 0.39, fov: 34 }, WIDE)] },
  formats: LAND,
  electrical: [key(ongrid(0.4, 2, true))],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d2,
  overlays: [
    wtag("pv", "roofArray", "โซลาร์ผลิต {v}", { value: "pvActualKw", color: "solarDC", style: "large", from: 10 }),
    wtag("house", "livingRoom", "บ้านใช้ไฟ {v}", { value: "houseKw", style: "large", onLine: "narr-01", offset: 30 }),
    panel("ct", "grid-point", [0.5, 0.74], { onLine: "narr-01", offset: 60, layouts: { "16:9": { anchor: [0.22, 0.7] } } }),
  ],
  claimIds: ["c-self-consumption"],
};

// ---------------------------------------------------------------- S03 export permitted
const d3 = lines(10, "narr-02", "sunny-02", "ton-02");
const s03 = {
  id: "s03-export",
  title: "S03 More sun: 3 kW surplus exported through the meter (export permitted)",
  durationInFrames: lenOf(d3, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: ONGRID_CUT({ states: [{ frame: 0, values: LOADS.base, transitionFrames: 0 }] }),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      fixed(0, WIDE_S, WIDE),
      move(0, WIDE_S, [8.2, 2.4, 2.4], WIDE, { distance: 15, height: 6, azimuth: 0.45, fov: 34 }, { onLine: "narr-02", offset: 70 }),
      fixed(0, WIDE_S, WIDE, { onLine: "ton-02" }),
    ],
  },
  formats: LAND,
  electrical: [key(ongrid(0.4, 2, true)), key(ongrid(1, 2, true), { onLine: "narr-02", offset: 20, transitionFrames: 24 })],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d3,
  overlays: [
    wtag("pv", "roofArray", "โซลาร์ผลิต {v}", { value: "pvActualKw", color: "solarDC", style: "large", onLine: "narr-02", offset: 20 }),
    wtag("exp", "utilityPole", "ส่งไฟออก {v}", { value: "gridKw", color: "utilityGridAC", style: "large", onLine: "narr-02", offset: 60, untilLine: "sunny-02" }),
    panel("ct", "grid-point", [0.5, 0.74], { onLine: "narr-02", offset: 60, layouts: { "16:9": { anchor: [0.22, 0.7] } } }),
    hook("money", "ส่งไฟออก ≠ ได้เงินอัตโนมัติ\nต้องเข้าโครงการรับซื้อ และได้รับอนุมัติ", [0.5, 0.06], { onLine: "sunny-02", offset: 10, untilLine: "ton-02", layouts: { "16:9": { anchor: [0.26, 0.1] } } }),
  ],
  claimIds: ["c-export-permitted", "c-export-not-income"],
};

// ---------------------------------------------------------------- S04 zero export (CT → inverter reduces output)
const d4 = lines(10, "sunny-03", "narr-03", "sunny-04");
const s04 = {
  id: "s04-zero-export",
  title: "S04 Zero Export: CT at the connection point → inverter output follows the house (2 kW); 3 kW not drawn",
  durationInFrames: lenOf(d4, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: ONGRID_CUT({ states: [{ frame: 0, values: LOADS.base, transitionFrames: 0 }] }),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      fixed(0, WIDE_S, WIDE),
      move(0, WIDE_S, "ctSensor", WIDE, METER_CLOSE, { onLine: "narr-03" }),
      move(0, "ctSensor", WIDE_S, METER_CLOSE, WIDE, { onLine: "sunny-04" }),
    ],
  },
  formats: LAND,
  // export → zero export: export falls to 0 while the inverter lowers its output to the house demand
  electrical: [key(ongrid(1, 2, true)), key(ongrid(1, 2, false), { onLine: "sunny-03", offset: 50, transitionFrames: 30 })],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d4,
  overlays: [
    panel("ct", "grid-point", [0.5, 0.74], { from: 0, layouts: { "16:9": { anchor: [0.22, 0.7] } } }),
    wtag("ct3d", "ctSensor", "CT วัดที่จุดเชื่อมต่อ {v}", { value: "gridPointKw", color: "utilityGridAC", style: "large", onLine: "narr-03", offset: 20, untilLine: "sunny-04" }),
    wtag("inv", "inverter", "อินเวอร์เตอร์ปรับกำลังผลิต", { color: "inverterAC", onLine: "narr-03", offset: 140, untilLine: "sunny-04" }),
    panel("pv", "pv-capacity", [0.5, 0.06], { text: "โซลาร์: ผลิตได้ vs ผลิตจริง", onLine: "sunny-04", offset: 0, layouts: { "16:9": { anchor: [0.24, 0.12] } } }),
  ],
  claimIds: ["c-zero-export-control", "c-unused-not-wasted"],
};

// ---------------------------------------------------------------- S05 more appliances (examples A/B/C)
const d5 = lines(10, "ton-03", "sunny-05", "narr-04");
const s05 = {
  id: "s05-more-load",
  title: "S05 Zero Export follows the load: A 2 kW → B 4 kW (1 kW unused, D4) → C 6 kW (1 kW from the grid)",
  durationInFrames: lenOf(d5, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: ONGRID_CUT({
    states: [
      { frame: 0, values: LOADS.base, transitionFrames: 0 },
      { frame: 0, onLine: "sunny-05", offset: 30, values: LOADS.four, transitionFrames: 6 },
      { frame: 0, onLine: "narr-04", offset: 20, values: LOADS.six, transitionFrames: 6 },
    ],
  }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, [1.6, 3.0, 0.2], { distance: 22, height: 9, azimuth: 0.36, fov: 34 })] },
  formats: LAND,
  electrical: [
    key(ongrid(1, 2, false)),
    key(ongrid(1, 4, false), { onLine: "sunny-05", offset: 30, transitionFrames: 20 }),
    key(ongrid(1, 6, false), { onLine: "narr-04", offset: 20, transitionFrames: 20 }),
  ],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d5,
  overlays: [
    wtag("house", "livingRoom", "บ้านใช้ไฟ {v}", { value: "houseKw", style: "large", from: 10 }),
    wtag("imp", "meter", "ดึงจากการไฟฟ้า {v}", { value: "gridKw", color: "utilityGridAC", onLine: "narr-04", offset: 40 }),
    panel("pv", "pv-capacity", [0.5, 0.06], { text: "โซลาร์: ผลิตได้ vs ผลิตจริง", style: "compact", from: 0, layouts: { "16:9": { anchor: [0.24, 0.12] } } }),
    panel("ct", "grid-point", [0.5, 0.76], { style: "compact", from: 0, layouts: { "16:9": { anchor: [0.22, 0.72] } } }),
  ],
  claimIds: ["c-zero-export-follows-load", "c-import-when-short"],
};

// ---------------------------------------------------------------- S06 hybrid: surplus charges the battery
const d6 = lines(10, "ton-04", "sunny-06");
const s06 = {
  id: "s06-battery-charge",
  title: "S06 Hybrid + battery (example 10 kWh, SOC 60 %): 3 kW surplus charges the battery, no export",
  durationInFrames: lenOf(d6, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: HYBRID_CUT({ states: [{ frame: 0, values: LOADS.base, transitionFrames: 0 }] }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, WIDE_S, GARAGE_S, WIDE, GARAGE, { onLine: "sunny-06" })] },
  formats: LAND,
  electrical: [key(hybrid(1, 2, 0.6))],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d6,
  overlays: [
    wtag("bat", "battery", "ชาร์จแบตเตอรี่ {v}", { value: "batteryKw", color: "batteryDC", style: "large", onLine: "sunny-06", offset: 30 }),
    wtag("batex", "battery", "แบตเตอรี่ตัวอย่าง 10 kWh", { color: "batteryDC", onLine: "ton-04", offset: 20, lift: 175 }),
    panel("prio", "priority-card", [0.5, 0.05], { text: "Hybrid: ไฟจากโซลาร์ไปไหนก่อน", onLine: "sunny-06", offset: 10, layouts: { "16:9": { anchor: [0.24, 0.1] } } }),
  ],
  claimIds: ["c-battery-charge", "c-battery-example"],
};

// ---------------------------------------------------------------- S07 battery full → output reduced (simulated clock, midday light, D7)
const d7 = lines(10, "narr-05", "sunny-07");
const S07_FRAMES = 150; // 12:40 → 14:10 simulated (SOC 60 % → 100 % at 2.85 kW stored ≈ 1.4 h)
const s07 = {
  id: "s07-battery-full",
  title: "S07 Battery full (simulated 12:40 → 14:10, sun unchanged): inverter output drops to the house 2 kW",
  durationInFrames: lenOf(d7, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: HYBRID_CUT({ states: [{ frame: 0, values: LOADS.base, transitionFrames: 0 }] }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, GARAGE_S, GARAGE), move(0, GARAGE_S, WIDE_S, GARAGE, WIDE, { onLine: "sunny-07" })] },
  formats: LAND,
  clock: [{ frame: 0, onLine: "narr-05", time: "12:40" }, { frame: 0, onLine: "narr-05", offset: S07_FRAMES, time: "14:10" }],
  electrical: [key(hybrid(1, 2, 0.6))],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d7,
  overlays: [
    panel("clock", "clock-badge", [0.5, 0.0], { text: "เวลาจำลอง", layouts: { "16:9": { anchor: [0.5, 0.02] } } }),
    wtag("soc", "battery", "แบตเตอรี่ {v}", { value: "batterySoc", color: "batteryDC", style: "large" }),
    // the priority card already shows the reduced output (3 kW) once the battery is full
    panel("prio", "priority-card", [0.5, 0.135], { text: "Hybrid: ไฟจากโซลาร์ไปไหนก่อน", layouts: { "16:9": { anchor: [0.24, 0.14] } } }),
  ],
  claimIds: ["c-battery-full-reduce", "c-sizing"],
};

// ---------------------------------------------------------------- S08 summary (3 cards), permission, teaser
const d8 = lines(10, "narr-06", "ton-05", "sunny-08");
const s08 = {
  id: "s08-summary",
  title: "S08 Permission line, three configurations compared, EP008 teaser",
  durationInFrames: lenOf(d8, 70),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: { id: "modern-thai-house" },
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: HOUSE, params: { start: { distance: 40, height: 18, azimuth: 0.6 }, end: { distance: 36, height: 16, azimuth: 0.52 } }, labels: false },
      { from: 0, onLine: "ton-05", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
      { from: 0, onLine: "sunny-08", offset: 50, preset: "house-zoom-out", subject: FRONT, subject2: HOUSE, params: { start: { distance: 5, height: 0.6, azimuth: 0.15, fov: 36 }, end: { distance: 36, height: 15, azimuth: 0.55, fov: 34 } }, labels: false },
    ],
  },
  formats: wideS08(),
  characters: [
    { ...SUNNY_FRONT, keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }], clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-08", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-08", offset: 60, durationInFrames: 70 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_FRONT, keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }], clips: [{ clip: "nod", from: 0, onLine: "ton-05", offset: 20, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key(ongrid(1, 2, false))],
  energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
  dialogue: d8,
  overlays: [
    hook("perm", "ส่งไฟออกหรือไม่ ก็ต้องขออนุญาตเชื่อมต่อก่อน", [0.5, 0.06], { onLine: "narr-06", offset: 10, untilLine: "ton-05", layouts: { "16:9": { anchor: [0.5, 0.08] } } }),
    {
      id: "compare", kind: "compare-cards", from: 0, onLine: "ton-05", durationInFrames: LONG, untilLine: "sunny-08", anchor: [0.5, 0.04], layouts: { "16:9": { anchor: [0.24, 0.47] } },
      cases: [
        { label: "อนุญาตส่งไฟออก", note: "ไฟส่วนเกินไหลผ่านมิเตอร์ไปยังการไฟฟ้า", scenario: ongrid(1, 2, true) },
        { label: "Zero Export", note: "อินเวอร์เตอร์ผลิตเท่าที่บ้านใช้", scenario: ongrid(1, 2, false) },
        { label: "Hybrid + แบตเตอรี่", note: "เก็บไฟส่วนเกินไว้ในแบตเตอรี่ก่อน", scenario: hybrid(1, 2, 0.6) },
      ],
    },
    hook("next", "ตอนหน้า: String Inverter vs Microinverter", [0.5, 0.1], { onLine: "sunny-08", offset: 50, layouts: { "16:9": { anchor: [0.5, 0.1] } } }),
  ],
  claimIds: ["c-permission", "c-summary"],
};
function wideS08() {
  return {
    "16:9": {
      camera: {
        shots: [
          { from: 0, preset: "house-aerial", subject: [5.5, 3.4, 0.4], params: { start: { distance: 40, height: 18, azimuth: 0.6 }, end: { distance: 36, height: 16, azimuth: 0.52 } }, labels: false },
          { from: 0, onLine: "ton-05", preset: "orbit-around-equipment", subject: [1.25, 1.2, 8.1], params: { distance: 5.0, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 }, labels: false },
          { from: 0, onLine: "sunny-08", offset: 50, preset: "house-zoom-out", subject: [2.4, 1.2, 7.7], subject2: HOUSE, params: { start: { distance: 4.6, height: 0.3, azimuth: 0.35, fov: 44 }, end: { distance: 36, height: 15, azimuth: 0.55, fov: 34 } }, labels: false },
        ],
      },
    },
  };
}

const scenes = [sAB, sC, sD, s02, s03, s04, s05, s06, s07, s08];
// 16:9 recomposition (2026-12-15): cutaway scenes reuse their 9:16 shots, re-aimed for the left panel column.
for (const s of scenes) if (s.formats === LAND) s.formats = land(s.camera.shots);

const episode = {
  schemaVersion: 1,
  id: "ep007-zero-export",
  title: "ไฟโซลาร์ส่วนเกินไปไหน?",
  topic:
    "Where surplus rooftop solar goes, and Zero Export: when PV available exceeds the house demand the surplus can be exported (only if permitted), stored in a battery (hybrid, below full and within the charge limit), or — with zero export and no storage room — the inverter reduces its output to match the house (the rest is generation not drawn, not energy wasted). A CT / smart meter at the grid connection point measures import/export and the inverter adjusts. Zero export is a control function in normal operation, separate from anti-islanding protection. Grid-connected solar needs a connection application whether or not it exports; no thresholds or buyback rates are stated.",
  language: "th",
  aspectRatio: "9:16",
  formats: ["16:9"],
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  subtitles: { enabled: true, maxCharsPerLine: 26, maxLines: 2, speakerNames: false },
  audio: [{ id: "bed", kind: "music", asset: "music-bright-bed", from: 0, volume: 0.3, fadeInFrames: 20, fadeOutFrames: 45, duckUnderDialogue: true }],
  audioMix: { dialogueVolume: 1, duckTo: 0.25, duckRampFrames: 8 },
  branding: { showLogo: true },
  scenes,
  references: [
    { id: "r-mea-selfuse", title: "MEA: self-use generators in parallel — application, inspection, connection; reverse-power device conditions (notice 10 Apr 2025)", source: "MEA (utility, official)", url: "https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX" },
    { id: "r-pea-regulation", title: "PEA grid connection regulations (self-use connections designed not to export)", source: "PEA (utility, official)", url: "https://www.pea.co.th/business-partner/regulation" },
    { id: "r-pea-ppim", title: "PEA PPIM — self-use DG application (DG-SELF)", source: "PEA (utility, official)", url: "https://ppim.pea.co.th/app/v2/emr/project/parallel/DG-SELF" },
    { id: "r-sungrow-zero", title: "Zero export: meter at the grid connection point, inverter limits feed-in", source: "Sungrow (manufacturer documentation)", url: "https://info-support.sungrowpower.com/product-materials/ef49ce80-425a-4a13-b805-b90bd2271866/GUID-95D9D42B-B7B3-4A78-8F0B-1B3CE881F779.html" },
    { id: "r-huawei-export", title: "Export limitation parameters (grid-connection-point meter)", source: "Huawei SUN2000 (manufacturer documentation)", url: "https://support.huawei.com/enterprise/en/doc/EDOC1100059932/67bed395/setting-export-limitation-parameters" },
    { id: "r-nepc-buyback", title: "NEPC-approved residential buyback reported (final ERC rules not verified — no rate used)", source: "ThaiPublica (news)", url: "https://thaipublica.org/2026/04/nepc-solar-rooftop-buyback-rate-2-20-baht/" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-available-vs-actual", text: "แดดดีผลิตได้ถึง 5 kW แต่ผลิตจริงขึ้นกับการใช้ไฟและการตั้งค่า (ค่าตัวอย่าง)", meaning: "Available PV (sunlight × rating) differs from actual inverter output when the surplus cannot go anywhere.", referenceIds: ["r-sungrow-zero", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-self-consumption", text: "ผลิตพอดีกับที่ใช้ ไฟจากโซลาร์ถูกใช้ในบ้านทั้งหมด", meaning: "Balanced: no import/export at the connection point.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-export-permitted", text: "ไฟส่วนเกินไหลผ่านมิเตอร์ไปยังระบบการไฟฟ้า เฉพาะเมื่อได้รับอนุญาตให้ส่งไฟออก", meaning: "Export only where permitted by the utility connection agreement; never assumed.", referenceIds: ["r-mea-selfuse", "r-pea-regulation"], status: "needs-human-review" },
    { id: "c-export-not-income", text: "ส่งไฟออก ไม่ได้แปลว่าได้เงิน ต้องเข้าโครงการรับซื้อและได้รับอนุมัติ", meaning: "Income requires an approved purchase programme; no rate stated (D3).", referenceIds: ["r-nepc-buyback"], status: "needs-human-review" },
    { id: "c-zero-export-control", text: "CT หรือ Smart Meter ที่จุดเชื่อมต่อ วัดไฟเข้า-ออก แล้วอินเวอร์เตอร์ปรับกำลังผลิต", meaning: "Zero export control loop (normal operation), separate from anti-islanding protection.", referenceIds: ["r-sungrow-zero", "r-huawei-export"], status: "needs-human-review" },
    { id: "c-unused-not-wasted", text: "3 kW คือกำลังผลิตที่ไม่ได้ดึงมาใช้ ไม่ใช่ไฟที่ผลิตแล้วทิ้ง", meaning: "Curtailed potential is never generated; it is not a flow.", referenceIds: ["r-sungrow-zero"], status: "needs-human-review" },
    { id: "c-zero-export-follows-load", text: "บ้านใช้มากขึ้น อินเวอร์เตอร์ผลิตเพิ่มตามแดดที่มี", meaning: "Output follows the load up to the available PV.", referenceIds: ["r-sungrow-zero"], status: "needs-human-review" },
    { id: "c-import-when-short", text: "ถ้าบ้านใช้มากกว่าที่โซลาร์ผลิตได้ ส่วนที่ขาดดึงจากการไฟฟ้า", meaning: "Import covers the shortfall.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-battery-charge", text: "ระบบ Hybrid นำไฟส่วนเกินไปชาร์จแบตเตอรี่ ถ้ายังไม่เต็มและรับกำลังชาร์จได้", meaning: "Charging from PV surplus below max SOC and within the charge limit.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-battery-example", text: "แบตเตอรี่ตัวอย่าง 10 kWh ชาร์จได้ 5 kW ประสิทธิภาพ 95 %", meaning: "Illustrative battery reused from EP003 (D6); not a product.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-battery-full-reduce", text: "แบตเตอรี่เต็มและไม่ส่งไฟออก อินเวอร์เตอร์ลดกำลังผลิตเหลือเท่าที่บ้านใช้", meaning: "Battery full + zero export → output reduced.", referenceIds: ["r-sungrow-zero"], status: "needs-human-review" },
    { id: "c-sizing", text: "เลือกขนาดโซลาร์และแบตเตอรี่ให้เหมาะกับการใช้ไฟของบ้าน", meaning: "General advice; no sizing figures.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-permission", text: "ไม่ว่าจะส่งไฟออกหรือไม่ โซลาร์ที่ต่อกับการไฟฟ้า ต้องขออนุญาตเชื่อมต่อก่อน", meaning: "MEA and PEA both require an application for grid-parallel self-use systems; no thresholds stated (D2).", referenceIds: ["r-mea-selfuse", "r-pea-ppim"], status: "needs-human-review" },
    { id: "c-summary", text: "ไฟส่วนเกินจะไปไหน ขึ้นกับอุปกรณ์ การตั้งค่า และเงื่อนไขการไฟฟ้า", meaning: "Summary.", referenceIds: ["r-mea-selfuse", "r-sungrow-zero"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "owner", at: "2026-12-14", note: "Stage 1 approved (D1–D10). Stage 2 built from the approved lines; claims await human verification." }] },
};

const out = path.join(root, "src/episodes/ep007-zero-export.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
