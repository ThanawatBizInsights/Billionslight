#!/usr/bin/env node
/**
 * EP008 — String Inverter กับ Microinverter ต่างกันอย่างไร? (ep008-inverter-comparison)
 * Builds src/episodes/ep008-inverter-comparison.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep008-stage1-plan.md, D1–D9 + cover A approved 2026-12-16).
 *
 *   npx tsx scripts/episodes/build-ep008.mjs      (tsx: imports the engine's PV module model + roof geometry)
 *
 * Two identical houses (10 × 500 W, same sun, same 4.85 kW load) run INDEPENDENT simulations through electrical
 * keyframe `systems`: a = one series string on a central string inverter, b = one microinverter per module (D5; the
 * caption says a unit may serve several modules). Everything on screen (module tiles, monitor values, flows) is
 * derived from `simulateArray` (src/engine/energy-flow/pv-array.ts) — a SIMPLIFIED, labelled-illustrative model.
 * Shading is QUALITATIVE on screen (D4): module brightness only, no kW or % for the shade scene.
 * The moving tree shadow and the shading inputs come from the SAME path (shadowAt → shadeFromEllipse on the
 * house's real module centres), so the picture and the numbers cannot drift apart (tested).
 * Battery is on cards only (D6). No technician model exists, so roof access is a caption (D7 flagged to the owner).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EP008_LINES } from "./ep008-lines.mjs";
import { shadowAt, shadeFromEllipse } from "../../src/engine/energy-flow/pv-array.ts";
import { SOLAR_HOUSE_MODULES } from "../../src/engine/environments/ModernSolarHouse.tsx";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative systems (Stage 1, D4/D5)
const MODULES = 10;
const MODULE_W = 500;
const HOUSE_KW = 4.85; // = unshaded AC output of both systems, so the clear-sky case shows no import / export
/** Shared conditions for both houses (same sun, same load; grid-tied, export not assumed). */
export const shared = (irr = 1) => ({
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: HOUSE_KW, exportPermitted: false,
});
const arr = (architecture, shading) => ({ architecture, modules: MODULES, moduleRatedW: MODULE_W, ...(shading && Object.keys(shading).length ? { shading } : {}) });
/** Per-house patches: a = string inverter (one string, one MPPT), b = one microinverter per module. */
export const systems = (shading) => ({ a: { pvArray: arr("string", shading) }, b: { pvArray: arr("micro", shading) } });
const key = (extra = {}, shading) => ({ frame: 0, scenario: shared(), systems: systems(shading), transitionFrames: 0, ...extra });

// ---------------------------------------------------------------- the moving tree shadow (house-local roof coordinates)
/** Same path on both roofs (fair comparison). Trees stand west of each house at the same relative spot. */
export const SHADOW_PATH = { from: [-5.0, -1.5], to: [-2.5, -1.4], rx: 1.3, rz: 1.0 };
export const SHADOW_STEPS = [0, 0.25, 0.5, 0.75, 1];
export const shadeAt = (t) => shadeFromEllipse(SOLAR_HOUSE_MODULES, shadowAt(SHADOW_PATH, t));
const SHADOW_STEP_FRAMES = 36;
const GAP = 24; // twin-solar-houses
const CGAP = 19; // twin-cutaway-houses
const TREES = [{ x: -6.4, z: -1.2, height: 14, spread: 3.8 }, { x: GAP - 6.4, z: -1.2, height: 14, spread: 3.8 }];

/** Example fault for the monitoring scene: module 7 underperforming (same on both houses). */
export const FAULT = { 7: 0.75 };

// ---------------------------------------------------------------- dialogue (approved lines; mock spacing until the timing lock)
const BY_ID = Object.fromEntries(EP008_LINES.map(([id, castId, , text, speak]) => [id, { id, castId, text, speak }]));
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
const fixed = (from, preset, subject, f, extra = {}) => ({ from, preset, subject, params: { start: f, end: f }, labels: false, ...extra });
const move = (from, preset, subject, subject2, start, end, extra = {}) => ({ from, preset, subject, subject2, params: { start, end }, labels: false, ...extra });

