#!/usr/bin/env node
/**
 * EP006 — kW กับ kWh ต่างกันอย่างไร? (ep006-power-vs-energy)
 * Builds src/episodes/ep006-power-vs-energy.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep006-stage1-plan.md, decisions D1–D11 as recommended, approved 2026-12-08).
 *
 *   node scripts/episodes/build-ep006.mjs
 *
 * Every kW / kWh / baht figure on screen is COMPUTED (src/engine/energy-flow/energy.ts on simulated clocks, the
 * rules engine for flows) from the illustrative values below — the builder only sets profiles, loads and the
 * reveal anchors. Illustrative system: 5 kWp array, 5 kW hybrid inverter, 10 kWh battery (EP003–EP005).
 * Not a product, not an official tariff, not installation guidance. 9:16 first; 16:9 after the 9:16 final.
 *
 * House-first re-cut (owner-approved 2026-12-08): opening A–D replaces S01; S03 runs in the cutaway house, S05 at the
 * meter pillar in front of the house; S02/S06/S07/S08 use the house-first camera moves and world tags.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPENING_SCENES } from "./build-ep006-house-first.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative values (Stage 1)
export const APPLIANCES = [
  { id: "light-living", label: "หลอด LED", w: 10 },
  { id: "fan", label: "พัดลม", w: 50 },
  { id: "ac-living", label: "แอร์", w: 1000 },
  { id: "water-heater", label: "เครื่องทำน้ำอุ่น", w: 3500 },
];
export const EQUAL = [
  { label: "A", kw: 1, hours: 1 },
  { label: "B", kw: 0.5, hours: 2 },
  { label: "C", kw: 0.1, hours: 10 },
];
export const BILL = { kw: 1, hoursPerDay: 8, days: 30, rate: 4.5 };
/** D2: simulated solar day for 5 kWp (interval averages, 2 h each) = 1.5 + 5 + 7 + 5 + 1.5 = 20 kWh. */
export const SOLAR_DAY = [0.75, 2.5, 3.5, 2.5, 0.75].map((kw) => ({ kw, hours: 2 }));
const PV_KWP = 5;

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** Daytime, grid connected; export disabled (never assumed). */
const day = (irr, houseKw, soc = 0.6) => ({
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: PV_KWP, inverterRatedKw: 5,
  householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc },
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

// ---------------------------------------------------------------- dialogue helpers (mock spacing; audio timing replaces it)
const est = (speak) => Math.ceil((speak.replace(/\[[^\]]+\]/g, "").replace(/\s/g, "").length / 13) * 30);
const lines = (...defs) => {
  let t = 12;
  return defs.map(([id, castId, text, speak]) => {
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
const tag = (id, text, anchor, extra = {}, style = "tag-large") => ({ id, kind: "label", style, text, from: 0, durationInFrames: LONG, anchor, ...extra });

// ---------------------------------------------------------------- shared sets
const LIVING = (values, extra = []) => ({ id: "living-room", states: [{ frame: 0, values, transitionFrames: 0 }, ...extra] });
const CUT = (extra = {}) => ({ id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"] }, ...extra });
const CUT_WIDE = { preset: "interior-cutaway", subject: [2.6, -2.6, 0.5], params: { distance: 37.49, height: 22.1, azimuth: 0.3892, fov: 31, push: 0 } };
const CUT_FLOW = { labels: true, pathScale: 1.8, labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6], "pv-inverter": [3.0, 7.6, 1.0], household: [0.6, 7.4, 1.0] } };
const TON_SOFA = { castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }] };
const SUNNY_LIVING = { castId: "sunny", keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }] };
const sit = { clip: "sit", from: 0, durationInFrames: LONG, blendFrames: 1, params: { seatHeight: 0.56 } };

// OPENING A–D (house-first, owner-approved 2026-12-08) ------------------------------------------- replaces S01
// house aerial → rooftop (rated 5 kWp vs simulated output) → cutaway reveal → Sunny + Ton in front of the house.
// Defined in build-ep006-house-first.mjs (also the internal review episode); ton-01 / sunny-01 are retired.
const HOUSE = [2, 3.4, 0.4];
const ARRAY_TOP = [-0.9, 7.1, -1.0];
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
/** Wide cutaway framing as a move (same look as CUT_WIDE) so moves can end on it without a jump. */
const W = [2.6, -2.6, 0.5]; // same framing as the approved CUT_WIDE
const WF = { distance: 37.49, height: 22.1, azimuth: 0.3892, fov: 31 };
/** In front of the meter pillar, between the two characters (S05). */
const METER_SPOT = [9.7, 1.2, 7.4];
const fixedWide = (from, extra = {}) => ({ from, preset: "cutaway-reveal", subject: W, params: { start: WF, end: WF }, ...extra });

// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 final, 2026-12-14)
// Landscape is recomposed, never cropped: panels move to a left column, cameras put the house / action on the right.
// Landscape framings get no portrait distance boost, so character shots sit further back.
const L169 = (anchor, extra = {}) => ({ layouts: { "16:9": { anchor, ...extra } } });
const wide = (shots) => ({ "16:9": { camera: { shots } } });
/** WF framing with its target moved ~5 m to camera-left → the cutaway house fills the right two-thirds. */
const W169 = [-2.0, -2.6, 2.4];
const fixedWide169 = (from, extra = {}) => ({ from, preset: "cutaway-reveal", subject: W169, params: { start: WF, end: WF }, ...extra });

