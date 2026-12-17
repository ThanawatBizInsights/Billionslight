#!/usr/bin/env node
/**
 * EP009 — บ้านเราควรติดโซลาร์เซลล์กี่ kW? (ep009-solar-sizing)
 * Builds src/episodes/ep009-solar-sizing.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep009-stage1-plan.md, D1–D12 + cover B approved 2026-12-17).
 *
 *   npx tsx scripts/episodes/build-ep009.mjs      (tsx: imports the engine's sizing model)
 *
 * Every number on screen comes from src/engine/energy-flow/sizing.ts (illustrative net yield 4 kWh/kWp/day, Method A,
 * losses already included — never multiplied by a PR again): bill → units per day, panel rounding, daily generation,
 * the 24-hour direct-use simulation (min(PV, load) per 15 min) and the zero-export comparison. The S03 time-lapse
 * drives the cutaway's live flows, appliance states, lighting and the graph cursor from ONE clock window, so picture
 * and numbers cannot drift apart (tested in tests/ep009.test.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EP009_LINES } from "./ep009-lines.mjs";
import { LOAD_SHAPES, dailyFromMonthly, dailySolarKwh, loadFromShape, panelCount, pvPowerPerKwp, roundedArrayKwp, sizeArray, simulateDay } from "../../src/engine/energy-flow/sizing.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative inputs (D3–D6)
export const NET_YIELD = 4; // kWh per kWp per day, net of losses (Method A)
export const Y = { method: "net-yield", kwhPerKwpDay: NET_YIELD };
export const PANEL_W = 500;
export const MONTHLY_KWH = 600;
export const DAY_KWH = dailyFromMonthly(MONTHLY_KWH); // 20
export const HOUSE_A = { dayKwh: 15, nightKwh: 5, shape: "dayHeavy" };
export const HOUSE_B = { dayKwh: 5, nightKwh: 15, shape: "nightHeavy" };
export const SIZING = sizeArray(HOUSE_A.dayKwh, Y, PANEL_W); // 3.75 → 8 panels → 4 kWp → 16 kWh/day
export const S03_KWP = SIZING.arrayKwp; // D5: the same 4 kWp on both houses
export const SIZES = [6, 10, 20].map((n) => ({ panels: n, kwp: roundedArrayKwp(n, PANEL_W) })); // 3 / 5 / 10 kWp
export const loadOf = (h) => loadFromShape([...LOAD_SHAPES[h.shape]], h.dayKwh, h.nightKwh);
export const dayOf = (h, arrayKwp, exportLimitKw) => simulateDay({ arrayKwp, yield: Y, load: loadOf(h), exportLimitKw });
const sz = (h, extra = {}) => ({ netYield: NET_YIELD, dayKwh: h.dayKwh, nightKwh: h.nightKwh, shape: h.shape, ...extra });
const n1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "");
const num = (x) => (Math.round(x * 100) / 100).toString();

// ---------------------------------------------------------------- dialogue (approved lines; mock spacing until the timing lock)
const BY_ID = Object.fromEntries(EP009_LINES.map(([id, castId, , text, speak]) => [id, { id, castId, text, speak }]));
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

// ---------------------------------------------------------------- electrical (grid-tied; export only where stated)
const ongrid = (irr, houseKw, extra = {}) => ({
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: S03_KWP, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: false, ...extra,
});
/** Irradiance fraction at clock hour h = PV kW per kWp of the illustrative clear-day curve (peak ≈ 0.6). */
export const irrAt = (h) => pvPowerPerKwp(h, NET_YIELD);
/** Twin-cutaway keyframe at clock hour h: per-house loads from the SAME hourly profiles as the graphs. */
export const twinKey = (h, extra = {}) => {
  const hr = Math.min(23, Math.floor(h));
  return {
    frame: 0, transitionFrames: 0, ...extra,
    scenario: ongrid(irrAt(h), loadOf(HOUSE_A)[hr], { exportPermitted: true }),
    systems: { a: { householdLoadKw: loadOf(HOUSE_A)[hr] }, b: { householdLoadKw: loadOf(HOUSE_B)[hr] } },
  };
};
const noonKey = () => ({ frame: 0, transitionFrames: 0, scenario: ongrid(irrAt(12.5), 2) });