// ---------------------------------------------------------------- shared sets
const TWIN = (a = {}, b = { microinverters: true }, extra = {}) => ({ id: "twin-solar-houses", options: { a, b, ...extra } });
const CUT = (b = {}) => ({ id: "twin-cutaway-houses", options: { pvCols: 5, a: {}, b: { microinverters: true, centralInverter: false, ...b } } });
// Stage 1 framings (D3: diagonal twin view in 9:16)
const AERIAL_S = [GAP / 2 + 1, 2.5, 0.5];
const AERIAL = { distance: 46, height: 30, azimuth: 0.92, fov: 44 };
const ROOFS_S = [GAP / 2 - 0.9, 6.5, -1];
const ROOFS = { distance: 38, height: 22, azimuth: 0.95, fov: 42 };
const CUT_S = [CGAP / 2 + 1.6, 2.6, 0];
const CUT_F = { distance: 38, height: 22, azimuth: 1.0, fov: 46 };
// single-house cutaway A (EP007 wide framing) and the roof of house B
const A_S = [3.0, 3.2, 0.2];
const A_WIDE = { distance: 24, height: 10, azimuth: 0.39, fov: 34 };
const A_ROOF = { distance: 14, height: 7, azimuth: 0.39, fov: 34 };
const B_ROOF_S = [GAP - 0.9, 6.6, -1.1];
const B_ROOF = { distance: 9, height: 5.5, azimuth: 0.35, fov: 36 };
// Sunny + Ton in front of house A (the proven EP007 spot; house B stays in the wide shots)
const SUNNY_POS = [3.9, 0, 7.8];
const TON_POS = [2.6, 0, 7.6];
const FRONT = [3.25, 1.1, 7.7];
const SUNNY_AT = (rotationY = -0.3) => ({ castId: "sunny", keyframes: [{ frame: 0, position: SUNNY_POS, rotationY }] });
const TON_AT = (rotationY = 0.45) => ({ castId: "ton", keyframes: [{ frame: 0, position: TON_POS, rotationY }] });
const TABLET = [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }];

// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 final, 2026-12-16)
// Landscape is recomposed, never cropped: the twin shots look at the houses from the front so A sits left and B right
// (the 9:16 diagonal stacks them); module grids sit above their own house; two-shots reuse the EP007 landscape framing
// of the same front-of-house spot (characters right, cards in a left column). Same shots, line anchors and timing lock.
const W = (shots) => ({ "16:9": { camera: { shots } } });
const AERIAL_S169 = [GAP / 2, 2.5, 0.5];
const AERIAL169 = { distance: 42, height: 20, azimuth: 0.22, fov: 40 };
const ROOFS_S169 = [GAP / 2, 5.6, -1];
const ROOFS169 = { distance: 33, height: 15, azimuth: 0.18, fov: 38 };
const CUT_S169 = [CGAP / 2 + 0.6, 2.8, 0];
const CUT169 = { distance: 33, height: 15, azimuth: 0.24, fov: 42 };
const TWO_S169 = [1.25, 1.2, 8.1];
const TWO169 = { distance: 5.0, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 };
const two169 = (from, extra = {}) => ({ from, preset: "orbit-around-equipment", subject: TWO_S169, params: TWO169, labels: false, ...extra });
const L = (anchor) => ({ layouts: { "16:9": { anchor } } });

// ---------------------------------------------------------------- OPENING A–D (mandatory house-first)
// A 0–3 s both houses · B 3–6 s both roofs (same 10 × 500 W) · C 6–10 s twin cutaway (central inverter vs micros,
// live per-house flows) · D 10–15 s → Sunny + Ton between the houses.
const dAB = lines(4, "narr-o1", "narr-o2");
const sAB = {
  id: "oA-houses",
  title: "A/B Two identical houses → both roofs: 10 × 500 W, same sun",
  durationInFrames: lenOf(dAB, 16),
  environment: TWIN(),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: AERIAL_S, params: { start: { ...AERIAL, distance: 50, height: 32 }, end: AERIAL }, labels: false },
      move(0, "aerial-to-roof", AERIAL_S, ROOFS_S, AERIAL, ROOFS, { onLine: "narr-o2", offset: -6 }),
    ],
  },
  formats: W([
    { from: 0, preset: "house-aerial", subject: AERIAL_S169, params: { start: { ...AERIAL169, distance: 46, height: 22 }, end: AERIAL169 }, labels: false },
    move(0, "aerial-to-roof", AERIAL_S169, ROOFS_S169, AERIAL169, ROOFS169, { onLine: "narr-o2", offset: -6 }),
  ]),
  electrical: [key()],
  energyFlow: { labels: false },
  dialogue: dAB,
  overlays: [
    wtag("a", "frontStepsA", "บ้าน A", { style: "large", from: 10, untilLine: "narr-o2" }),
    wtag("b", "frontStepsB", "บ้าน B", { style: "large", from: 10, untilLine: "narr-o2" }),
    wtag("pa", "arrayCenterA", "10 แผง × 500 W", { style: "large", color: "solarDC", onLine: "narr-o2", offset: 14 }),
    wtag("pb", "arrayCenterB", "10 แผง × 500 W", { style: "large", color: "solarDC", onLine: "narr-o2", offset: 14 }),
  ],
  claimIds: ["c-identical"],
};

