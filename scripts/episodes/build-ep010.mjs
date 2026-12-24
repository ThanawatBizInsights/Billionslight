#!/usr/bin/env node
/**
 * EP010 — ติดโซลาร์เซลล์ กี่ปีถึงจะคืนทุน? (ep010-solar-savings-payback)
 * Builds src/episodes/ep010-solar-savings-payback.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep010-stage1-plan.md, D1–D14 + cover C approved 2026-12-22).
 *
 *   npx tsx scripts/episodes/build-ep010.mjs      (tsx: imports the engine's finance model)
 *
 * Every number on screen comes from src/engine/energy-flow/finance.ts (Mode A, illustrative): 5 kWp × 4 kWh/kWp/day
 * = 20 kWh/day available; 70 % used = 14 kWh; × ฿4.50 (illustrative avoided rate) = ฿63/day; ฿22,995/yr; ฿1,916.25/month;
 * − ฿1,500 maintenance = ฿21,495 net; ฿150,000 ÷ 21,495 = 6.98 yr. Zero Export, export revenue 0. The overlays receive
 * only the INPUTS (`finance`) and compute the values themselves; tests/ep010.test.ts checks that the captions and the
 * computed values agree.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EP010_LINES } from "./ep010-lines.mjs";
import { simpleSavings } from "../../src/engine/energy-flow/finance.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative inputs (D2, D5, D9)
export const KWP = 5;
export const PANELS = 10;
export const NET_YIELD = 4;
export const STD = {
  solarKwhPerDay: KWP * NET_YIELD, // 20
  utilisation: 0.7,
  avoidedRate: 4.5,
  investment: 150000,
  maintenancePerYear: 1500,
};
export const MONTHLY_KWH = 600;
export const LEVELS = [
  { label: "บ้าน A", utilisation: 0.4 },
  { label: "บ้าน B", utilisation: 0.7 },
  { label: "บ้าน C", utilisation: 1, note: "กรณีอุดมคติ" },
];
export const RESULT = simpleSavings(STD);
const fin = (extra = {}) => ({ ...STD, ...extra });

// ---------------------------------------------------------------- dialogue (approved lines; mock spacing until the timing lock)
const BY_ID = Object.fromEntries(EP010_LINES.map(([id, castId, , text, speak]) => [id, { id, castId, text, speak }]));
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
const at = (line, offset = 0) => ({ from: 0, onLine: line, offset });

// ---------------------------------------------------------------- electrical (grid-tied, Zero Export, no battery)
const ongrid = (irr, houseKw, extra = {}) => ({
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: KWP, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted: false, ...extra,
});
const key = (irr, houseKw, extra = {}) => ({ frame: 0, transitionFrames: 0, scenario: ongrid(irr, houseKw), ...extra });
// midday: 5 kW available, the house draws 3.5 kW (70 %); zero export → the inverter limits output to the load
const NOON = () => key(1, 3.5);

// ---------------------------------------------------------------- sets + framings
const HOUSE_ENV = { id: "modern-thai-house", options: { pvPanels: PANELS } };
const CUT = { id: "energy-cutaway-house", options: { pvCols: 5 } };
const TWIN = { id: "twin-solar-houses", options: { a: { pvPanels: 0 }, b: { pvPanels: PANELS } } };
const GAP = 22; // triple-solar-houses
const TWIN_GAP = 24;
const TRIPLE = (states) => ({ id: "triple-solar-houses", options: { a: { pvPanels: PANELS }, b: { pvPanels: PANELS }, c: { pvPanels: PANELS } }, ...(states ? { states } : {}) });

const HOUSE = [1.5, 3, 0.5];
const AERIAL = { distance: 34, height: 22, azimuth: 0.62, fov: 46 };
const ROOF_S = [1.5, 4.2, -0.2];
const ROOF = { distance: 25, height: 9, azimuth: 0.85, fov: 46 };
const CUT_S = [1.2, 2.6, 0];
const CUT_F = { distance: 30, height: 9, azimuth: 0.45, fov: 48 };
const METER_SPOT = [9.7, 1.2, 7.4];
const FRONT = [3.25, 1.1, 7.7];
const SUNNY_POS = [3.9, 0, 7.8];
const TON_POS = [2.6, 0, 7.6];
const SUNNY_AT = (rotationY = -0.3) => ({ castId: "sunny", keyframes: [{ frame: 0, position: SUNNY_POS, rotationY }] });
const TON_AT = (rotationY = 0.45) => ({ castId: "ton", keyframes: [{ frame: 0, position: TON_POS, rotationY }] });
const TABLET = [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }];
const twoShot = (from, extra = {}) => ({ from, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false, ...extra });
const TWIN_S = [TWIN_GAP / 2, 3.6, 0];
const TWIN_F = { distance: 44, height: 10, azimuth: 1.05, fov: 46 };
const TRIPLE_S = [GAP + 7, 10, 0];
const TRIPLE_F = { distance: 46, height: 12, azimuth: 1.28, fov: 46 };

// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 final, 2026-12-23)
// Landscape is recomposed, never cropped: the finance panels sit in a left column, so each camera aims k m to
// camera-left (along the screen-right vector at the shot's azimuth) and backs off a little — the house, cutaway, meter
// or garage fills the right. Same shots, same line anchors, same timing lock as 9:16; only the framing changes.
const W = (shots) => ({ "16:9": { camera: { shots } } });
const L = (anchor) => ({ layouts: { "16:9": { anchor } } });
const ANCHOR_XYZ = { inverter: [5.4, 1.75, -2.8] }; // energy-cutaway-house
const shiftL = (p, az, k) => {
  const v = typeof p === "string" ? ANCHOR_XYZ[p] : p;
  return [+(v[0] - k * Math.cos(az)).toFixed(2), v[1], +(v[2] + k * Math.sin(az)).toFixed(2)];
};
const backOff = (f, b) => (f ? { ...f, distance: +(f.distance * b).toFixed(2) } : f);
/** 16:9 version of a 9:16 shot list: aim k m to camera-left, back off by b. */
const land = (shots, k = 4.2, b = 1.12) =>
  W(shots.map((sh) => {
    const az = sh.params.end?.azimuth ?? sh.params.start?.azimuth ?? 0.4;
    return { ...sh, subject: shiftL(sh.subject, az, k), ...(Array.isArray(sh.subject2) || typeof sh.subject2 === "string" ? { subject2: shiftL(sh.subject2, az, k) } : {}), params: { ...sh.params, start: backOff(sh.params.start, b), end: backOff(sh.params.end, b) } };
  }));