// S02 --------------------------------------------------------------------------------------------- kW
const d2 = lines(
  ["narr-01", null, "กิโลวัตต์ (kW) คือหน่วยกำลังไฟฟ้า บอกอัตราการใช้หรือผลิตพลังงานไฟฟ้า ณ ขณะนั้น", "[warmly] กิโลวัตต์ คือหน่วยกำลังไฟฟ้า… บอกอัตราการใช้ หรือผลิตพลังงานไฟฟ้า ณ ขณะนั้น"],
  ["sunny-02", "sunny", "1 kW เท่ากับ 1,000 W ครับ", "หนึ่งกิโลวัตต์ เท่ากับหนึ่งพันวัตต์ครับ"],
);
/** Appliances switch on one after another during narr-01 (same anchors for the 3D switches, the electrical load and the meter). */
const ON = APPLIANCES.map((a, i) => ({ ...a, offset: 20 + i * 36 }));
const cum = (i) => ON.slice(0, i + 1).reduce((s, a) => s + a.w, 0) / 1000;
const s02 = {
  id: "s02-kw",
  title: "S02 kW — power right now (W → kW)",
  durationInFrames: lenOf(d2, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: CUT({
    states: [
      { frame: 0, values: Object.fromEntries(APPLIANCES.map((a) => [a.id, 0])), transitionFrames: 0 },
      ...ON.map((a, i) => ({ frame: 0, onLine: "narr-01", offset: a.offset, values: Object.fromEntries(ON.slice(0, i + 1).map((b) => [b.id, 1]).concat(ON.slice(i + 1).map((b) => [b.id, 0]))), transitionFrames: 4 })),
    ],
  }),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "cutaway-reveal", subject: "roofArray", subject2: W, params: { start: { distance: 12, height: 5, azimuth: 0.39, fov: 34 }, end: WF }, labels: false },
      fixedWide(0, { onLine: "narr-01", offset: 12, labels: false }),
    ],
  },
  formats: wide([
    { from: 0, preset: "cutaway-reveal", subject: "roofArray", subject2: W169, params: { start: { distance: 12, height: 5, azimuth: 0.39, fov: 34 }, end: WF }, labels: false },
    fixedWide169(0, { onLine: "narr-01", offset: 12, labels: false }),
  ]),
  electrical: [key(day(0, 0)), ...ON.map((a, i) => key(day(0, cum(i)), { onLine: "narr-01", offset: a.offset, transitionFrames: 4 }))],
  energyFlow: { labels: false },
  dialogue: d2,
  overlays: [
    { id: "meter", kind: "power-meter", text: "กำลังไฟฟ้าขณะนี้", unit: "W", color: "householdLoad", maxKw: 5, from: 0, durationInFrames: LONG, anchor: [0.5, 0.05], ...L169([0.22, 0.04]), items: ON.map((a) => ({ label: a.label, kw: a.w / 1000, from: 0, onLine: "narr-01", offset: a.offset })) },
    { id: "cards", kind: "power-cards", unit: "W", totalUnit: "W", from: 0, durationInFrames: LONG, anchor: [0.5, 0.66], ...L169([0.22, 0.6]), items: ON.map((a) => ({ label: `${a.label} (ค่าตัวอย่าง)`, kw: a.w / 1000, from: 0, onLine: "narr-01", offset: a.offset })) },
    tag("kw", "1 kW = 1,000 W", [0.5, 0.25], { onLine: "sunny-02", ...L169([0.22, 0.3]) }),
  ],
  claimIds: ["c-kw-definition", "c-w-kw", "c-appliance-examples"],
};