const dC = lines(8, "narr-o3");
const sC = {
  id: "oC-cutaway",
  title: "C Twin cutaway: A sends DC to a central inverter · B converts to AC under the panels (live per-house flows)",
  durationInFrames: lenOf(dC, 40),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: CUT({ revealPanel: { row: 1, col: 2, lift: 0.95 } }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "cutaway-reveal", CUT_S, CUT_S, { ...CUT_F, distance: 32, height: 18 }, CUT_F)] },
  formats: W([move(0, "cutaway-reveal", CUT_S169, CUT_S169, { ...CUT169, distance: 28, height: 13 }, CUT169)]),
  electrical: [key()],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: dC,
  overlays: [
    wtag("inv", "inverterA", "A: อินเวอร์เตอร์ส่วนกลาง", { color: "inverterAC", from: 8 }),
    wtag("micro", "roofArrayB", "B: Microinverter ใต้แผง", { color: "inverterAC", from: 20 }),
    hook("q", "แผงเหมือนกัน\nแต่อินเวอร์เตอร์ต่างกัน!", [0.5, 0.06], { onLine: "narr-o3", offset: 10 }),
  ],
  claimIds: ["c-architectures"],
};

const dD = lines(30, "ton-o1", "sunny-o1");
const sD = {
  id: "oD-characters",
  title: "D Between the houses → Sunny + Ton",
  durationInFrames: lenOf(dD, 24),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: TWIN(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "house-to-characters", subject: AERIAL_S, subject2: FRONT, params: { start: { distance: 26, height: 9, azimuth: 0.5 }, end: { distance: 7, height: 0.9, azimuth: 0.08 } }, labels: false }] },
  formats: W([{ from: 0, preset: "house-to-characters", subject: AERIAL_S169, subject2: TWO_S169, params: { start: AERIAL169, end: TWO169 }, labels: false }]),
  characters: [
    { ...SUNNY_AT(-0.2), clips: [{ clip: "wave", from: 0, onLine: "sunny-o1", durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }, { frame: 0, onLine: "sunny-o1", target: [3.25, 1.2, 14] }] },
    { ...TON_AT(0.45), clips: [{ clip: "scratch-head", from: 0, onLine: "ton-o1", durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key()],
  energyFlow: { labels: false },
  dialogue: dD,
  overlays: [hook("t", "String Inverter\nกับ Microinverter\nต่างกันยังไง?", [0.5, 0.07], { onLine: "ton-o1", offset: 6, untilLine: "sunny-o1", ...L([0.27, 0.12]) })],
  claimIds: [],
};

// ---------------------------------------------------------------- S02 DC → AC (house A cutaway)
const d2 = lines(10, "narr-01", "sunny-01");
const s02 = {
  id: "s02-dc-ac",
  title: "S02 Panels make DC, the house uses AC; the inverter converts (house A, live flows with DC / AC labels)",
  durationInFrames: lenOf(d2, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: CUT(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "cutaway-reveal", "roofArrayA", A_S, A_ROOF, A_WIDE), fixed(0, "cutaway-reveal", "inverterA", { distance: 9, height: 3, azimuth: 0.45, fov: 34 }, { onLine: "sunny-01" })] },
  electrical: [key()],
  energyFlow: { labels: true, pathScale: 1.4, labelText: { "a/pv-inverter": "ไฟ DC", "a/inverter-house": "ไฟ AC" } },
  dialogue: d2,
  overlays: [
    wtag("dc", "roofArrayA", "แผงผลิตไฟ DC", { color: "solarDC", style: "large", from: 10, untilLine: "sunny-01" }),
    wtag("inv", "inverterA", "อินเวอร์เตอร์: DC → AC", { color: "inverterAC", style: "large", onLine: "sunny-01", offset: 10 }),
  ],
  claimIds: ["c-dc-ac"],
};

// ---------------------------------------------------------------- S03 house A: string → central inverter (conceptual)
const d3 = lines(10, "narr-02");
const s03 = {
  id: "s03-string",
  title: "S03 House A: modules in series (a String) → DC down to the central inverter — conceptual, not a wiring plan",
  durationInFrames: lenOf(d3, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: CUT(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "cutaway-reveal", "roofArrayA", "inverterA", A_ROOF, { distance: 16, height: 6, azimuth: 0.42, fov: 34 })] },
  formats: W([move(0, "cutaway-reveal", [-2.6, 5.6, 0.6], [1.2, 2.6, -0.6], { ...A_ROOF, distance: 16 }, { distance: 18, height: 6, azimuth: 0.42, fov: 34 })]),
  electrical: [key()],
  energyFlow: { labels: true, pathScale: 1.4, labelText: { "a/pv-inverter": "DC จาก String" } },
  dialogue: d3,
  overlays: [
    panel("grid", "module-grid", [0.5, 0.05], { system: "a", text: "บ้าน A: 1 String (แนวคิด)", from: 20, ...L([0.2, 0.13]) }),
    hook("note", "ภาพแนวคิด ไม่ใช่แบบติดตั้งจริง", [0.5, 0.9], { from: 20, ...L([0.74, 0.06]) }),
    wtag("inv", "inverterA", "อินเวอร์เตอร์ส่วนกลาง", { color: "inverterAC", onLine: "narr-02", offset: 120 }),
  ],
  claimIds: ["c-string"],
};