const TWO_S169 = [1.25, 1.2, 8.1];
const TWO169 = { distance: 5.0, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 };
const two169 = (from, extra = {}) => ({ from, preset: "orbit-around-equipment", subject: TWO_S169, params: TWO169, labels: false, ...extra });
const COL = 0.27; // left panel column centre

// ---------------------------------------------------------------- OPENING A–D (mandatory house-first)
const dAB = lines(4, "narr-o1", "narr-o2");
const sAB = {
  id: "oA-house",
  title: "A/B The house with 5 kWp (10 panels), ฿150,000 → onto the roof + hook",
  durationInFrames: lenOf(dAB, 16),
  environment: HOUSE_ENV,
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: HOUSE, params: { start: { ...AERIAL, distance: 40, height: 26 }, end: AERIAL }, labels: false },
      move(0, "aerial-to-roof", HOUSE, ROOF_S, AERIAL, ROOF, { onLine: "narr-o2", offset: -6 }),
    ],
  },
  formats: null, // set below from the 9:16 shots (house on the right, hook in the left column)
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: dAB,
  overlays: [
    wtag("kwp", "arrayCenter", `${KWP} kWp · ${PANELS} แผง`, { style: "large", color: "solarDC", from: 8 }),
    hook("cost", `ลงทุน ${STD.investment.toLocaleString("en-US")} บาท`, [0.5, 0.08], { from: 30, untilLine: "narr-o2", ...L([COL, 0.14]) }),
    hook("hook", `ลงทุน ${STD.investment.toLocaleString("en-US")} บาท\nกี่ปีคืนทุน?`, [0.5, 0.08], { onLine: "narr-o2", offset: 0, ...L([COL, 0.14]) }),
  ],
  claimIds: ["c-system", "c-cost"],
};