// S03 --------------------------------------------------------------------------------------------- kWh (central idea)
const d3 = lines(
  ["narr-02", null, "ส่วนกิโลวัตต์ชั่วโมง (kWh) คือหน่วยพลังงานไฟฟ้า บอกว่าใช้หรือผลิตพลังงานไปเท่าไรในช่วงเวลาหนึ่ง", "ส่วนกิโลวัตต์ชั่วโมง คือหน่วยพลังงานไฟฟ้า… บอกว่าใช้หรือผลิตพลังงานไปเท่าไร ในช่วงเวลาหนึ่ง"],
  ["sunny-03", "sunny", "ใช้กำลังไฟคงที่ 1 kW นาน 1 ชั่วโมง ก็ใช้พลังงาน 1 kWh ครับ เปิด 3 ชั่วโมง ก็ 3 kWh", "ใช้กำลังไฟคงที่หนึ่งกิโลวัตต์ นานหนึ่งชั่วโมง ก็ใช้พลังงานหนึ่งกิโลวัตต์ชั่วโมงครับ… เปิดสามชั่วโมง ก็สามกิโลวัตต์ชั่วโมง"],
);
const S03_FRAMES = 210; // 3 simulated hours over 7 s
const s03 = {
  id: "s03-kwh",
  title: "S03 kWh — power stays at 1 kW, energy grows with time",
  durationInFrames: lenOf(d3, 120),
  transitionIn: { type: "fade", durationInFrames: 10 },
  // house-first: the living-room AC inside the cutaway house runs on the simulated clock (voice-over, no close-up behind the graph)
  environment: CUT({
    states: [
      { frame: 0, values: Object.fromEntries(APPLIANCES.map((a) => [a.id, 0])), transitionFrames: 0 },
      { frame: 0, onLine: "narr-02", offset: 40, values: { "ac-living": 1 }, transitionFrames: 6 },
    ],
  }),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "cutaway-reveal", subject: W, subject2: "livingRoom", params: { start: WF, end: { distance: 13, height: 5, azimuth: 0.39, fov: 34 }, lookLift: -0.6 }, labels: false },
    ],
  },
  // 16:9: the move ends with the living room on the right, the graph in the left column
  formats: wide([{ from: 0, preset: "cutaway-reveal", subject: W169, subject2: [-6.0, 1.0, 0.95], params: { start: WF, end: { distance: 13, height: 5, azimuth: 0.39, fov: 34 }, lookLift: -0.6 }, labels: false }]),
  electrical: [key(day(0.9, 0)), key(day(0.9, 1), { onLine: "narr-02", offset: 40, transitionFrames: 6 })],
  energyFlow: { labels: false },
  dialogue: d3,
  overlays: [
    wtag("ac", "ac-living", "แอร์ {v}", { value: "houseKw", onLine: "narr-02", offset: 46 }),
    { id: "graph", kind: "power-time-graph", text: "พลังงาน = กำลังไฟ × เวลา · แอร์ 1 kW (ค่าตัวอย่าง)", color: "householdLoad", maxKw: 1.5, clockStart: "13:00", from: 0, onLine: "sunny-03", offset: 0, durationInFrames: LONG, anchor: [0.5, 0.2], ...L169([0.28, 0.2]), profiles: [{ label: "แอร์", segments: [{ kw: 1, hours: 3 }] }], countdown: { hours: 3, frames: S03_FRAMES, from: 0, onLine: "sunny-03" } },
  ],
  claimIds: ["c-kwh-definition", "c-constant-load"],
};