// ---------------------------------------------------------------- S04 house B: microinverter under the panel
const d4 = lines(10, "narr-03", "sunny-02");
const s04 = {
  id: "s04-micro",
  title: "S04 House B: a panel lifts to show the microinverter; AC from the roof (a unit may serve one or several modules)",
  durationInFrames: lenOf(d4, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TWIN({}, { microinverters: true, revealPanel: { row: 1, col: 2, lift: 0.95 } }),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "roof-orbit", B_ROOF_S, B_ROOF_S, { ...B_ROOF, distance: 13, height: 8, azimuth: 0.6 }, B_ROOF)] },
  electrical: [key()],
  energyFlow: { labels: false },
  dialogue: d4,
  overlays: [
    wtag("micro", "arrayCenterB", "Microinverter: DC → AC บนหลังคา", { color: "inverterAC", style: "large", onLine: "narr-03", offset: 40 }),
    hook("unit", "1 ตัว อาจดูแล 1 แผง หรือหลายแผง\nแล้วแต่รุ่น", [0.5, 0.06], { onLine: "sunny-02", offset: 6 }),
  ],
  claimIds: ["c-micro", "c-micro-units"],
};

// ---------------------------------------------------------------- S05 the tree shadow (qualitative, D4)
const d5 = lines(10, "ton-01", "sunny-03", "narr-04", "narr-05");
const shadowStates = SHADOW_STEPS.map((t, i) => ({ frame: 0, onLine: "ton-01", offset: 30 + i * SHADOW_STEP_FRAMES, values: { shadow: t }, transitionFrames: i ? SHADOW_STEP_FRAMES : 0 }));
const shadowKeys = SHADOW_STEPS.map((t, i) => key({ onLine: "ton-01", offset: 30 + i * SHADOW_STEP_FRAMES, transitionFrames: i ? SHADOW_STEP_FRAMES : 0 }, shadeAt(t)));
const s05 = {
  id: "s05-shading",
  title: "S05 Same tree shadow on both roofs: shaded modules produce less in both; how much the others are affected depends on stringing / bypass diodes / MPPT (qualitative)",
  durationInFrames: lenOf(d5, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: { ...TWIN({}, { microinverters: true }, { trees: TREES, roofShadow: SHADOW_PATH }), states: [{ frame: 0, values: { shadow: 0 }, transitionFrames: 0 }, ...shadowStates] },
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, "roof-orbit", ROOFS_S, ROOFS)] },
  formats: W([fixed(0, "roof-orbit", [GAP / 2, 4.2, -1], { distance: 34, height: 12, azimuth: 0.12, fov: 38 })]),
  electrical: [key(), ...shadowKeys],
  energyFlow: { labels: false },
  dialogue: d5,
  overlays: [
    panel("ga", "module-grid", [0.5, 0.04], { system: "a", text: "บ้าน A: String Inverter", onLine: "ton-01", offset: 20, ...L([0.25, 0.13]) }),
    panel("gb", "module-grid", [0.5, 0.74], { system: "b", text: "บ้าน B: Microinverter", onLine: "ton-01", offset: 20, ...L([0.75, 0.13]) }),
    hook("opt", "String ที่มีหลาย MPPT\nหรือใช้ Optimizer ก็ช่วยได้", [0.5, 0.25], { onLine: "narr-05", offset: 10, ...L([0.5, 0.3]) }),
  ],
  claimIds: ["c-shade-module", "c-shade-depends", "c-micro-shade", "c-mppt-optimizer"],
};