// ---------------------------------------------------------------- sets
const GAP = 22; // triple-solar-houses: B = A + 22 m, C = A + 44 m
const CGAP = 19; // twin-cutaway-houses
const TRIPLE = (a = 6) => ({ id: "triple-solar-houses", options: { a: { pvPanels: a }, b: { pvPanels: SIZES[1].panels }, c: { pvPanels: SIZES[2].panels } } });
// appliance pictures per house (illustrative; the kW come from the hourly profiles)
const LIGHTS = ["light-living", "light-kitchen", "light-bedroom", "light-study"];
const DAY_LOADS = ["ac-living", "tv", "laptop", "washer"];
const NIGHT_LOADS = ["ac-bedroom", "tv", "fan", ...LIGHTS];
const sw = (k, ids, v) => Object.fromEntries(ids.map((id) => [`${k}:${id}`, v]));
/** House A busy in the day, house B in the evening; fridge + router always on in both. */
export const applianceStates = (h) => {
  const day = h >= 8 && h < 17;
  const eve = h >= 18 && h < 23.5;
  return {
    ...sw("a", ["ac-bedroom", "fan", "rice-cooker", ...LIGHTS], 0), ...sw("b", ["ac-living", "laptop", "washer", "rice-cooker", ...LIGHTS], 0),
    ...sw("a", DAY_LOADS, day ? 1 : 0), ...sw("a", ["light-living", "light-kitchen"], eve ? 1 : 0),
    ...sw("b", NIGHT_LOADS, eve ? 1 : 0),
  };
};
const CUT = (cols = 4) => ({ id: "twin-cutaway-houses", options: { pvCols: cols, a: {}, b: {} } });

// framings (Stage 1, approved frames)
const AERIAL_S = [GAP + 1, 2.5, 0];
const AERIAL = { distance: 50, height: 34, azimuth: 1.18, fov: 48 };
const ROOFS_S = [2 * GAP - 4, 5.5, -1];
const ROOFS = { distance: 34, height: 20, azimuth: 1.35, fov: 44 };
const CUT_S = [CGAP / 2 + 2.5, 2.4, 0];
const CUT_F = { distance: 36, height: 11, azimuth: 0.62, fov: 48 };
const A_ROOF_S = [0.5, 5.2, -0.6];
const A_ROOF = { distance: 15, height: 8, azimuth: 0.55, fov: 40 };
const B_ROOF_S = [GAP + 0.5, 5.2, -0.6];
// Sunny + Ton in front of house A (the proven EP007/EP008 spot)
const SUNNY_POS = [3.9, 0, 7.8];
const TON_POS = [2.6, 0, 7.6];
const FRONT = [3.25, 1.1, 7.7];
const SUNNY_AT = (rotationY = -0.3) => ({ castId: "sunny", keyframes: [{ frame: 0, position: SUNNY_POS, rotationY }] });
const TON_AT = (rotationY = 0.45) => ({ castId: "ton", keyframes: [{ frame: 0, position: TON_POS, rotationY }] });
const TABLET = [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }];
const twoShot = (from, extra = {}) => ({ from, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false, ...extra });
// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 final, 2026-12-17)
// Landscape is recomposed, never cropped: house shots look at the row from the front so A / B / C read left → right;
// two-shots reuse the EP007/EP008 landscape framing of the same front-of-house spot (characters right, cards in a left
// column); graphs and cards sit in a left column with the house or cutaway on the right. Same line anchors + timing lock.
const W = (shots) => ({ "16:9": { camera: { shots } } });
const L = (anchor) => ({ layouts: { "16:9": { anchor } } });
const AERIAL_S169 = [GAP, 2.5, 0];
const AERIAL169 = { distance: 62, height: 26, azimuth: 0.2, fov: 40 };
const ROOFS_S169 = [GAP, 5.2, -1];
const ROOFS169 = { distance: 52, height: 24, azimuth: 0.16, fov: 40 };
const CUT_S169 = [CGAP / 2, 2.6, 0];
const CUT169 = { distance: 33, height: 14, azimuth: 0.22, fov: 42 };
const CUTR_S169 = [CGAP / 2 - 12, 2.6, 0]; // cutaway pushed right, graphs on the left
const CUTR169 = { distance: 40, height: 13, azimuth: 0.22, fov: 44 };
const roofR = (x) => [x - 5.5, 5, -0.6]; // one roof on the right third, card column on the left
const ROOF169 = { distance: 18, height: 7, azimuth: 0.3, fov: 40 };
const TWO_S169 = [1.25, 1.2, 8.1];
const TWO169 = { distance: 5.0, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 };
const two169 = (from, extra = {}) => ({ from, preset: "orbit-around-equipment", subject: TWO_S169, params: TWO169, labels: false, ...extra });
const sizeTags = (extra = {}) =>
  SIZES.map((s, i) => wtag(`size-${"abc"[i]}`, `arrayCenter${"ABC"[i]}`, `${n1(s.kwp)} kWp · ${s.panels} แผง`, { style: "large", color: "solarDC", ...extra }));

// ---------------------------------------------------------------- OPENING A–D (mandatory house-first)
const dAB = lines(4, "narr-o1", "narr-o2");
const sAB = {
  id: "oA-houses",
  title: "A/B Three identical houses with 6 / 10 / 20 panels (3 / 5 / 10 kWp) → across the roofs + hook",
  durationInFrames: lenOf(dAB, 16),
  environment: TRIPLE(),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: AERIAL_S, params: { start: { ...AERIAL, distance: 56, height: 38 }, end: AERIAL }, labels: false },
      move(0, "aerial-to-roof", AERIAL_S, ROOFS_S, AERIAL, ROOFS, { onLine: "narr-o2", offset: -6 }),
    ],
  },
  formats: W([
    { from: 0, preset: "house-aerial", subject: AERIAL_S169, params: { start: { ...AERIAL169, distance: 70, height: 34 }, end: AERIAL169 }, labels: false },
    move(0, "aerial-to-roof", AERIAL_S169, ROOFS_S169, AERIAL169, ROOFS169, { onLine: "narr-o2", offset: -6 }),
  ]),
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: dAB,
  overlays: [...sizeTags({ from: 8 }), hook("hook", "บ้านเราควรติดโซลาร์\nกี่ kW?", [0.36, 0.7], { onLine: "narr-o2", offset: 10, ...L([0.5, 0.1]) })],
  claimIds: ["c-panels"],
};