// S04 --------------------------------------------------------------------------------------------- same energy
const d4 = lines(
  ["ton-02", "ton", "อ้าว! เครื่องใช้ไฟฟ้าที่กำลังไฟต่างกัน ก็ใช้พลังงานเท่ากันได้เหรอ?", "[surprised] อ้าว! เครื่องใช้ไฟฟ้าที่กำลังไฟต่างกัน… ก็ใช้พลังงานเท่ากันได้เหรอ?"],
  ["sunny-04", "sunny", "ได้ครับ เพราะพลังงานไม่ได้ขึ้นอยู่กับกำลังไฟอย่างเดียว แต่ขึ้นอยู่กับเวลาที่ใช้งานด้วย", "ได้ครับ! เพราะพลังงานไม่ได้ขึ้นอยู่กับกำลังไฟอย่างเดียว… แต่ขึ้นอยู่กับเวลาที่ใช้งานด้วย"],
);
const s04 = {
  id: "s04-same-energy",
  title: "S04 Different power, same energy (equal areas)",
  durationInFrames: lenOf(d4, 90),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: LIVING({ tv: 0, power: 1, lights: 1, ac: 1 }),
  lighting: { preset: "midday-sun" },
  camera: {
    shots: [
      { from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: -0.35, relative: true }, labels: false },
      { from: 0, onLine: "sunny-04", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
    ],
  },
  characters: [
    { ...TON_SOFA, clips: [sit], expression: [{ frame: 0, expression: "surprised" }, { frame: 0, onLine: "sunny-04", expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
    { ...SUNNY_LIVING, clips: [{ clip: "explain", from: 0, onLine: "sunny-04", offset: 4, durationInFrames: 110 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
  ],
  electrical: [key(day(0.9, 1))],
  energyFlow: { labels: false },
  dialogue: d4,
  overlays: [
    {
      id: "equal", kind: "equal-energy", text: "กำลังไฟต่างกัน · พลังงานเท่ากัน (เวลาจำลอง)", color: "householdLoad", maxKw: 1, from: 0, onLine: "sunny-04", offset: 0, durationInFrames: LONG, anchor: [0.5, 0.2],
      profiles: EQUAL.map((e) => ({ label: e.label, sublabel: `${e.kw} kW × ${e.hours} ชม.`, segments: [{ kw: e.kw, hours: e.hours }] })),
      countdown: { hours: 10, frames: 180, from: 0, onLine: "sunny-04" },
    },
  ],
  claimIds: ["c-equal-energy"],
};

// S05 --------------------------------------------------------------------------------------------- the bill
const d5 = lines(
  ["ton-03", "ton", "ถ้าอย่างนั้น หน่วยไฟในบิลค่าไฟ ก็คือ kWh ใช่ไหม?", "[curious] ถ้าอย่างนั้น… หน่วยไฟในบิลค่าไฟ ก็คือกิโลวัตต์ชั่วโมงใช่ไหม?"],
  ["sunny-05", "sunny", "ถูกต้องครับ! ไฟฟ้า 1 หน่วย เท่ากับ 1 kWh", "[cheerful] ถูกต้องครับ! ไฟฟ้าหนึ่งหน่วย เท่ากับหนึ่งกิโลวัตต์ชั่วโมง"],
  ["narr-03", null, "เช่น เครื่องใช้ไฟฟ้า 1 kW เปิดวันละ 8 ชั่วโมง 30 วัน ใช้ไฟ 240 หน่วย บิลจริงยังมีค่า Ft ค่าบริการ และภาษีมูลค่าเพิ่มด้วย", "เช่น เครื่องใช้ไฟฟ้าหนึ่งกิโลวัตต์ เปิดวันละแปดชั่วโมง สามสิบวัน… ใช้ไฟสองร้อยสี่สิบหน่วย บิลจริงยังมีค่าเอฟที ค่าบริการ และภาษีมูลค่าเพิ่มด้วย"],
);
const s05 = {
  id: "s05-bill",
  title: "S05 The bill — 1 หน่วย = 1 kWh (illustrative)",
  durationInFrames: lenOf(d5, 60),
  transitionIn: { type: "fade", durationInFrames: 10 },
  // house-first: in front of the house at the meter pillar; the bill example pulls back to the whole house
  environment: { id: "modern-thai-house" },
  lighting: { preset: "golden-hour" },
  camera: {
    shots: [
      { from: 0, preset: "front-exterior", subject: METER_SPOT, params: { start: { distance: 6.2, height: 0.5, azimuth: 0.05, fov: 40 }, end: { distance: 5.6, height: 0.4, azimuth: 0.0, fov: 40 }, lookLift: -0.9 }, labels: false },
      { from: 0, onLine: "narr-03", preset: "house-zoom-out", subject: METER_SPOT, subject2: HOUSE, params: { start: { distance: 5.6, height: 1.3, azimuth: 0.0, fov: 40 }, end: { distance: 36, height: 15, azimuth: 0.5, fov: 34 }, lookLift: -2.2 }, labels: false },
    ],
  },
  characters: [
    { castId: "ton", keyframes: [{ frame: 0, position: [8.85, 0, 7.7], rotationY: 0.45 }], clips: [{ clip: "scratch-head", from: 0, onLine: "ton-03", offset: 20, durationInFrames: 60 }], props: [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }], expression: [{ frame: 0, expression: "curious" }, { frame: 0, onLine: "sunny-05", expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
    { castId: "sunny", keyframes: [{ frame: 0, position: [10.55, 0, 7.9], rotationY: -0.45 }], clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-05", durationInFrames: 45 }, { clip: "point", from: 0, onLine: "sunny-05", offset: 50, durationInFrames: 60, params: { target: "meterPillar" } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
  ],
  formats: wide([
    { from: 0, preset: "front-exterior", subject: METER_SPOT, params: { start: { distance: 8.6, height: 0.7, azimuth: 0.05, fov: 40 }, end: { distance: 8.0, height: 0.6, azimuth: 0.0, fov: 40 }, lookLift: -0.9 }, labels: false },
    { from: 0, onLine: "narr-03", preset: "house-zoom-out", subject: METER_SPOT, subject2: HOUSE, params: { start: { distance: 8.0, height: 1.5, azimuth: 0.0, fov: 40 }, end: { distance: 36, height: 15, azimuth: 0.5, fov: 34 }, lookLift: -2.2 }, labels: false },
  ]),
  electrical: [key({ ...day(0, 1) })],
  energyFlow: { labels: false },
  dialogue: d5,
  overlays: [
    tag("unit", "ไฟฟ้า 1 หน่วย = 1 kWh", [0.5, 0.04], { onLine: "sunny-05", offset: 10 }),
    wtag("meter", "meterPillar", "มิเตอร์นับหน่วยไฟ (kWh)", { color: "householdLoad", onLine: "sunny-05", offset: 20, untilLine: "narr-03" }),
    {
      id: "bill", kind: "bill-card", text: "ตัวอย่างสมมติ · ไม่ใช่บิลค่าไฟจริง", bill: BILL, from: 0, onLine: "narr-03", durationInFrames: LONG, anchor: [0.5, 0.66], ...L169([0.24, 0.6]),
      steps: [{ from: 0, onLine: "narr-03", offset: 0 }, { from: 0, onLine: "narr-03", offset: 70 }, { from: 0, onLine: "narr-03", offset: 130 }],
    },
  ],
  claimIds: ["c-unit-kwh", "c-bill-example", "c-bill-structure"],
};

// S06 --------------------------------------------------------------------------------------------- kWp · kW · kWh
const d6 = lines(
  ["narr-04", null, "แผงโซลาร์บอกกำลังพิกัดเป็น kWp อินเวอร์เตอร์บอกกำลังจ่ายไฟเป็น kW แบตเตอรี่บอกความจุพลังงานเป็น kWh", "ในระบบโซลาร์… แผงบอกกำลังพิกัดเป็นกิโลวัตต์พีค อินเวอร์เตอร์บอกกำลังจ่ายไฟเป็นกิโลวัตต์ แบตเตอรี่บอกความจุพลังงานเป็นกิโลวัตต์ชั่วโมง"],
  ["sunny-06", "sunny", "แต่ละตัวเลขบอกคนละเรื่อง เทียบกันตรง ๆ ไม่ได้ครับ แผง 5 kWp ไม่ได้ผลิตไฟ 5 kW ตลอดวัน", "แต่ละตัวเลขบอกคนละเรื่อง… เทียบกันตรง ๆ ไม่ได้ครับ แผงห้ากิโลวัตต์พีค ไม่ได้ผลิตไฟห้ากิโลวัตต์ตลอดวัน"],
);
const s06 = {
  id: "s06-system-units",
  title: "S06 kWp (panels) · kW (inverter) · kWh (battery)",
  durationInFrames: lenOf(d6, 50),
  transitionIn: { type: "dip-to-navy", durationInFrames: 14 },
  environment: CUT(),
  lighting: { preset: "midday-sun" },
  // house-first: the camera travels roof → inverter → battery as each rating is named, then back to the whole house;
  // the ratings sit ON the equipment (world tags) instead of a text panel
  camera: {
    shots: [
      { from: 0, preset: "cutaway-reveal", subject: "roofArray", params: { start: { distance: 14, height: 6, azimuth: 0.39, fov: 34 }, end: { distance: 11, height: 4.5, azimuth: 0.3, fov: 34 } }, labels: false },
      { from: 0, onLine: "narr-04", offset: 100, preset: "cutaway-reveal", subject: "roofArray", subject2: "inverter", params: { start: { distance: 11, height: 4.5, azimuth: 0.3, fov: 34 }, end: { distance: 8, height: 2, azimuth: 0.39, fov: 34 } }, labels: false },
      { from: 0, onLine: "narr-04", offset: 170, preset: "cutaway-reveal", subject: "inverter", subject2: "battery", params: { start: { distance: 8, height: 2, azimuth: 0.39, fov: 34 }, end: { distance: 7, height: 1.6, azimuth: 0.39, fov: 34 } }, labels: false },
      { from: 0, onLine: "sunny-06", preset: "cutaway-reveal", subject: "battery", subject2: W, params: { start: { distance: 7, height: 1.6, azimuth: 0.39, fov: 34 }, end: WF }, labels: false },
    ],
  },
  electrical: [key(day(0.7, 1.5, 0.6))],
  energyFlow: { ...CUT_FLOW, labels: false },
  dialogue: d6,
  overlays: [
    wtag("pv", "roofArray", "แผงโซลาร์ 5 kWp · กำลังพิกัด", { color: "solarDC", onLine: "narr-04", offset: 30, untilLine: "sunny-06" }),
    wtag("inv", "inverter", "อินเวอร์เตอร์ 5 kW · กำลังจ่ายไฟ AC", { color: "inverterAC", onLine: "narr-04", offset: 100, untilLine: "sunny-06" }),
    wtag("bat", "battery", "แบตเตอรี่ 10 kWh · ความจุพลังงาน", { color: "batteryDC", onLine: "narr-04", offset: 170, untilLine: "sunny-06" }),
    tag("note", "5 kWp ≠ 5 kW ตลอดวัน", [0.5, 0.03], { onLine: "sunny-06", offset: 70, ...L169([0.8, 0.06]) }),
  ],
  claimIds: ["c-kwp", "c-inverter-kw", "c-battery-kwh", "c-kwp-not-constant"],
};

// S07 --------------------------------------------------------------------------------------------- solar day
const d7 = lines(
  ["narr-05", null, "กำลังไฟจากแผงโซลาร์เปลี่ยนไปตลอดวัน รวมพลังงานของแต่ละช่วงเวลา ก็ได้พลังงานทั้งวัน", "กำลังไฟจากแผงโซลาร์ เปลี่ยนไปตลอดทั้งวัน… รวมพลังงานของแต่ละช่วงเวลา ก็ได้พลังงานทั้งวัน"],
  ["sunny-07", "sunny", "ในตัวอย่างจำลองนี้ ระบบผลิตพลังงานได้รวมประมาณ 20 kWh ครับ", "[cheerful] ในตัวอย่างจำลองนี้ ระบบผลิตพลังงานได้รวมประมาณยี่สิบกิโลวัตต์ชั่วโมงครับ"],
);
const S07_FRAMES = 300; // 10 simulated hours (07:00–17:00) over 10 s
const seg = S07_FRAMES / SOLAR_DAY.length;
const s07 = {
  id: "s07-solar-day",
  title: "S07 From solar power to daily energy (simulated day)",
  durationInFrames: lenOf(d7, 90),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: { id: "modern-thai-house" },
  lighting: {
    preset: "golden-hour",
    transitions: [
      { frame: 0, onLine: "narr-05", offset: Math.round(seg), preset: "midday-sun", transitionFrames: Math.round(seg * 1.5) },
      { frame: 0, onLine: "narr-05", offset: Math.round(seg * 3.5), preset: "golden-hour", transitionFrames: Math.round(seg * 1.5) },
    ],
  },
  // house-first: slow rooftop orbit through the simulated day; the live PV kW sits on the panels
  camera: { shots: [{ from: 0, preset: "roof-orbit", subject: "arrayCenter", params: { start: { distance: 16, height: 7.5, azimuth: 0.6, fov: 36 }, end: { distance: 14, height: 6.5, azimuth: 0.1, fov: 36 }, lookLift: -1.2 }, labels: false }] },
  formats: wide([{ from: 0, preset: "roof-orbit", subject: [-3.1, 6.6, -0.2], params: { start: { distance: 16, height: 7.5, azimuth: 0.6, fov: 36 }, end: { distance: 14, height: 6.5, azimuth: 0.1, fov: 36 }, lookLift: -1.2 }, labels: false }]),
  // PV output follows the same interval averages as the graph (irradiance = interval kW ÷ kWp), on the same anchors.
  electrical: [key(day(SOLAR_DAY[0].kw / PV_KWP, 1, 0.5)), ...SOLAR_DAY.map((s, i) => key(day(s.kw / PV_KWP, 1, 0.5), { onLine: "narr-05", offset: Math.round(i * seg), transitionFrames: 8 }))],
  energyFlow: { labels: false },
  dialogue: d7,
  overlays: [
    { id: "solar", kind: "power-time-graph", style: "bars", text: "การผลิตไฟจากแผง 5 kWp (ตัวอย่างจำลอง)", color: "solarDC", maxKw: 5, clockStart: "07:00", from: 0, onLine: "narr-05", durationInFrames: LONG, anchor: [0.5, 0.66], ...L169([0.25, 0.5]), profiles: [{ label: "PV", segments: SOLAR_DAY }], countdown: { hours: 10, frames: S07_FRAMES, from: 0, onLine: "narr-05" } },
    wtag("pvnow", ARRAY_TOP, "แผงผลิตขณะนี้ {v}", { value: "pvKw", style: "large", onLine: "narr-05", offset: 10 }),
    tag("sim", "ผลจำลอง · ไม่ใช่ค่ารับประกันการผลิตไฟ", [0.5, 0.04], { onLine: "sunny-07" }, "tag"),
  ],
  claimIds: ["c-solar-varies", "c-solar-day"],
};

// S08 --------------------------------------------------------------------------------------------- summary + teaser
const d8 = lines(
  ["ton-04", "ton", "เข้าใจแล้ว! kW บอกกำลังไฟ ส่วน kWh บอกพลังงานที่ใช้หรือผลิตได้", "[excited] เข้าใจแล้ว! กิโลวัตต์บอกกำลังไฟ… ส่วนกิโลวัตต์ชั่วโมง บอกพลังงานที่ใช้หรือผลิตได้"],
  ["sunny-08", "sunny", "ถูกต้องครับ! แล้วถ้าโซลาร์ผลิตไฟได้มากกว่าที่บ้านใช้ ไฟส่วนเกินจะไปไหน? ติดตามตอนหน้าครับ", "[cheerful] ถูกต้องครับ! แล้วถ้าโซลาร์ผลิตไฟได้มากกว่าที่บ้านใช้… ไฟส่วนเกินจะไปไหน? ติดตามตอนหน้าครับ"],
);
const s08 = {
  id: "s08-summary",
  title: "S08 Summary and EP007 teaser",
  durationInFrames: lenOf(d8, 90),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: { id: "modern-thai-house" },
  lighting: { preset: "golden-hour" },
  // house-first: two-shot with the house behind, then a zoom-out to the whole house on the teaser
  camera: {
    shots: [
      { from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
      { from: 0, onLine: "sunny-08", offset: 40, preset: "house-zoom-out", subject: [3.25, 1.1, 7.7], subject2: HOUSE, params: { start: { distance: 5, height: 0.6, azimuth: 0.15, fov: 36 }, end: { distance: 36, height: 15, azimuth: 0.55, fov: 34 } }, labels: false },
    ],
  },
  characters: [
    { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }], clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-08", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-08", offset: 60, durationInFrames: 70 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
    { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }], clips: [{ clip: "nod", from: 0, onLine: "ton-04", offset: 20, durationInFrames: 30 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key(day(0.3, 1, 0.9))],
  formats: wide([
    { from: 0, preset: "orbit-around-equipment", subject: [2.4, 1.2, 7.7], params: { distance: 4.3, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 }, labels: false },
    { from: 0, onLine: "sunny-08", offset: 40, preset: "house-zoom-out", subject: [2.4, 1.2, 7.7], subject2: HOUSE, params: { start: { distance: 4.6, height: 0.3, azimuth: 0.35, fov: 44 }, end: { distance: 36, height: 15, azimuth: 0.55, fov: 34 } }, labels: false },
  ]),
  energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
  dialogue: d8,
  overlays: [
    {
      id: "summary", kind: "summary-cards", from: 0, onLine: "ton-04", durationInFrames: LONG, untilLine: "sunny-08", anchor: [0.5, 0.04], ...L169([0.23, 0.2]),
      cards: [
        { title: "kW", text: "กำลังไฟฟ้า (ขณะนั้น)", color: "inverterAC" },
        { title: "kWh", text: "พลังงานไฟฟ้า (กำลังไฟ × เวลา)", color: "batteryDC" },
        { title: "kWp", text: "กำลังพิกัดของแผงโซลาร์", color: "solarDC" },
        { title: "1 หน่วยไฟ", text: "= 1 kWh", color: "householdLoad" },
      ],
    },
    tag("next", "ตอนหน้า: ไฟส่วนเกินจะไปไหน?", [0.5, 0.1], { onLine: "sunny-08", offset: 40 }),
  ],
  claimIds: ["c-summary"],
};

const scenes = [...OPENING_SCENES, s02, s03, s04, s05, s06, s07, s08];

const episode = {
  schemaVersion: 1,
  id: "ep006-power-vs-energy",
  title: "kW กับ kWh ต่างกันอย่างไร?",
  topic:
    "Power vs energy: kW is power at an instant, kWh is energy over time (E = P × t; changing power: Σ P × Δt). W → kW conversions (10 / 50 / 1,000 / 3,500 W illustrative); 1 kW for 1 h = 1 kWh, 3 h = 3 kWh; equal energy from 1 kW × 1 h, 0.5 kW × 2 h, 0.1 kW × 10 h; the bill counts หน่วย = kWh (1 kW × 8 h × 30 d = 240 kWh; × an ASSUMED 4.50 baht = 1,080 baht energy-only, real bills are tiered and add Ft, service charge and VAT); kWp (rated at STC) vs inverter kW vs battery kWh; a simulated 5 kWp solar day of 20 kWh. Illustrative values only.",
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
    { id: "r-bipm-si", title: "SI Brochure: watt = joule per second; kWh = 3.6 MJ", source: "BIPM (international standard)", url: "https://www.bipm.org/en/si-brochure-9" },
    { id: "r-se-th-energy", title: "Units (kWh) = W × hours ÷ 1,000 — Thai explainer", source: "Schneider Electric Thailand FAQ", url: "https://www.se.com/th/en/faqs/FA381531" },
    { id: "r-pea-tariff", title: "Electricity tariffs: residential energy billed per kWh (unit), tiered", source: "PEA tariff document (utility)", url: "https://www.pea.co.th/sites/default/files/documents/tariff/EN_Electricity_Tariffs_May_2023.pdf" },
    { id: "r-mea-2026", title: "MEA residential tariff revision 2026: tiered energy charge before Ft, service charge and VAT", source: "Nation Thailand (news)", url: "https://www.nationthailand.com/news/policy/40071023" },
    { id: "r-ft", title: "Ft set by the ERC (กกพ.) every 4 months; bill = energy + Ft + service charge + 7 % VAT", source: "Midea Thailand explainer", url: "https://www.midea.com/th/news/what-is-ft-in-electric-bill" },
    { id: "r-kwp-stc", title: "kWp = rated power at STC (1,000 W/m², 25 °C, AM1.5)", source: "pv.de FAQ", url: "https://content.pv.de/en/photovoltaics/faq/definitions/what-does-the-unit-kilowatt-peak-kwp-mean/" },
    { id: "r-enel-rated", title: "Rated vs actual photovoltaic power", source: "Enel (utility)", url: "https://www.enel.it/en-us/blog/guide/potenza-nominale-effettiva-fotovoltaico" },
    { id: "r-sunsynk-kwp", title: "Why panels don't reach kWp (temperature, shading, orientation)", source: "Sunsynk support (inverter manufacturer)", url: "https://sunsynk.freshdesk.com/support/solutions/articles/103000360602-why-solar-panels-aren-t-reaching-kilowatt-peak-kwp-" },
    { id: "r-th-yield", title: "Thai rooftop PV yield ≈ 1,314–1,534 kWh/kWp/yr; measured 3.81 kWh/kWp/day", source: "Thai peer-reviewed journal (ThaiJo)", url: "https://ph01.tci-thaijo.org/index.php/IJSIT/article/download/268562/176134/1077861" },
    { id: "r-iea-pvps-th", title: "PV power applications in Thailand", source: "IEA-PVPS national survey", url: "https://iea-pvps.org/wp-content/uploads/2020/01/National_Survey_Report_of_PV_Power_Applications_in_Thailand_-_2015.pdf" },
    { id: "r-huawei-s0", title: "Battery datasheet: capacity (kWh) and maximum output (kW) are separate ratings", source: "Huawei datasheet (manufacturer, search level)", url: "https://solar.huawei.com/en/products/LUNA2000-5-10-15-S0/specs/" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-units-differ", text: "kW ≠ kWh · แผง 5 kWp · แบตเตอรี่ 10 kWh · บิลค่าไฟ หน่วย = kWh", meaning: "Power and energy are different quantities; illustrative system values.", referenceIds: ["r-bipm-si", "r-se-th-energy"], status: "needs-human-review" },
    { id: "c-kw-definition", text: "กิโลวัตต์ (kW) คือหน่วยกำลังไฟฟ้า บอกอัตราการใช้หรือผลิตพลังงาน ณ ขณะนั้น", meaning: "Power is the rate of energy transfer (W = J/s).", referenceIds: ["r-bipm-si"], status: "needs-human-review" },
    { id: "c-w-kw", text: "1 kW = 1,000 W", meaning: "SI prefix kilo = 1,000.", referenceIds: ["r-bipm-si"], status: "needs-human-review" },
    { id: "c-appliance-examples", text: "หลอด LED 10 W · พัดลม 50 W · แอร์ 1,000 W · เครื่องทำน้ำอุ่น 3,500 W (ค่าตัวอย่าง)", meaning: "Illustrative operating power values (owner D5), not appliance specifications; real models vary.", referenceIds: ["r-se-th-energy", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-kwh-definition", text: "กิโลวัตต์ชั่วโมง (kWh) คือหน่วยพลังงานไฟฟ้าที่ใช้หรือผลิตในช่วงเวลาหนึ่ง", meaning: "Energy = power × time; 1 kWh = 3.6 MJ.", referenceIds: ["r-bipm-si", "r-se-th-energy"], status: "needs-human-review" },
    { id: "c-constant-load", text: "1 kW × 1 ชม. = 1 kWh · 1 kW × 3 ชม. = 3 kWh", meaning: "Constant load; the 1 kW AC is a simplification (inverter ACs vary their power).", referenceIds: ["r-se-th-energy"], status: "needs-human-review" },
    { id: "c-equal-energy", text: "1 kW × 1 ชม. = 0.5 kW × 2 ชม. = 0.1 kW × 10 ชม. = 1 kWh", meaning: "Different power and duration can give the same energy (equal areas under P(t)).", referenceIds: ["r-bipm-si"], status: "needs-human-review" },
    { id: "c-unit-kwh", text: "ไฟฟ้า 1 หน่วย = 1 kWh", meaning: "Thai electricity bills count energy in units of kWh.", referenceIds: ["r-pea-tariff", "r-se-th-energy"], status: "needs-human-review" },
    { id: "c-bill-example", text: "1 kW × 8 ชม./วัน × 30 วัน = 240 kWh · × 4.50 บาท/หน่วย (สมมติ) = 1,080 บาท", meaning: "Energy-only example at an ASSUMED flat rate; not an official tariff (owner D4).", referenceIds: ["r-se-th-energy", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-bill-structure", text: "บิลจริงคิดอัตราขั้นบันได และมีค่า Ft ค่าบริการรายเดือน และภาษีมูลค่าเพิ่ม", meaning: "Residential bills: tiered energy charge + Ft + monthly service charge + 7 % VAT.", referenceIds: ["r-pea-tariff", "r-mea-2026", "r-ft"], status: "needs-human-review" },
    { id: "c-kwp", text: "แผงโซลาร์ระบุกำลังพิกัดเป็น kWp (ที่สภาวะทดสอบมาตรฐาน)", meaning: "kWp = rated DC power at STC (owner D3: 'กำลังพิกัด', not 'สูงสุด').", referenceIds: ["r-kwp-stc", "r-enel-rated"], status: "needs-human-review" },
    { id: "c-inverter-kw", text: "อินเวอร์เตอร์ระบุกำลังจ่ายไฟ AC เป็น kW", meaning: "Inverter rating = maximum continuous AC output power.", referenceIds: ["r-huawei-s0", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-battery-kwh", text: "แบตเตอรี่ระบุความจุพลังงานเป็น kWh", meaning: "Battery capacity is energy (nominal/usable per datasheet); output power is a separate kW rating.", referenceIds: ["r-huawei-s0"], status: "needs-human-review" },
    { id: "c-kwp-not-constant", text: "แผง 5 kWp ไม่ได้ผลิตไฟ 5 kW ตลอดวัน", meaning: "Actual output varies with sunlight, temperature, shading, orientation, equipment and losses.", referenceIds: ["r-enel-rated", "r-sunsynk-kwp"], status: "needs-human-review" },
    { id: "c-solar-varies", text: "กำลังไฟจากแผงโซลาร์เปลี่ยนไปตลอดวัน · พลังงานทั้งวัน = ผลรวมของแต่ละช่วง", meaning: "Daily energy = Σ interval-average power × interval duration.", referenceIds: ["r-enel-rated", "r-bipm-si"], status: "needs-human-review" },
    { id: "c-solar-day", text: "ตัวอย่างจำลอง 5 kWp: 0.75 / 2.5 / 3.5 / 2.5 / 0.75 kW × 2 ชม. = 20 kWh", meaning: "Simulated day = 4.0 kWh/kWp, within typical Thai yields (≈ 3.6–4.4 kWh/kWp/day); not guaranteed production (owner D2).", referenceIds: ["r-th-yield", "r-iea-pvps-th"], status: "needs-human-review" },
    { id: "c-summary", text: "kW = กำลังไฟฟ้า · kWh = พลังงานไฟฟ้า · kWp = กำลังพิกัดของแผง · 1 หน่วย = 1 kWh", meaning: "Summary of the units.", referenceIds: ["r-bipm-si", "r-kwp-stc", "r-pea-tariff"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-12-08", note: "Stage 2: built from the approved Stage 1 plan (D1–D11 as recommended). Claims await human verification." }, { status: "draft", by: "owner", at: "2026-12-08", note: "House-first re-cut approved (opening A–D narration, whole-episode camera plan, cover 2 cutaway). Claims still await human verification." }] },
};

const out = path.join(root, "src/episodes/ep006-power-vs-energy.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