// ---------------------------------------------------------------- S06 monitoring + access (example screens)
const d6 = lines(10, "ton-02", "sunny-04");
const s06 = {
  id: "s06-monitoring",
  title: "S06 Monitoring example: system / string level (A) vs per module (B); the same underperforming module",
  durationInFrames: lenOf(d6, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TWIN(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false }] },
  formats: W([two169(0)]),
  characters: [
    { ...SUNNY_AT(-0.35), props: TABLET, clips: [{ clip: "hold-tablet", from: 0, durationInFrames: LONG }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "lean-in", from: 0, onLine: "sunny-04", durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key({}, FAULT)],
  energyFlow: { labels: false },
  dialogue: d6,
  overlays: [
    panel("ma", "monitor-card", [0.5, 0.02], { system: "a", text: "บ้าน A: ดูระดับระบบ / String", onLine: "sunny-04", offset: 0, ...L([0.24, 0.12]) }),
    panel("mb", "monitor-card", [0.5, 0.215], { system: "b", style: "module", text: "บ้าน B: ดูรายแผง", onLine: "sunny-04", offset: 30, ...L([0.24, 0.5]) }),
  ],
  claimIds: ["c-monitoring"],
};

const d6b = lines(8, "narr-06");
const s06b = {
  id: "s06b-access",
  title: "S06b Access: the central inverter is reachable on the ground; rooftop units need roof access by qualified installers",
  durationInFrames: lenOf(d6b, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: CUT(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, "cutaway-reveal", "inverterA", { distance: 14, height: 5, azimuth: 0.45, fov: 34 }), move(80, "cutaway-reveal", "inverterA", [CGAP / 2 + 6, 2.6, 0], { distance: 14, height: 5, azimuth: 0.45, fov: 34 }, CUT_F)] },
  formats: W([fixed(0, "cutaway-reveal", "inverterA", { distance: 10, height: 3, azimuth: 0.45, fov: 40 }), move(80, "cutaway-reveal", "inverterA", CUT_S169, { distance: 10, height: 3, azimuth: 0.45, fov: 40 }, CUT169)]),
  electrical: [key()],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d6b,
  overlays: [
    wtag("inv", "inverterA", "อินเวอร์เตอร์ส่วนกลาง: เข้าถึงง่าย", { color: "inverterAC", style: "large", from: 10, durationInFrames: 75 }),
    wtag("roof", "roofArrayB", "อุปกรณ์บนหลังคา", { color: "inverterAC", style: "large", from: 90 }),
    hook("safe", "งานบนหลังคาและงานไฟฟ้า\nให้ช่างผู้ชำนาญพร้อมอุปกรณ์ความปลอดภัยเท่านั้น", [0.5, 0.88], { from: 90, ...L([0.5, 0.08]) }),
  ],
  claimIds: ["c-access", "c-no-diy"],
};