const C_HOUR = 13;
const dC = lines(8, "ton-o1");
const sC = {
  id: "oC-cutaway",
  title: "C Twin cutaway at 13:00: house A runs its daytime loads, house B only fridge + router (live per-house flows)",
  durationInFrames: lenOf(dC, 36),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: { ...CUT(), states: [{ frame: 0, values: applianceStates(C_HOUR), transitionFrames: 0 }] },
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, "cutaway-reveal", CUT_S, CUT_F)] },
  formats: W([fixed(0, "cutaway-reveal", CUT_S169, CUT169)]),
  electrical: [twinKey(C_HOUR + 0.5)],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: dC,
  overlays: [
    wtag("a", "roofArrayA", "บ้าน A: ใช้ไฟกลางวันมาก", { color: "solarDC", style: "large", from: 6 }),
    wtag("b", "roofArrayB", "บ้าน B: ใช้ไฟกลางคืนมาก", { color: "utilityGridAC", style: "large", from: 14 }),
  ],
  claimIds: [],
};

const dD = lines(30, "sunny-o1");
const sD = {
  id: "oD-characters",
  title: "D Back to the houses → Sunny + Ton in front of house A",
  durationInFrames: lenOf(dD, 24),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: TRIPLE(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "house-to-characters", subject: [3, 3, 0], subject2: FRONT, params: { start: { distance: 26, height: 10, azimuth: 0.55 }, end: { distance: 7, height: 0.9, azimuth: 0.08 } }, labels: false }] },
  formats: W([{ from: 0, preset: "house-to-characters", subject: AERIAL_S169, subject2: TWO_S169, params: { start: AERIAL169, end: TWO169 }, labels: false }]),
  characters: [
    { ...SUNNY_AT(-0.2), clips: [{ clip: "wave", from: 0, onLine: "sunny-o1", durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }, { frame: 0, onLine: "sunny-o1", target: [3.25, 1.2, 14] }] },
    { ...TON_AT(0.45), clips: [{ clip: "scratch-head", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: dD,
  overlays: [hook("t", "ใช้ไฟเท่าไร\n+ ใช้ช่วงไหน", [0.5, 0.07], { onLine: "sunny-o1", offset: 40, ...L([0.27, 0.14]) })],
  claimIds: ["c-not-bigger"],
};

// ---------------------------------------------------------------- S02 units, not baht
const d2 = lines(10, "narr-01", "sunny-01");
const s02 = {
  id: "s02-units",
  title: "S02 Read the units on the bill: 600 หน่วย/เดือน ÷ 30 = 20 หน่วย/วัน; 1 หน่วย = 1 kWh",
  durationInFrames: lenOf(d2, 40),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [twoShot(0)] },
  formats: W([two169(0)]),
  characters: [
    { ...SUNNY_AT(-0.35), clips: [{ clip: "explain", from: 0, onLine: "sunny-01", durationInFrames: 90 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), props: TABLET, clips: [{ clip: "hold-tablet", from: 0, durationInFrames: LONG }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d2,
  overlays: [
    panel("bill", "calc-steps", [0.5, 0.05], {
      ...L([0.27, 0.12]),
      text: "อ่านบิล: ดูหน่วยไฟ ไม่ใช่แค่ยอดเงิน",
      steps: [
        { label: "ใช้ไฟต่อเดือน", text: `${MONTHLY_KWH} หน่วย`, onLine: "narr-01", offset: 40 },
        { label: "÷ 30 วัน", text: `≈ ${n1(DAY_KWH)} หน่วย/วัน`, emphasis: true, onLine: "sunny-01", offset: 50 },
        { label: "1 หน่วย", text: "= 1 kWh", onLine: "sunny-01", offset: 100 },
      ],
    }),
  ],
  claimIds: ["c-units", "c-history"],
};

// ---------------------------------------------------------------- S03 main highlight: same 20 units, different hours
// ONE clock window drives the graph cursor, the scene clock, lighting, per-house appliance states and the flows.
export const S03_SWEEP = { line: "narr-02", offset: 24, startHour: 6, hours: 18, frames: 432 }; // 24 frames per simulated hour
const sweepAt = (h) => S03_SWEEP.offset + Math.round(((h - S03_SWEEP.startHour) / S03_SWEEP.hours) * S03_SWEEP.frames);
const hours = Array.from({ length: S03_SWEEP.hours }, (_, i) => S03_SWEEP.startHour + i);
const d3 = lines(10, "narr-02", "sunny-02", "ton-01");
const onSweep = (h) => ({ frame: 0, onLine: S03_SWEEP.line, offset: sweepAt(h) });
const s03 = {
  id: "s03-day-night",
  title: "S03 Same 20 units/day, different hours: twin cutaway time-lapse 06:00 → 24:00; graphs shade direct use (A ≈ 12.3 vs B ≈ 3.7 units)",
  durationInFrames: lenOf(d3, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: {
    ...CUT(),
    states: [
      { frame: 0, values: applianceStates(6), transitionFrames: 0 },
      ...[8, 17, 18, 23.5].map((h) => ({ ...onSweep(h), values: applianceStates(h), transitionFrames: 8 })),
    ],
  },
  lighting: {
    preset: "golden-hour",
    transitions: [
      { ...onSweep(8), preset: "midday-sun", transitionFrames: 40 },
      { ...onSweep(16.5), preset: "golden-hour", transitionFrames: 30 },
      { ...onSweep(18.2), preset: "evening", transitionFrames: 24 },
      { ...onSweep(19.3), preset: "night", transitionFrames: 24 },
    ],
  },
  camera: { shots: [fixed(0, "cutaway-reveal", CUT_S, { ...CUT_F, distance: 40, height: 12 })] },
  formats: W([fixed(0, "cutaway-reveal", CUTR_S169, CUTR169)]),
  electrical: [twinKey(6), ...hours.map((h) => twinKey(h + 0.5, { ...onSweep(h), transitionFrames: 24 }))],
  clock: [{ frame: 0, time: "06:00" }, { ...onSweep(6), time: "06:00" }, { ...onSweep(23.98), time: "23:59" }],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d3,
  overlays: [
    panel("ga", "day-profile", [0.5, 0.0], { style: "compact", text: "บ้าน A · กลางวัน 15 / กลางคืน 5 หน่วย", sizing: sz(HOUSE_A, { arrayKwp: S03_KWP }), clockStart: "06:00", countdown: { hours: S03_SWEEP.hours, frames: S03_SWEEP.frames, onLine: S03_SWEEP.line, offset: S03_SWEEP.offset }, maxKw: 3, ...L([0.26, 0.18]) }),
    panel("gb", "day-profile", [0.5, 0.275], { style: "compact", text: "บ้าน B · กลางวัน 5 / กลางคืน 15 หน่วย", sizing: sz(HOUSE_B, { arrayKwp: S03_KWP }), clockStart: "06:00", countdown: { hours: S03_SWEEP.hours, frames: S03_SWEEP.frames, onLine: S03_SWEEP.line, offset: S03_SWEEP.offset }, maxKw: 3, ...L([0.26, 0.52]) }),
    hook("note", `ตัวอย่างสมมติ · ${n1(S03_KWP)} kWp ทั้งสองบ้าน · ไม่มีแบตเตอรี่`, [0.5, 0.79], { style: "tag", from: 10, ...L([0.74, 0.05]) }),
  ],
  claimIds: ["c-timing", "c-direct"],
};

// ---------------------------------------------------------------- S04 how much a system produces (net yield)
const d4 = lines(10, "narr-04", "sunny-03", "narr-05");
const s04 = {
  id: "s04-yield",
  title: "S04 Production depends on sun, roof direction, temperature, shade and system losses; illustrative net yield 4 units/kWp/day; 5 kWp ≠ 5 kW all day; 12 / 20 / 40 units",
  durationInFrames: lenOf(d4, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE(),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      move(0, "roof-orbit", B_ROOF_S, B_ROOF_S, { ...A_ROOF, distance: 20, azimuth: 0.9 }, A_ROOF),
      move(0, "house-zoom-out", B_ROOF_S, AERIAL_S, A_ROOF, AERIAL, { onLine: "narr-05", offset: -10 }),
    ],
  },
  formats: W([
    move(0, "roof-orbit", roofR(GAP), roofR(GAP), { ...ROOF169, distance: 21, azimuth: 0.6 }, ROOF169),
    move(0, "house-zoom-out", roofR(GAP), AERIAL_S169, ROOF169, AERIAL169, { onLine: "narr-05", offset: -10 }),
  ]),
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d4,
  overlays: [
    panel("curve", "day-profile", [0.5, 0.02], { text: `ระบบ ${n1(SIZES[1].kwp)} kWp ≠ ${n1(SIZES[1].kwp)} kW ทั้งวัน`, sizing: sz({ dayKwh: 0, nightKwh: 0, shape: "dayHeavy" }, { arrayKwp: SIZES[1].kwp, showLoad: false }), clockStart: "06:00", countdown: { hours: 12, frames: 150, onLine: "narr-04", offset: 10 }, untilLine: "narr-05", ...L([0.27, 0.2]) }),
    panel("yield", "calc-steps", [0.5, 0.6], {
      ...L([0.27, 0.6]),
      text: "ตัวอย่างสมมติ ไม่ใช่ค่าการผลิตไฟฟ้าที่รับประกัน",
      onLine: "sunny-03", untilLine: "narr-05",
      steps: [
        { label: "1 kWp ผลิตได้", text: `≈ ${NET_YIELD} หน่วย/วัน (หักการสูญเสียแล้ว)`, emphasis: true },
        { label: "Peak Sun Hours", text: "≠ จำนวนชั่วโมงที่มีแดด", from: 60 },
      ],
    }),
    ...SIZES.map((s, i) => wtag(`gen-${"abc"[i]}`, `arrayCenter${"ABC"[i]}`, `${n1(s.kwp)} kWp ≈ ${n1(dailySolarKwh(s.kwp, Y))} หน่วย/วัน`, { style: "large", color: "solarDC", onLine: "narr-05", offset: 20 + i * 12 })),
  ],
  claimIds: ["c-factors", "c-yield", "c-psh", "c-kwp-not-kw"],
};

// ---------------------------------------------------------------- S05 preliminary sizing for house A
const d5 = lines(10, "ton-02", "sunny-04", "narr-06");
const directA = dayOf(HOUSE_A, SIZING.arrayKwp).totals.directKwh;
const s05 = {
  id: "s05-sizing",
  title: `S05 House A: ${HOUSE_A.dayKwh} ÷ ${NET_YIELD} = ${num(SIZING.preliminaryKwp)} kWp → ${SIZING.panels} × ${PANEL_W} W = ${num(SIZING.arrayKwp)} kWp → ≈ ${n1(SIZING.estimatedDailyKwh)} units; used directly ≈ ${n1(directA)} (timing)`,
  durationInFrames: lenOf(d5, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE(SIZING.panels),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      twoShot(0),
      move(0, "roof-orbit", A_ROOF_S, A_ROOF_S, { ...A_ROOF, distance: 19, azimuth: 0.95 }, A_ROOF, { onLine: "sunny-04", offset: 20 }),
    ],
  },
  formats: W([two169(0), move(0, "roof-orbit", roofR(0), roofR(0), { ...ROOF169, distance: 21, azimuth: 0.6 }, ROOF169, { onLine: "sunny-04", offset: 20 })]),
  characters: [
    { ...SUNNY_AT(-0.35), props: TABLET, clips: [{ clip: "hold-tablet", from: 0, durationInFrames: LONG }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "scratch-head", from: 0, onLine: "ton-02", durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d5,
  overlays: [
    panel("calc", "calc-steps", [0.5, 0.03], {
      ...L([0.27, 0.12]),
      text: "ประมาณการเบื้องต้น · บ้าน A",
      onLine: "sunny-04", untilLine: "narr-06",
      steps: [
        { label: "ไฟกลางวัน ÷ ผลผลิต", text: `${HOUSE_A.dayKwh} ÷ ${NET_YIELD} = ${num(SIZING.preliminaryKwp)} kWp` },
        { label: `÷ แผง ${PANEL_W} W`, text: `${num(SIZING.preliminaryKwp * 1000 / PANEL_W)} → ${SIZING.panels} แผง`, from: 70 },
        { label: "ขนาดระบบ", text: `${SIZING.panels} × ${PANEL_W} W = ${num(SIZING.arrayKwp)} kWp`, emphasis: true, from: 130 },
      ],
    }),
    wtag("panels", "arrayCenterA", `${SIZING.panels} แผง = ${num(SIZING.arrayKwp)} kWp`, { style: "large", color: "solarDC", onLine: "sunny-04", offset: 150, untilLine: "narr-06" }),
    panel("day", "day-profile", [0.5, 0.03], { text: `บ้าน A · ${num(SIZING.arrayKwp)} kWp ผลิต ≈ ${n1(SIZING.estimatedDailyKwh)} หน่วย/วัน`, sizing: sz(HOUSE_A, { arrayKwp: SIZING.arrayKwp }), onLine: "narr-06", maxKw: 3, ...L([0.27, 0.2]) }),
  ],
  claimIds: ["c-sizing", "c-preliminary", "c-direct"],
};

// ---------------------------------------------------------------- S06 too small / too large (zero export, no battery)
const d6 = lines(10, "narr-07", "sunny-05");
const s06 = {
  id: "s06-compare",
  title: "S06 Same load (house A) and sun on 3 / 5 / 10 kWp, Zero Export, no battery: import vs unused (curtailed, not generated)",
  durationInFrames: lenOf(d6, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE(),
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, "roof-orbit", ROOFS_S, { ...ROOFS, distance: 40, height: 22 })] },
  formats: W([fixed(0, "roof-orbit", [GAP - 12, 4, -1], { distance: 54, height: 22, azimuth: 0.42, fov: 40 })]),
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d6,
  overlays: [
    ...sizeTags({ from: 0, untilLine: "narr-07" }),
    panel("cmp", "sizing-compare", [0.5, 0.03], {
      ...L([0.27, 0.22]),
      text: `ใช้ไฟเท่ากัน (กลางวัน ${HOUSE_A.dayKwh} / กลางคืน ${HOUSE_A.nightKwh}) · แดดเท่ากัน · Zero Export`,
      onLine: "narr-07", offset: 10,
      sizing: sz(HOUSE_A, { exportLimitKw: 0, cases: SIZES.map((s) => ({ label: `${n1(s.kwp)} kWp`, arrayKwp: s.kwp })) }),
    }),
  ],
  claimIds: ["c-too-small", "c-zero-export"],
};

// ---------------------------------------------------------------- S07 what else to check (no DIY, no wiring)
const d7 = lines(10, "narr-08");
const s07 = {
  id: "s07-roof-checks",
  title: "S07 Roof checks: area, direction + tilt, shade, structure; utility requirements",
  durationInFrames: lenOf(d7, 70),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE(SIZING.panels),
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "roof-orbit", A_ROOF_S, A_ROOF_S, { ...A_ROOF, azimuth: 0.2 }, { ...A_ROOF, azimuth: 1.2 })] },
  formats: W([move(0, "roof-orbit", roofR(0), roofR(0), { ...ROOF169, azimuth: 0.1 }, { ...ROOF169, azimuth: 0.8 })]),
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d7,
  overlays: [
    panel("roof", "summary-cards", [0.5, 0.04], {
      ...L([0.27, 0.14]),
      onLine: "narr-08",
      cards: [
        { title: "พื้นที่หลังคา", text: "วางแผงได้กี่แผง", color: "solarDC" },
        { title: "ทิศและความลาดเอียง", text: "รับแดดได้แค่ไหน", color: "solarDC" },
        { title: "เงา", text: "ต้นไม้ อาคาร เสา", color: "solarDC" },
        { title: "โครงสร้างหลังคา", text: "รับน้ำหนักได้หรือไม่", color: "solarDC" },
      ],
    }),
  ],
  claimIds: ["c-checks"],
};

const d7b = lines(8, "ton-03", "sunny-06");
const s07b = {
  id: "s07b-future",
  title: "S07b Future EV and an optional battery (garage storytelling location); design + inspection by qualified professionals",
  durationInFrames: lenOf(d7b, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: { id: "garage-service-area", options: { system: "hybrid", battery: true, evCharger: true, car: true } },
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 5.6, height: 0.6, azimuth: 0.15, fov: 52, orbit: 0 }, labels: false },
    ],
  },
  formats: W([{ from: 0, preset: "orbit-around-equipment", subject: [-2.4, 1.1, -2.9], params: { distance: 6.2, height: 0.7, azimuth: 0.15, fov: 50, orbit: 0 }, labels: false }]),
  electrical: [{ frame: 0, transitionFrames: 0, scenario: { inverterType: "hybrid", gridStatus: "connected", solarIrradiance: 0.6, pvRatedKw: S03_KWP, inverterRatedKw: 5, householdLoadKw: 1.2, exportPermitted: false, battery: { present: true, capacityKwh: 10, stateOfCharge: 0.6, maxPowerKw: 5, minSoc: 0.2 } } }],
  energyFlow: { labels: false },
  dialogue: d7b,
  overlays: [
    hook("ev", "รถยนต์ไฟฟ้า (EV) ในอนาคต?", [0.4, 0.74], { style: "tag", onLine: "ton-03", offset: 6, ...L([0.75, 0.06]) }),
    wtag("bat", "battery", "แบตเตอรี่ (ทางเลือก)", { style: "large", color: "batteryDC", onLine: "ton-03", offset: 40 }),
    panel("plan", "summary-cards", [0.5, 0.04], {
      ...L([0.27, 0.2]),
      onLine: "sunny-06",
      cards: [
        { title: "ขนาดมิเตอร์และระบบไฟของบ้าน", text: "รองรับได้หรือไม่", color: "utilityGridAC" },
        { title: "อุปกรณ์เข้ากันได้", text: "แผง อินเวอร์เตอร์ (และแบตเตอรี่)", color: "inverterAC" },
        { title: "ขออนุญาตเชื่อมต่อ", text: "กับการไฟฟ้า ใช้อุปกรณ์ที่ขึ้นทะเบียน", color: "utilityGridAC" },
        { title: "แผนอนาคต", text: "EV หรือแบตเตอรี่ วางแผนเผื่อไว้", color: "batteryDC" },
      ],
    }),
    hook("pro", "ออกแบบและตรวจสอบโดยผู้เชี่ยวชาญ", [0.5, 0.79], { style: "tag", onLine: "sunny-06", offset: 60, ...L([0.75, 0.15]) }),
  ],
  claimIds: ["c-checks", "c-approval", "c-future", "c-no-diy"],
};