const dC = lines(8, "ton-o1");
const sC = {
  id: "oC-cutaway",
  title: "C Cutaway at midday: available vs used, Zero Export limits the inverter (live flows)",
  durationInFrames: lenOf(dC, 36),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: CUT,
  lighting: { preset: "midday-sun" },
  camera: { shots: [fixed(0, "cutaway-reveal", CUT_S, CUT_F)] },
  formats: land([fixed(0, "cutaway-reveal", CUT_S, CUT_F)], 0, 0.92),
  electrical: [NOON()],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: dC,
  overlays: [
    wtag("pv", "roofArray", `ผลิตได้ ≈ ${RESULT.usedKwhPerDay + RESULT.unusedKwhPerDay} หน่วย/วัน`, { color: "solarDC", from: 4 }),
    wtag("use", "livingRoom", `ใช้ได้จริง ${RESULT.usedKwhPerDay} หน่วย`, { color: "householdLoad", from: 14 }),
    wtag("bill", "meter", "ยังซื้อไฟบางส่วน", { color: "utilityGridAC", onLine: "ton-o1", offset: 20 }),
  ],
  claimIds: ["c-bill-remains"],
};

const dD = lines(30, "sunny-o1");
const sD = {
  id: "oD-characters",
  title: "D Back to the house → Sunny + Ton on the lawn",
  durationInFrames: lenOf(dD, 24),
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: HOUSE_ENV,
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: FRONT, params: { start: { distance: 26, height: 10, azimuth: 0.55 }, end: { distance: 7, height: 0.9, azimuth: 0.08 } }, labels: false }] },
  formats: W([{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: [2.4, 1.2, 7.7], params: { start: { distance: 26, height: 10, azimuth: 0.55 }, end: { distance: 4.6, height: 0.3, azimuth: 0.35, fov: 44 } }, labels: false }]),
  characters: [
    { ...SUNNY_AT(-0.2), clips: [{ clip: "wave", from: 0, onLine: "sunny-o1", durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "scratch-head", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: dD,
  overlays: [hook("t", "ประหยัดเท่าไร\n= ไฟที่ใช้ได้จริง", [0.5, 0.07], { onLine: "sunny-o1", offset: 50, ...L([COL, 0.12]) })],
  claimIds: ["c-bill-remains", "c-utilisation"],
};

// ---------------------------------------------------------------- S02 available vs used (cutaway)
const d2 = lines(10, "narr-01", "sunny-01", "narr-02");
const s02 = {
  id: "s02-available-used",
  title: "S02 20 kWh/day available, 14 used (70 %), 6 = limited output under Zero Export (not wasted energy)",
  durationInFrames: lenOf(d2, 50),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: CUT,
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      fixed(0, "cutaway-reveal", CUT_S, { ...CUT_F, distance: 34, height: 10 }),
      move(0, "orbit-around-equipment", "inverter", "inverter", { distance: 9, height: 2.5, azimuth: 0.4, fov: 46, orbit: 0 }, { distance: 8, height: 2.2, azimuth: 0.55, fov: 46, orbit: 0 }, { onLine: "narr-02", offset: 10 }),
    ],
  },
  formats: null, // set below from the 9:16 shots

  electrical: [NOON()],
  energyFlow: { labels: false, pathScale: 1.4 },
  dialogue: d2,
  overlays: [
    panel("bar", "use-bar", [0.5, 0.04], {
      text: `ระบบ ${KWP} kWp · ต่อวัน (ตัวอย่างสมมติ)`, onLine: "narr-01", offset: 10, ...L([COL, 0.1]),
      finance: fin(), steps: [{ from: 0 }, at("sunny-01", 20)],
    }),
    wtag("inv", "inverter", "อินเวอร์เตอร์ลดกำลังผลิต", { color: "inverterAC", onLine: "narr-02", offset: 30 }),
  ],
  claimIds: ["c-yield", "c-utilisation", "c-zero-export"],
};

// ---------------------------------------------------------------- S03 savings at the meter
const d3 = lines(10, "ton-01", "sunny-02", "narr-03");
const s03 = {
  id: "s03-savings",
  title: "S03 At the meter: 14 × ฿4.50 = ฿63/day → ฿22,995/yr → ≈ ฿1,916/month (illustrative avoided rate)",
  durationInFrames: lenOf(d3, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: HOUSE_ENV,
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "front-exterior", subject: METER_SPOT, params: { start: { distance: 6.2, height: 0.5, azimuth: 0.05, fov: 40 }, end: { distance: 5.6, height: 0.4, azimuth: 0.0, fov: 40 }, lookLift: -0.9 }, labels: false },
    ],
  },
  formats: W([{ from: 0, preset: "front-exterior", subject: [7.6, 1.2, 7.4], params: { start: { distance: 6.9, height: 0.5, azimuth: 0.05, fov: 40 }, end: { distance: 6.3, height: 0.4, azimuth: 0.0, fov: 40 }, lookLift: -0.9 }, labels: false }]),
  characters: [
    { castId: "ton", keyframes: [{ frame: 0, position: [8.85, 0, 7.7], rotationY: 0.45 }], clips: [{ clip: "scratch-head", from: 0, onLine: "ton-01", durationInFrames: 50 }], props: TABLET, expression: [{ frame: 0, expression: "curious" }, { frame: 0, onLine: "narr-03", expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
    { castId: "sunny", keyframes: [{ frame: 0, position: [10.55, 0, 7.9], rotationY: -0.45 }], clips: [{ clip: "point", from: 0, onLine: "sunny-02", offset: 10, durationInFrames: 60, params: { target: "meterPillar" } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
  ],
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: d3,
  overlays: [
    panel("calc", "savings-calc", [0.5, 0.03], {
      text: "อัตราค่าไฟที่ลดได้ ฿4.50/หน่วย (ตัวอย่างสมมติ)", onLine: "sunny-02", ...L([COL, 0.25]),
      finance: fin(), financeRows: ["daily", "annual", "monthly"],
      steps: [at("sunny-02", 60), at("narr-03", 0), at("narr-03", 80)],
    }),
    wtag("meter", "meterPillar", "มิเตอร์: ซื้อไฟน้อยลง", { color: "utilityGridAC", onLine: "ton-01", offset: 10 }),
  ],
  claimIds: ["c-rate", "c-savings"],
};

// ---------------------------------------------------------------- S04 twin houses, before / after (energy charge only)
const d4 = lines(10, "narr-04", "sunny-03");
const s04 = {
  id: "s04-bill",
  title: "S04 Same 600 kWh/month: without solar ฿2,700 vs with 5 kWp ฿810 (energy charge only); saving ฿1,890",
  durationInFrames: lenOf(d4, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TWIN,
  lighting: { preset: "midday-sun" },
  camera: { shots: [move(0, "roof-orbit", TWIN_S, TWIN_S, { ...TWIN_F, azimuth: 0.95 }, TWIN_F)] },
  formats: land([move(0, "roof-orbit", TWIN_S, TWIN_S, { ...TWIN_F, azimuth: 0.95 }, TWIN_F)], 12, 0.95),
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: d4,
  overlays: [
    wtag("before", "arrayCenterA", "ก่อนติดโซลาร์", { style: "large", color: "utilityGridAC", from: 6 }),
    wtag("after", "arrayCenterB", `หลังติด ${KWP} kWp`, { style: "large", color: "solarDC", from: 16 }),
    panel("bill", "bill-compare", [0.5, 0.03], {
      onLine: "narr-04", offset: 10, ...L([COL, 0.28]),
      finance: fin({ monthlyKwh: MONTHLY_KWH }),
      steps: [at("narr-04", 0), at("narr-04", 110), at("sunny-03", 90)],
    }),
  ],
  claimIds: ["c-bill-example", "c-energy-only"],
};

// ---------------------------------------------------------------- S05 payback timeline
const d5 = lines(10, "narr-05", "sunny-04");
const s05 = {
  id: "s05-payback",
  title: "S05 Net ฿21,495/yr after ฿1,500 maintenance; cumulative cash flow from −฿150,000 crosses zero at ≈ 7 years",
  durationInFrames: lenOf(d5, 80),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: HOUSE_ENV,
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      move(0, "roof-orbit", ROOF_S, ROOF_S, { ...ROOF, azimuth: 0.6 }, ROOF),
      move(0, "house-zoom-out", ROOF_S, HOUSE, ROOF, { ...AERIAL, distance: 40 }, { onLine: "sunny-04", offset: 0 }),
    ],
  },
  formats: null, // set below from the 9:16 shots

  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: d5,
  overlays: [
    panel("net", "savings-calc", [0.5, 0.03], {
      onLine: "narr-05", untilLine: "sunny-04", ...L([COL, 0.22]),
      finance: fin(), financeRows: ["annual", "maintenance", "net"],
      steps: [{ from: 0 }, at("narr-05", 30), at("narr-05", 90)],
    }),
    panel("timeline", "payback-timeline", [0.5, 0.03], {
      onLine: "sunny-04", finance: fin({ years: 25 }), ...L([COL, 0.27]),
      countdown: { hours: 25, frames: 210, onLine: "sunny-04", offset: 10 },
    }),
    panel("calc", "savings-calc", [0.5, 0.62], {
      onLine: "sunny-04", offset: 20, ...L([COL, 0.7]),
      finance: fin(), financeRows: ["payback"],
    }),
  ],
  claimIds: ["c-maintenance", "c-payback", "c-simple"],
};

// ---------------------------------------------------------------- S06 three houses: same system, cost and sun (highlight)
// Day → night time-lapse: house A (40 %) uses most of its power in the evening (lights on), C (100 %) in the day.
const s06Lines = lines(10, "narr-06", "sunny-05");
const s06 = {
  id: "s06-three-houses",
  title: "S06 Three identical 5 kWp houses (฿150,000, same sun) at 40 / 70 / 100 % use: payback 12.9 / 7.0 / 4.8 yr",
  durationInFrames: lenOf(s06Lines, 70),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: TRIPLE([
    { frame: 0, values: { "a:lights": 0, "b:lights": 0, "c:lights": 0 }, transitionFrames: 0 },
    { frame: 0, onLine: "sunny-05", offset: 0, values: { "a:lights": 1, "b:lights": 0.7, "c:lights": 0.35 }, transitionFrames: 30 },
  ]),
  lighting: {
    preset: "midday-sun",
    transitions: [
      { frame: 0, onLine: "narr-06", offset: 120, preset: "golden-hour", transitionFrames: 60 },
      { frame: 0, onLine: "sunny-05", offset: 0, preset: "evening", transitionFrames: 40 },
    ],
  },
  camera: { shots: [move(0, "roof-orbit", TRIPLE_S, TRIPLE_S, { ...TRIPLE_F, azimuth: 1.18 }, TRIPLE_F)] },
  formats: land([move(0, "roof-orbit", TRIPLE_S, TRIPLE_S, { ...TRIPLE_F, azimuth: 1.18 }, TRIPLE_F)], 18, 1.05),
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: s06Lines,
  overlays: [
    ...LEVELS.map((l, i) => wtag(`h-${"abc"[i]}`, `arrayCenter${"ABC"[i]}`, `${"ABC"[i]} · ใช้ได้ ${Math.round(l.utilisation * 100)}%`, { style: "large", color: "solarDC", onLine: "narr-06", offset: 60 + i * 14 })),
    panel("cmp", "payback-compare", [0.5, 0.03], {
      onLine: "narr-06", offset: 100, ...L([COL, 0.25]),
      finance: fin({ cases: LEVELS }),
      steps: [{ from: 0 }, { from: 14 }, { from: 28 }],
    }),
  ],
  claimIds: ["c-three-houses", "c-ideal"],
};

// ---------------------------------------------------------------- S07 battery + real-world factors (qualitative, D7/D8)
const d7 = lines(10, "ton-03", "sunny-06", "narr-08");
const s07 = {
  id: "s07-battery-factors",
  title: "S07 A battery does not always pay back faster (extra cost, losses, replacement); real numbers depend on tariff, Ft, degradation, replacements",
  durationInFrames: lenOf(d7, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 5.6, height: 0.6, azimuth: 0.15, fov: 52, orbit: 0 }, labels: false }] },
  formats: W([{ from: 0, preset: "orbit-around-equipment", subject: [-2.4, 1.1, -2.9], params: { distance: 6.2, height: 0.7, azimuth: 0.15, fov: 50, orbit: 0 }, labels: false }]),
  electrical: [{ frame: 0, transitionFrames: 0, scenario: { inverterType: "hybrid", gridStatus: "connected", solarIrradiance: 0.6, pvRatedKw: KWP, inverterRatedKw: 5, householdLoadKw: 1.2, exportPermitted: false, battery: { present: true, capacityKwh: 10, stateOfCharge: 0.6, maxPowerKw: 5, minSoc: 0.2 } } }],
  energyFlow: { labels: false },
  dialogue: d7,
  overlays: [
    wtag("bat", "battery", "แบตเตอรี่ (ทางเลือก)", { style: "large", color: "batteryDC", onLine: "ton-03", offset: 20, untilLine: "narr-08" }),
    panel("battery", "summary-cards", [0.5, 0.04], {
      onLine: "sunny-06", untilLine: "narr-08", ...L([COL, 0.16]),
      cards: [
        { title: "แบตเตอรี่ ≠ คืนทุนเร็วขึ้นเสมอ", text: "ต้องคำนวณแยก", color: "batteryDC" },
        { title: "มีต้นทุนเพิ่ม", text: "และการสูญเสียเมื่อชาร์จ–จ่ายไฟ", color: "inactive" },
        { title: "ต้องเปลี่ยนตามอายุการใช้งาน", text: "", color: "inactive" },
      ],
    }),
    panel("factors", "summary-cards", [0.5, 0.04], {
      onLine: "narr-08", ...L([COL, 0.2]),
      cards: [
        { title: "อัตราค่าไฟ", text: "เปลี่ยนตามประกาศ", color: "utilityGridAC" },
        { title: "ค่า Ft", text: "ปรับทุกงวด", color: "utilityGridAC" },
        { title: "การเสื่อมของแผง", text: "ผลิตได้ลดลงตามอายุ", color: "solarDC" },
        { title: "ค่าเปลี่ยนอุปกรณ์", text: "เช่น อินเวอร์เตอร์", color: "inverterAC" },
      ],
    }),
  ],
  claimIds: ["c-battery", "c-factors"],
};

// ---------------------------------------------------------------- S08 summary + EP011 teaser
const d8 = lines(10, "sunny-07", "narr-09");
const s08 = {
  id: "s08-summary",
  title: "S08 Four takeaways; EP011 teaser (solar panel technologies)",
  durationInFrames: lenOf(d8, 70),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: HOUSE_ENV,
  lighting: { preset: "golden-hour" },
  camera: {
    shots: [
      twoShot(0),
      { from: 0, onLine: "narr-09", offset: 6, preset: "house-zoom-out", subject: FRONT, subject2: HOUSE, params: { start: { distance: 6, height: 0.8, azimuth: 0.15, fov: 36 }, end: { distance: 30, height: 16, azimuth: 0.55, fov: 44 } }, labels: false },
    ],
  },
  formats: W([
    two169(0),
    { from: 0, onLine: "narr-09", offset: 6, preset: "house-zoom-out", subject: [2.4, 1.2, 7.7], subject2: HOUSE, params: { start: { distance: 4.6, height: 0.3, azimuth: 0.35, fov: 44 }, end: { distance: 36, height: 15, azimuth: 0.55, fov: 34 } }, labels: false },
  ]),
  characters: [
    { ...SUNNY_AT(-0.35), clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-07", offset: 30, durationInFrames: 50 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { ...TON_AT(0.45), clips: [{ clip: "nod", from: 0, onLine: "sunny-07", offset: 60, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [NOON()],
  energyFlow: { labels: false },
  dialogue: d8,
  overlays: [
    panel("sum", "summary-cards", [0.5, 0.04], {
      onLine: "sunny-07", untilLine: "narr-09", ...L([COL, 0.24]),
      cards: [
        { title: "ต้นทุนการติดตั้ง", text: "ราคาระบบทั้งหมด", color: "inactive" },
        { title: "ปริมาณไฟที่นำมาใช้ได้จริง", text: "ใช้ตอนมีแดดได้มาก ประหยัดได้มาก", color: "solarDC" },
        { title: "ค่าไฟที่ประหยัดได้", text: "ขึ้นกับอัตราค่าไฟของบ้าน", color: "utilityGridAC" },
        { title: "ค่าใช้จ่ายตลอดอายุการใช้งาน", text: "ดูแลรักษา และเปลี่ยนอุปกรณ์", color: "inverterAC" },
      ],
    }),
    hook("next", "ตอนหน้า: แผงโซลาร์มีกี่แบบ\nเลือกอย่างไรดี?", [0.5, 0.1], { onLine: "narr-09", offset: 30, ...L([0.5, 0.1]) }),
  ],
  claimIds: ["c-summary"],
};

const scenes = [sAB, sC, sD, s02, s03, s04, s05, s06, s07, s08];
// 16:9: house and cutaway scenes reuse their 9:16 shots, re-aimed for the left panel column.
sAB.formats = land(sAB.camera.shots, 9, 1.0);
s02.formats = land(s02.camera.shots);
s05.formats = land(s05.camera.shots, 7, 1.05);

const R = (id, title, source, url) => ({ id, title, source, ...(url ? { url } : {}) });
const claim = (id, text, meaning, referenceIds) => ({ id, text, meaning, referenceIds, status: "needs-human-review" });
const episode = {
  schemaVersion: 1,
  id: "ep010-solar-savings-payback",
  title: "ติดโซลาร์เซลล์ กี่ปีถึงจะคืนทุน?",
  topic:
    "Simplified (Mode A) savings and payback for a grid-tied 5 kWp home system without battery under Zero Export: 20 kWh/day available (illustrative 4 kWh/kWp/day), 70 % used directly = 14 kWh; illustrative avoided rate ฿4.50/kWh (not an official tariff) → ฿63/day, ฿22,995/yr, ≈ ฿1,916/month; maintenance ฿1,500/yr → net ฿21,495; simple payback 150,000 ÷ 21,495 ≈ 7 years. The bill never disappears; unused solar under Zero Export is limited output, not wasted energy; export revenue 0. Three identical houses at 40/70/100 % use: 12.9 / 7.0 / 4.8 years. A battery does not automatically pay back faster. Real results depend on tariff, Ft, degradation and replacements. No guaranteed savings or returns.",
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
    R("r-pea-tariff", "Residential tariff from the September 2026 bill (rate 1.1.1 / 1.1.2)", "PEA (utility, official)", "https://www.pea.co.th/news/corporate-news/2412"),
    R("r-erc-ft", "Ft for September–December 2026 (16.23 satang/kWh)", "ERC (regulator, official)", "https://www.erc.or.th/"),
    R("r-gsa", "Global Solar Atlas (PVOUT, specific yield)", "World Bank / Solargis", "https://globalsolaratlas.info/detail?c=13%2C101%2C6&s=13%2C101"),
    R("r-nrel-deg", "Photovoltaic degradation rates (median ≈ 0.5 %/yr)", "NREL (research)", "https://www.nrel.gov/docs/fy12osti/51664.pdf"),
    R("r-mea-selfuse", "MEA self-use generators in parallel", "MEA (utility, official)", "https://www.mea.or.th/other-services/electricity-producers/generator-for-self-use/Jh40vVljX"),
    R("r-bl-finance", "Billionslight illustrative finance model (Mode A savings, simple payback; Mode B cash flow)", "src/engine/energy-flow/finance.ts (internal)"),
    R("r-bl-policy", "Billionslight electrical-accuracy and safety policy", "docs/electrical-accuracy.md (internal)"),
  ],
  technicalClaims: [
    claim("c-system", "5 kWp = แผง 500 W จำนวน 10 แผง", "kWp = panels × Wp ÷ 1000; illustrative house.", ["r-bl-finance"]),
    claim("c-cost", "ต้นทุนการติดตั้งตัวอย่าง 150,000 บาท", "Illustrative installed cost inside the reported 130–215k range; not a quote.", ["r-bl-finance"]),
    claim("c-bill-remains", "ติดโซลาร์แล้วค่าไฟไม่หายทั้งหมด", "Night use and the remaining purchases are still billed.", ["r-bl-finance"]),
    claim("c-utilisation", "ประหยัดเท่าไร ขึ้นกับไฟโซลาร์ที่ใช้ได้จริง", "Savings = used kWh × avoided rate.", ["r-bl-finance"]),
    claim("c-yield", "ตัวอย่าง 5 kWp ผลิตได้ราววันละ 20 หน่วย", "Illustrative 4 kWh/kWp/day (GSA ≈ 3.8–4.0 near Bangkok); not a guarantee.", ["r-gsa", "r-bl-finance"]),
    claim("c-zero-export", "Zero Export: อินเวอร์เตอร์ลดกำลังผลิต ไม่ได้ผลิตออกมาแล้วทิ้ง", "Curtailed potential is not generated (EP007).", ["r-mea-selfuse", "r-bl-policy"]),
    claim("c-rate", "อัตราค่าไฟที่ลดได้ ฿4.50/หน่วย เป็นตัวอย่างสมมติ", "Illustrative avoided rate; checked against the September 2026 residential blocks + Ft; not an official tariff.", ["r-pea-tariff", "r-erc-ft"]),
    claim("c-savings", "14 หน่วย × ฿4.50 = ฿63/วัน → ฿22,995/ปี → ≈ ฿1,916/เดือน", "Mode A arithmetic.", ["r-bl-finance"]),
    claim("c-bill-example", "600 หน่วย: ฿2,700 → ฿810 ประหยัด ฿1,890 (คิดเฉพาะค่าพลังงาน)", "Energy charge only; a full bill also has service charge, Ft and VAT.", ["r-bl-finance", "r-pea-tariff"]),
    claim("c-energy-only", "ไม่รวมค่าบริการ ค่า Ft และ VAT", "Stated simplification.", ["r-pea-tariff"]),
    claim("c-maintenance", "ค่าดูแลรักษาตัวอย่าง ฿1,500/ปี", "Illustrative cleaning + inspection.", ["r-bl-finance"]),
    claim("c-payback", "150,000 ÷ 21,495 ≈ 7 ปี", "Simple payback on net savings (6.98 yr).", ["r-bl-finance"]),
    claim("c-simple", "ตัวอย่างอย่างง่าย: ประหยัดเท่ากันทุกปี", "No degradation, price changes, replacements or discounting in Mode A.", ["r-bl-finance"]),
    claim("c-three-houses", "ใช้ได้จริง 40 / 70 / 100% → คืนทุน ≈ 12.9 / 7.0 / 4.8 ปี", "Same system, cost and sun; Mode A.", ["r-bl-finance"]),
    claim("c-ideal", "ใช้ได้ 100% เป็นกรณีอุดมคติ", "Rarely achieved without storage or ideal load timing.", ["r-bl-finance"]),
    claim("c-battery", "แบตเตอรี่ไม่ได้ทำให้คืนทุนเร็วขึ้นเสมอไป", "Extra cost, round-trip losses, replacement; must be calculated separately. No battery numbers.", ["r-bl-finance", "r-bl-policy"]),
    claim("c-factors", "ตัวเลขจริงขึ้นกับอัตราค่าไฟ ค่า Ft การเสื่อมของแผง และค่าเปลี่ยนอุปกรณ์", "Mode B factors (plan + calculator only).", ["r-pea-tariff", "r-erc-ft", "r-nrel-deg"]),
    claim("c-summary", "ดูต้นทุน ไฟที่ใช้ได้จริง ค่าไฟที่ประหยัด และค่าใช้จ่ายตลอดอายุ", "Summary; no guaranteed savings or returns.", ["r-bl-finance"]),
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "owner", at: "2026-12-22", note: "Stage 1 approved (D1–D14, cover C). Stage 2 built from the approved lines; claims await human verification." }] },
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const out = path.join(root, "src/episodes/ep010-solar-savings-payback.episode.json");
  fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
  console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
  console.log(`Mode A: used ${RESULT.usedKwhPerDay} kWh/day · ฿${RESULT.dailySavings}/day · ฿${RESULT.annualGross}/yr · ฿${RESULT.monthlyAverage}/month · net ฿${RESULT.annualNet} · payback ${RESULT.paybackNetYears?.toFixed(2)} yr`);
}
export { episode };