// ---------------------------------------------------------------- S07 cost / roof / battery (cards; D6)
const d7 = lines(10, "narr-07", "sunny-05", "ton-03", "sunny-06");
const s07 = {
  id: "s07-compare",
  title: "S07 Cost, roof conditions, battery compatibility — qualitative cards (no universal claims)",
  durationInFrames: lenOf(d7, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TWIN(),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      fixed(0, "roof-orbit", ROOFS_S, ROOFS),
      { from: 0, onLine: "ton-03", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
    ],
  },
  formats: W([fixed(0, "roof-orbit", [GAP / 2 + 3, 3.2, -1], { distance: 38, height: 14, azimuth: 0.14, fov: 38 }), two169(0, { onLine: "ton-03" })]),
  characters: [
    { ...SUNNY_AT(-0.35), clips: [{ clip: "explain", from: 0, onLine: "sunny-06", durationInFrames: 90 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "think", from: 0, onLine: "ton-03", durationInFrames: 50 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key()],
  energyFlow: { labels: false },
  dialogue: d7,
  overlays: [
    {
      id: "cards", kind: "summary-cards", from: 0, onLine: "narr-07", durationInFrames: LONG, untilLine: "ton-03", anchor: [0.5, 0.05], ...L([0.25, 0.13]),
      cards: [
        { title: "String Inverter", text: "มักมีต้นทุนเริ่มต้นต่ำกว่า เหมาะกับหลังคาแดดสม่ำเสมอ", color: "inverterAC" },
        { title: "Microinverter", text: "อาจเหมาะกับหลังคาหลายทิศ หรือมีเงาบางช่วง", color: "inverterAC" },
      ],
    },
    {
      id: "bat", kind: "summary-cards", from: 0, onLine: "sunny-06", durationInFrames: LONG, anchor: [0.5, 0.05], ...L([0.25, 0.22]),
      cards: [
        { title: "เพิ่มแบตเตอรี่", text: "เช็กว่าอินเวอร์เตอร์กับแบตเตอรี่เข้ากันได้", color: "batteryDC" },
        { title: "ต่อฝั่ง DC", text: "เช่น Hybrid Inverter ที่รองรับ", color: "batteryDC" },
        { title: "ต่อฝั่ง AC", text: "เช่น อุปกรณ์แบตเตอรี่แบบ AC-coupled ที่รองรับ", color: "batteryDC" },
      ],
    },
  ],
  claimIds: ["c-cost", "c-roof-fit", "c-battery-compat"],
};

// ---------------------------------------------------------------- S08 decision + teaser
const d8 = lines(10, "ton-04", "sunny-07", "narr-08");
const s08 = {
  id: "s08-decision",
  title: "S08 No single best: decide by roof, shade, monitoring needs and battery plans; EP009 teaser",
  durationInFrames: lenOf(d8, 70),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: TWIN(),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
      { from: 0, onLine: "narr-08", offset: 10, preset: "house-zoom-out", subject: FRONT, subject2: AERIAL_S, params: { start: { distance: 6, height: 0.8, azimuth: 0.15, fov: 36 }, end: AERIAL }, labels: false },
    ],
  },
  formats: W([two169(0), { from: 0, onLine: "narr-08", offset: 10, preset: "house-zoom-out", subject: TWO_S169, subject2: AERIAL_S169, params: { start: TWO169, end: AERIAL169 }, labels: false }]),
  characters: [
    { ...SUNNY_AT(-0.35), clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-07", durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "nod", from: 0, onLine: "ton-04", offset: 20, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key()],
  energyFlow: { labels: false },
  dialogue: d8,
  overlays: [
    {
      id: "decide", kind: "summary-cards", from: 0, onLine: "ton-04", durationInFrames: LONG, untilLine: "narr-08", anchor: [0.5, 0.04], ...L([0.25, 0.28]),
      cards: [
        { title: "หลังคาทิศเดียว แดดสม่ำเสมอ", text: "String Inverter มักตอบโจทย์", color: "solarDC" },
        { title: "หลายทิศ หรือมีเงาบางช่วง", text: "พิจารณา Microinverter หรือ Optimizer", color: "solarDC" },
        { title: "อยากดูข้อมูลรายแผง", text: "เลือกระบบที่ดูรายแผงได้", color: "inverterAC" },
        { title: "อยากเพิ่มแบตเตอรี่", text: "เช็กความเข้ากันได้ก่อน", color: "batteryDC" },
      ],
    },
    hook("next", "ตอนหน้า: บ้านเราควรติดโซลาร์กี่ kW?", [0.5, 0.1], { onLine: "narr-08", offset: 50 }),
  ],
  claimIds: ["c-no-best", "c-design"],
};

const scenes = [sAB, sC, sD, s02, s03, s04, s05, s06, s06b, s07, s08];

const episode = {
  schemaVersion: 1,
  id: "ep008-inverter-comparison",
  title: "String Inverter กับ Microinverter ต่างกันอย่างไร?",
  topic:
    "String inverters vs microinverters on two identical houses (10 × 500 W, same sun, same load): where DC becomes AC (central inverter vs under each module), how partial shade affects each (simplified bypass-diode + global-MPPT model, shown qualitatively; multiple MPPT inputs and DC optimizers also reduce mismatch), monitoring level (system/string vs per module, model-dependent), maintenance access, cost and roof fit as qualitative tendencies, and battery compatibility (DC- or AC-coupled, product-dependent). No universal cost, efficiency, warranty or safety claims; no wiring instructions; electrical and roof work by qualified installers only.",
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
    { id: "r-energysage", title: "String inverters, power optimizers and microinverters compared", source: "EnergySage (consumer guide)", url: "https://www.energysage.com/solar/string-inverters-power-optimizers-microinverters-compared/" },
    { id: "r-aurora-mppt", title: "Global MPPT and bypass diodes", source: "Aurora Solar (design software help)", url: "https://help.aurorasolar.com/hc/en-us/articles/115001339907-Global-MPPT-and-Bypass-Diodes" },
    { id: "r-nrel-shade", title: "Partial-shade evaluation of distributed power electronics for PV systems", source: "NREL (research)", url: "https://research-hub.nrel.gov/en/publications/partial-shade-evaluation-of-distributed-power-electronics-for-pho-2/" },
    { id: "r-nrel-54876", title: "NREL TP-5200-54876 (distributed power electronics under shade)", source: "NREL (research)", url: "https://www.nrel.gov/docs/fy12osti/54876.pdf" },
    { id: "r-sma-shadefix", title: "SMA ShadeFix (string inverter shade management)", source: "SMA (manufacturer)", url: "https://www.sma.de/en/shadefix" },
    { id: "r-fronius-dpm", title: "Fronius Dynamic Peak Manager", source: "Fronius (manufacturer)", url: "https://www.fronius.com/en/solar-energy/solar-solutions/dynamic-peak-manager" },
    { id: "r-hoymiles-4t", title: "Hoymiles HMS-1600/1800/2000-4T datasheet (one unit, four modules)", source: "Hoymiles (manufacturer)", url: "https://www.hoymiles.com/wp-content/uploads/2022/06/Datasheet_HMS-160018002000-4T_NA_EN_V202301.pdf" },
    { id: "r-enphase-iq8", title: "Enphase IQ8 microinverter datasheet", source: "Enphase (manufacturer)", url: "https://www.santansolar.com/wp-content/uploads/Enphase-IQ8-Microinverter-Datasheet.pdf" },
    { id: "r-enphase-coupling", title: "AC-coupled vs DC-coupled batteries", source: "Enphase (manufacturer)", url: "https://enphase.com/stories/ac-coupled-vs-dc-coupled-batteries-which-better?page=0" },
    { id: "r-hoymiles-coupling", title: "DC vs AC vs hybrid storage", source: "Hoymiles (manufacturer)", url: "https://www.hoymiles.com/tech-pro/dc-coupled-vs-ac-coupled-vs-hybrid-solar-battery-storage-which-is-best-for-your-home.html" },
    { id: "r-pea-gridcode", title: "PEA grid code (DER integration)", source: "PEA (utility, official)", url: "https://www.pea.co.th/about-pea/sgi/der-integration/gridcode" },
    { id: "r-mea-selfuse", title: "MEA self-use generators in parallel", source: "MEA (utility, official)", url: "https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX" },
    { id: "r-bl-model", title: "Billionslight simplified PV module model (bypass diodes, global MPPT) — illustrative", source: "src/engine/energy-flow/pv-array.ts (internal)" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-identical", text: "บ้านสองหลัง แผงเหมือนกัน 10 แผง × 500 W แดดเท่ากัน (ตัวอย่าง)", meaning: "Illustrative identical arrays; not a product or a design.", referenceIds: ["r-bl-model"], status: "needs-human-review" },
    { id: "c-architectures", text: "String Inverter รับไฟ DC จากหลายแผงไปแปลงที่อินเวอร์เตอร์ส่วนกลาง; Microinverter แปลงเป็น AC ที่หลังคา", meaning: "Where DC becomes AC in each architecture.", referenceIds: ["r-energysage"], status: "needs-human-review" },
    { id: "c-dc-ac", text: "แผงผลิตไฟ DC เครื่องใช้ไฟฟ้าในบ้านส่วนใหญ่ใช้ไฟ AC อินเวอร์เตอร์เปลี่ยน DC เป็น AC", meaning: "Basic conversion role.", referenceIds: ["r-energysage", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-string", text: "บ้าน A ต่อแผงหลายแผงเป็นชุด (String) ส่งไฟ DC ไปอินเวอร์เตอร์ส่วนกลาง (ภาพแนวคิด)", meaning: "Series string concept; real string design depends on voltage windows and products.", referenceIds: ["r-energysage", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-micro", text: "Microinverter อยู่ใต้แผง เปลี่ยนเป็น AC ตั้งแต่บนหลังคา", meaning: "Module-level conversion.", referenceIds: ["r-enphase-iq8"], status: "needs-human-review" },
    { id: "c-micro-units", text: "Microinverter หนึ่งตัวอาจดูแลหนึ่งแผงหรือหลายแผง แล้วแต่รุ่น", meaning: "Multi-module units exist (e.g. 4-input).", referenceIds: ["r-hoymiles-4t"], status: "needs-human-review" },
    { id: "c-shade-module", text: "แผงที่โดนเงาผลิตไฟได้น้อยลง", meaning: "Shaded modules produce less in every architecture.", referenceIds: ["r-nrel-shade", "r-aurora-mppt"], status: "needs-human-review" },
    { id: "c-shade-depends", text: "ผลกระทบต่อแผงอื่น ขึ้นกับการต่อแผง Bypass Diode และ MPPT", meaning: "One shaded module does not necessarily stop a string; bypass diodes and global MPPT limit the loss.", referenceIds: ["r-aurora-mppt", "r-nrel-54876"], status: "needs-human-review" },
    { id: "c-micro-shade", text: "Microinverter มักช่วยลดผลกระทบ แต่แผงในเงายังผลิตได้น้อยกว่า", meaning: "Module-level MPPT reduces mismatch; it does not remove shading loss.", referenceIds: ["r-nrel-shade"], status: "needs-human-review" },
    { id: "c-mppt-optimizer", text: "String Inverter ที่มีหลาย MPPT หรือใช้ Optimizer ก็ช่วยได้เช่นกัน", meaning: "Multiple MPPT inputs, shade-management firmware and DC optimizers also reduce mismatch.", referenceIds: ["r-sma-shadefix", "r-fronius-dpm", "r-energysage"], status: "needs-human-review" },
    { id: "c-monitoring", text: "Microinverter หลายรุ่นดูได้รายแผง String Inverter มักดูได้ระดับระบบหรือ String (หน้าจอตัวอย่าง)", meaning: "Monitoring granularity depends on the product; optimizers can also give module data.", referenceIds: ["r-energysage"], status: "needs-human-review" },
    { id: "c-access", text: "อินเวอร์เตอร์ส่วนกลาง เข้าถึงเพื่อดูแลได้ง่ายกว่าอุปกรณ์บนหลังคา", meaning: "Maintenance access; no reliability or warranty claim.", referenceIds: ["r-energysage"], status: "needs-human-review" },
    { id: "c-no-diy", text: "งานบนหลังคาและงานไฟฟ้า ให้ช่างผู้ชำนาญพร้อมอุปกรณ์ความปลอดภัย", meaning: "Safety; never DIY.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-cost", text: "String Inverter มักมีต้นทุนเริ่มต้นต่ำกว่า", meaning: "General tendency only; no prices.", referenceIds: ["r-energysage"], status: "needs-human-review" },
    { id: "c-roof-fit", text: "Microinverter อาจเหมาะกับหลังคาหลายทิศหรือมีเงาบางช่วง", meaning: "Qualitative fit; optimizers / multi-MPPT are alternatives.", referenceIds: ["r-energysage", "r-nrel-shade"], status: "needs-human-review" },
    { id: "c-battery-compat", text: "เพิ่มแบตเตอรี่ต้องเช็กความเข้ากันได้ ต่อได้ทั้งฝั่ง DC และฝั่ง AC แล้วแต่ระบบ", meaning: "Both architectures can have storage via compatible products; no product named.", referenceIds: ["r-enphase-coupling", "r-hoymiles-coupling"], status: "needs-human-review" },
    { id: "c-no-best", text: "ไม่มีแบบไหนดีที่สุด ต้องเลือกให้เหมาะกับบ้าน", meaning: "Summary.", referenceIds: ["r-energysage"], status: "needs-human-review" },
    { id: "c-design", text: "ออกแบบตามหลังคาและการใช้ไฟของแต่ละบ้าน (และต้องขออนุญาตเชื่อมต่อ)", meaning: "Design by qualified installers; grid connection requires approval.", referenceIds: ["r-pea-gridcode", "r-mea-selfuse"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "owner", at: "2026-12-16", note: "Stage 1 approved (D1–D9, cover A). Stage 2 built from the approved lines; claims await human verification." }] },
};

const out = path.join(root, "src/episodes/ep008-inverter-comparison.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