// ---------------------------------------------------------------- S08 summary + EP010 teaser
const d8 = lines(10, "ton-04", "sunny-07", "narr-09");
const s08 = {
  id: "s08-summary",
  title: "S08 Four takeaways; EP010 teaser (savings & payback)",
  durationInFrames: lenOf(d8, 70),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: TRIPLE(),
  lighting: { preset: "golden-hour" },
  camera: {
    shots: [
      twoShot(0),
      { from: 0, onLine: "narr-09", offset: 6, preset: "house-zoom-out", subject: FRONT, subject2: [1.5, 3, 0], params: { start: { distance: 6, height: 0.8, azimuth: 0.15, fov: 36 }, end: { distance: 26, height: 15, azimuth: 0.55, fov: 44 } }, labels: false },
    ],
  },
  formats: W([two169(0), { from: 0, onLine: "narr-09", offset: 6, preset: "house-zoom-out", subject: TWO_S169, subject2: AERIAL_S169, params: { start: TWO169, end: AERIAL169 }, labels: false }]),
  characters: [
    { ...SUNNY_AT(-0.35), clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-07", durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "nod", from: 0, onLine: "ton-04", offset: 20, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [noonKey()],
  energyFlow: { labels: false },
  dialogue: d8,
  overlays: [
    panel("sum", "summary-cards", [0.5, 0.04], {
      ...L([0.27, 0.2]),
      onLine: "ton-04", untilLine: "narr-09",
      cards: [
        { title: "ดูหน่วยไฟ (kWh)", text: "ไม่ใช่แค่ยอดเงินในบิล", color: "householdLoad" },
        { title: "ดูช่วงเวลาที่ใช้ไฟ", text: "กลางวันหรือกลางคืน", color: "solarDC" },
        { title: "kWp × ผลผลิตต่อวัน", text: "= ไฟที่ผลิตได้ (ประมาณการ)", color: "solarDC" },
        { title: "ใหญ่สุดไม่ใช่คำตอบเสมอไป", text: "ให้ผู้เชี่ยวชาญออกแบบ", color: "inverterAC" },
      ],
    }),
    hook("next", "ตอนหน้า: ประหยัดได้เท่าไร\nคืนทุนกี่ปี?", [0.5, 0.1], { onLine: "narr-09", offset: 40, ...L([0.5, 0.1]) }),
  ],
  claimIds: ["c-summary"],
};

const scenes = [sAB, sC, sD, s02, s03, s04, s05, s06, s07, s07b, s08];

const R = (id, title, source, url) => ({ id, title, source, ...(url ? { url } : {}) });
const claim = (id, text, meaning, referenceIds) => ({ id, text, meaning, referenceIds, status: "needs-human-review" });
const episode = {
  schemaVersion: 1,
  id: "ep009-solar-sizing",
  title: "บ้านเราควรติดโซลาร์เซลล์กี่ kW?",
  topic:
    "Preliminary rooftop solar sizing for a Thai home: read units (kWh) on the bill, not baht; WHEN power is used matters as much as how much (two houses with the same 20 kWh/day, day-heavy vs night-heavy); an illustrative net specific yield of 4 kWh/kWp/day (losses included; Method B = peak sun hours × PR is a cross-check, never combined); peak sun hours are not daylight hours; a 5 kWp array is not 5 kW all day; 15 ÷ 4 = 3.75 kWp → 8 × 500 W = 4 kWp; direct use is time-resolved (min(PV, load) per interval); under Zero Export without a battery a larger array curtails more. Roof, shade, structure, service capacity, utility approval, EV/battery plans; design by qualified professionals. No prices, tariffs, savings or regulatory thresholds (savings/payback = EP010).",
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
    R("r-gsa", "Global Solar Atlas (PVOUT, specific yield)", "World Bank / Solargis", "https://globalsolaratlas.info/detail?c=13%2C101%2C6&s=13%2C101"),
    R("r-pakkret", "Rooftop PV assessment, Pak Kret (GSA PVOUT 1,452.6 kWh/kWp/year)", "Journal article", "https://journals.e-palli.com/home/index.php/ajise/article/view/8726"),
    R("r-eppo", "Thailand solar energy potential (18.2 MJ/m²/day national mean)", "EPPO (government)", "https://eppo.go.th/images/Power/renewable-energy/19.pdf"),
    R("r-pvwatts", "PVWatts Version 5 manual (system losses, DC/AC ratio)", "NREL (research)", "https://www.nrel.gov/docs/fy14osti/62641.pdf"),
    R("r-module", "500 Wp module datasheet example (dimensions)", "Manufacturer datasheet", "https://shop.krannich-solar.com/en-au/VERTEX-N-TSM-500NEG18R.28/6656012"),
    R("r-mea-selfuse", "MEA self-use generators in parallel", "MEA (utility, official)", "https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX"),
    R("r-pea-ppim", "PEA self-use connection requests (PPIM)", "PEA (utility, official)", "https://ppim.pea.co.th/app/v2/emr/project/parallel/DG-SELF"),
    R("r-erc", "ERC notice on self-use generation (2025)", "ERC (regulator, official)", "https://www.erc.or.th/th/media/1307"),
    R("r-bl-sizing", "Billionslight illustrative sizing model (net yield, panel rounding, 24-hour direct-use simulation)", "src/engine/energy-flow/sizing.ts (internal)"),
    R("r-bl-policy", "Billionslight electrical-accuracy and safety policy", "docs/electrical-accuracy.md (internal)"),
  ],
  technicalClaims: [
    claim("c-panels", "3, 5 และ 10 kWp = แผง 500 W จำนวน 6, 10 และ 20 แผง", "kWp = panels × Wp ÷ 1000; illustrative houses.", ["r-bl-sizing", "r-module"]),
    claim("c-not-bigger", "ระบบใหญ่ขึ้นไม่ได้ประหยัดมากขึ้นเสมอไป ต้องดูว่าใช้ไฟเท่าไรและช่วงไหน", "Self-use depends on load timing; no savings figures.", ["r-bl-sizing"]),
    claim("c-units", "ดูจำนวนหน่วยไฟ (kWh) ในบิล 600 หน่วย/เดือน ≈ 20 หน่วย/วัน · 1 หน่วย = 1 kWh", "Billing unit = kWh; ÷ 30 days.", ["r-mea-selfuse", "r-bl-sizing"]),
    claim("c-history", "ควรดูการใช้ไฟย้อนหลังหลายเดือน", "Use varies by season; not from one bill alone.", ["r-bl-sizing"]),
    claim("c-timing", "บ้านที่ใช้ไฟกลางวันมาก มักใช้ไฟโซลาร์โดยตรงได้มากกว่า", "Direct use = min(PV, load) per interval.", ["r-bl-sizing"]),
    claim("c-direct", "ตัวอย่าง: 4 kWp บ้าน A ใช้โดยตรง ≈ 12.3 หน่วย บ้าน B ≈ 3.7 หน่วย (จาก 16 หน่วย)", "Illustrative clear-day simulation, 15-min steps, export allowed, no battery.", ["r-bl-sizing"]),
    claim("c-factors", "ไฟที่ผลิตได้ ขึ้นกับแดด ทิศหลังคา อุณหภูมิ เงา และประสิทธิภาพระบบ", "General PV yield factors.", ["r-pvwatts", "r-gsa"]),
    claim("c-yield", "ตัวอย่างสมมติ 1 kWp ≈ 4 หน่วย/วัน หักการสูญเสียแล้ว", "Net specific yield ≈ GSA 3.8–4.0 near Bangkok; illustrative, not a guarantee.", ["r-gsa", "r-pakkret", "r-eppo"]),
    claim("c-psh", "Peak Sun Hours ไม่ใช่จำนวนชั่วโมงที่มีแดด", "PSH = daily irradiation ÷ 1 kW/m².", ["r-eppo", "r-pvwatts"]),
    claim("c-kwp-not-kw", "ระบบ 5 kWp ไม่ได้ผลิต 5 kW ตลอดวัน", "Power follows the sun; the illustrative curve peaks ≈ 3 kW.", ["r-pvwatts", "r-bl-sizing"]),
    claim("c-sizing", "15 ÷ 4 = 3.75 kWp → 8 แผง × 500 W = 4 kWp → ≈ 16 หน่วย/วัน", "Preliminary sizing with panel rounding.", ["r-bl-sizing"]),
    claim("c-preliminary", "เป็นการประมาณการเบื้องต้น ต้องสำรวจหน้างานจริง", "Not a design.", ["r-bl-policy"]),
    claim("c-too-small", "ระบบเล็กไปยังซื้อไฟมาก ใหญ่เกินไปอาจมีไฟเหลือที่ใช้ได้ไม่เต็มที่", "Diminishing returns at the same load.", ["r-bl-sizing"]),
    claim("c-zero-export", "Zero Export ไม่มีแบตเตอรี่ อินเวอร์เตอร์อาจต้องลดกำลังผลิต", "Curtailed energy is not generated (EP007).", ["r-bl-sizing", "r-mea-selfuse"]),
    claim("c-checks", "ดูพื้นที่หลังคา ทิศ เงา โครงสร้าง ระบบไฟของบ้าน และอุปกรณ์ที่เข้ากันได้", "Site survey items.", ["r-bl-policy", "r-mea-selfuse"]),
    claim("c-approval", "ต้องขออนุญาตเชื่อมต่อกับการไฟฟ้า และใช้อุปกรณ์ที่ขึ้นทะเบียน", "General wording only; no thresholds or rates.", ["r-mea-selfuse", "r-pea-ppim", "r-erc"]),
    claim("c-future", "วางแผนเผื่อ EV หรือแบตเตอรี่ในอนาคต", "Battery optional; EV adds load.", ["r-bl-policy"]),
    claim("c-no-diy", "ให้ผู้เชี่ยวชาญออกแบบและตรวจสอบระบบ", "Never DIY.", ["r-bl-policy"]),
    claim("c-summary", "สรุป: หน่วยไฟ ช่วงเวลา ผลผลิตต่อ kWp และใหญ่สุดไม่ใช่คำตอบเสมอไป", "Summary.", ["r-bl-sizing"]),
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "owner", at: "2026-12-17", note: "Stage 1 approved (D1–D12, cover B). Stage 2 built from the approved lines; claims await human verification." }] },
};

const out = path.join(root, "src/episodes/ep009-solar-sizing.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
console.log(`sizing: ${num(SIZING.preliminaryKwp)} kWp → ${SIZING.panels} panels → ${num(SIZING.arrayKwp)} kWp → ${n1(SIZING.estimatedDailyKwh)} kWh/day · direct A ${n1(directA)}`);
