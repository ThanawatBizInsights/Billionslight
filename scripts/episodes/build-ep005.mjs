#!/usr/bin/env node
/**
 * EP005 — แบตเตอรี่ 10 kWh ใช้ไฟได้นานกี่ชั่วโมง? (ep005-battery-sizing)
 * Builds src/episodes/ep005-battery-sizing.episode.json from the owner-approved Stage 1 plan
 * (docs/episodes/ep005-stage1-plan.md, decisions D1–D10 as recommended, approved 2026-12-07).
 *
 *   node scripts/episodes/build-ep005.mjs
 *
 * Every runtime, kWh and kW figure on screen is COMPUTED (estimateRuntime / the rules engine) from the illustrative
 * battery below — the builder only sets conditions (loads, wiring, capacities) and anchors reveals to dialogue.
 * Same illustrative battery as EP003/EP004 (10 kWh nominal, reserve 20 %, 95 % / 95 %, 5 kW). Not a product,
 * not installation guidance. 9:16 first (owner priority); 16:9 recomposed after the 9:16 final (owner, 2026-12-08).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative system (owner D5)
export const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const ESSENTIAL = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2, wiring: "essential" };
const WHOLE = { ...ESSENTIAL, wiring: "whole-house", overloadRecoveryFrames: 45 };
/** Night outage, no PV, no grid: the battery is the only source (each EP005 scenario starts at 100 %). */
const night = (houseKw, backupKw, soc = 1, backup = ESSENTIAL) => ({
  inverterType: "hybrid", gridStatus: "outage", solarIrradiance: 0, pvRatedKw: 5, inverterRatedKw: 5,
  householdLoadKw: houseKw, backupLoadKw: backupKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc }, backup,
});
const day = (houseKw) => ({ ...night(houseKw, Math.min(1, houseKw)), gridStatus: "connected", solarIrradiance: 0.6 });
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

// ---------------------------------------------------------------- dialogue (Stage 1 revised narrative, 16 lines)
/** Rough mock length (frames) for spacing only — real audio timing replaces it (lines pushed, scenes grown). */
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

// ---------------------------------------------------------------- shared layout (9:16 safe area)
const GARAGE = { id: "garage-service-area", options: { system: "hybrid", battery: true } };
const ESSENTIAL_LOADS = ["fridge", "light-living", "fan", "router"];
const CUTAWAY = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads: ESSENTIAL_LOADS, extraAppliances: ["router", "water-heater"], essentialBoard: true } };
/** Lower, closer cutaway angle than EP004 (Stage 1 frame 4). */
/** CUT_LOW as a shot (same 9:16 framing: orbitShot backs off ×1.153 in portrait), so a later shot can hide flow labels. */
const CUT_LOW_SHOT = { preset: "interior-cutaway", subject: [2.6, -2.6, 0.5], params: { distance: 37.49, height: 22.1, azimuth: 0.3892, fov: 31, push: 0 } };
const CUT_FLOW = { labels: true, pathScale: 1.8, labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], "inverter-backup": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6], household: [0.6, 7.4, 1.0] } };
const BATTERY_ORBIT = (azimuth, distance = 5.0, height = 0.4) => ({ preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance, height, azimuth, fov: 53, orbit: 0 }, labels: false });
const LONG = 2400;
const tag = (id, text, anchor, extra = {}, style = "tag-large") => ({ id, kind: "label", style, text, from: 0, durationInFrames: LONG, anchor, ...extra });

// ---------------------------------------------------------------- 16:9 recomposition (after the 9:16 approval)
// Landscape is recomposed, never cropped: panels move to a side column (anchor = panel centre), clear of the
// subtitles (bottom centre); cameras put the action on the other side. Cutaway + living-room framings reuse the
// approved EP004 16:9 cameras (same sets).
const L169 = (anchor, extra = {}) => ({ layouts: { "16:9": { anchor, ...extra } } });
const wide = (shots) => ({ "16:9": { camera: { shots } } });
const GARAGE_RIGHT = (azimuth = 0.15, distance = 5.0, height = -0.2, fov = 54) => ({ preset: "orbit-around-equipment", subject: [-1.1, 1.0, -2.0], params: { distance, height, azimuth, fov, orbit: 0 }, labels: false });
const CUT_16x9 = { camera: { keyframes: [{ frame: 0, position: [18.6, 19.0, 31.5], target: [5.6, 3.6, 0.2], fov: 27 }] }, labelAnchors: { battery: [7.0, 0.3, -1.0] } };
const LIVING_WIDE_16x9 = { preset: "orbit-around-equipment", subject: [1.3, 1.15, -1.0], params: { distance: 6.0, height: 0.6, azimuth: -0.62, fov: 50, orbit: 0 }, labels: false };

// S01 --------------------------------------------------------------------------------------------- hook
const d1 = lines(
  ["ton-01", "ton", "ซันนี่ ถ้าบ้านเรามีแบตเตอรี่ขนาด 10 kWh จะใช้ไฟได้นานแค่ไหนเหรอ?", "[curious] ซันนี่… ถ้าบ้านเรามีแบตเตอรี่ขนาดสิบกิโลวัตต์ชั่วโมง จะใช้ไฟได้นานแค่ไหนเหรอ?"],
  ["sunny-01", "sunny", "ขึ้นอยู่กับว่าเราใช้ไฟมากแค่ไหนครับ! แบตเตอรี่เท่ากัน แต่ใช้ไฟต่างกัน ก็ใช้ได้นานไม่เท่ากัน", "[cheerful] ขึ้นอยู่กับว่าเราใช้ไฟมากแค่ไหนครับ! แบตเตอรี่เท่ากัน แต่ใช้ไฟต่างกัน… ก็ใช้ได้นานไม่เท่ากัน"],
);
const s01 = {
  id: "s01-hook",
  title: "S01 Hook — how long can a 10 kWh battery last?",
  durationInFrames: lenOf(d1),
  environment: GARAGE,
  lighting: { preset: "night" },
  camera: {
    shots: [
      // low angle beside the battery stack, slow push (owner D7)
      { from: 0, preset: "orbit-around-equipment", subject: [-0.4, 0.9, -2.5], params: { distance: 5.2, height: -0.25, azimuth: 0.32, fov: 54, orbit: 0.06 }, labels: false },
      { from: 0, onLine: "sunny-01", preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.3, relative: true }, labels: false }],
  },
  characters: [
    {
      castId: "ton",
      keyframes: [{ frame: 0, position: [0.35, 0, -1.55], rotationY: -0.9 }],
      clips: [{ clip: "scratch-head", from: 0, onLine: "ton-01", offset: 20, durationInFrames: 70 }],
      expression: [{ frame: 0, expression: "curious" }],
      lookAt: [{ frame: 0, target: "battery" }, { frame: 0, onLine: "sunny-01", target: { castId: "sunny" } }],
    },
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [1.05, 0, -1.0], rotationY: -0.25 }],
      clips: [{ clip: "explain", from: 0, onLine: "sunny-01", offset: 6, durationInFrames: 100 }],
      expression: [{ frame: 0, expression: "happy" }],
      lookAt: [{ frame: 0, onLine: "sunny-01", target: { castId: "ton" } }],
    },
  ],
  formats: wide([{ from: 0, ...GARAGE_RIGHT() }, { from: 0, onLine: "sunny-01", preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.3, relative: true }, labels: false }]),
  electrical: [key(night(1, 1))],
  energyFlow: { labels: false },
  dialogue: d1,
  overlays: [
    tag("hook", "แบตเตอรี่ 10 kWh\nใช้ไฟได้กี่ชั่วโมง?", [0.5, 0.08], { untilLine: "sunny-01", ...L169([0.22, 0.22]) }),
    { id: "gauge", kind: "battery-gauge", style: "compact", text: "ระดับพลังงานแบตเตอรี่", from: 0, durationInFrames: LONG, untilLine: "sunny-01", anchor: [0.5, 0.78], ...L169([0.17, 0.58]) },
  ],
  claimIds: ["c-depends-on-load"],
};

// S02 --------------------------------------------------------------------------------------------- kWh vs kW
const d2 = lines(
  ["narr-01", null, "ความจุแบตเตอรี่มีหน่วยเป็นกิโลวัตต์ชั่วโมง (kWh) บอกว่าแบตเตอรี่เก็บพลังงานไว้ได้มากแค่ไหน", "[warmly] ความจุแบตเตอรี่ มีหน่วยเป็นกิโลวัตต์ชั่วโมง… บอกว่าแบตเตอรี่เก็บพลังงานไว้ได้มากแค่ไหน"],
  ["sunny-02", "sunny", "ส่วน kW คือกำลังไฟฟ้าที่เครื่องใช้ไฟฟ้ากำลังใช้อยู่ในขณะนั้นครับ", "ส่วนกิโลวัตต์ คือกำลังไฟฟ้า ที่เครื่องใช้ไฟฟ้ากำลังใช้อยู่ในขณะนั้นครับ"],
);
const s02 = {
  id: "s02-kwh-vs-kw",
  title: "S02 kWh (energy) vs kW (power)",
  durationInFrames: lenOf(d2),
  transitionIn: { type: "fade", durationInFrames: 10 },
  environment: GARAGE,
  lighting: { preset: "evening" },
  camera: { shots: [{ from: 0, ...BATTERY_ORBIT(0.05, 4.9, 0.3), params: { ...BATTERY_ORBIT(0.05, 4.9, 0.3).params, orbit: 0.12 } }] },
  characters: [
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [0.1, 0, -1.6], rotationY: -0.4 }],
      clips: [{ clip: "point", from: 0, onLine: "narr-01", offset: 20, durationInFrames: 80, params: { target: "battery" } }, { clip: "explain", from: 0, onLine: "sunny-02", offset: 4, durationInFrames: 90 }],
      expression: [{ frame: 0, expression: "happy" }],
    },
  ],
  formats: wide([{ from: 0, ...GARAGE_RIGHT(0.05, 3.9, 0.1, 48), params: { ...GARAGE_RIGHT(0.05, 3.9, 0.1, 48).params, orbit: 0.08 } }]),
  electrical: [key(night(1, 1))],
  energyFlow: { labels: false },
  dialogue: d2,
  overlays: [
    {
      id: "units",
      kind: "calc-steps",
      from: 0,
      onLine: "narr-01",
      durationInFrames: LONG,
      anchor: [0.5, 0.07],
      ...L169([0.25, 0.32]),
      steps: [
        { label: "kWh · กิโลวัตต์ชั่วโมง", text: "พลังงานที่แบตเตอรี่เก็บไว้ได้", from: 0 },
        { label: "kW · กิโลวัตต์", text: "กำลังไฟฟ้าที่ใช้อยู่ ณ ขณะนั้น", onLine: "sunny-02", offset: 6 },
      ],
    },
  ],
  claimIds: ["c-kwh-kw"],
};

// S03 --------------------------------------------------------------------------------------------- usable energy
const d3 = lines(
  ["narr-02", null, "ถ้าแบตเตอรี่ 10 kWh ถูกตั้งค่าให้เก็บพลังงานสำรองไว้ 20% เราจะนำพลังงานมาใช้ได้ 8 kWh", "ถ้าแบตเตอรี่สิบกิโลวัตต์ชั่วโมง ถูกตั้งค่าให้เก็บพลังงานสำรองไว้ยี่สิบเปอร์เซ็นต์… เราจะนำพลังงานมาใช้ได้แปดกิโลวัตต์ชั่วโมง"],
  ["sunny-03", "sunny", "เมื่อหักการสูญเสียระหว่างจ่ายไฟ ในตัวอย่างนี้จะเหลือพลังงานสำหรับเครื่องใช้ไฟฟ้าประมาณ 7.6 kWh ครับ", "เมื่อหักการสูญเสียระหว่างจ่ายไฟ… ในตัวอย่างนี้ จะเหลือพลังงานให้เครื่องใช้ไฟฟ้า ประมาณเจ็ดจุดหกกิโลวัตต์ชั่วโมงครับ"],
);
const s03 = {
  id: "s03-usable-energy",
  title: "S03 From 10 kWh nominal to 7.6 kWh at the sockets",
  durationInFrames: lenOf(d3, 75),
  environment: GARAGE,
  lighting: { preset: "night" },
  camera: { shots: [{ from: 0, ...BATTERY_ORBIT(-0.25, 5.2, 0.45) }] },
  characters: [
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [0.45, 0, -1.25], rotationY: -0.6 }],
      clips: [{ clip: "explain", from: 0, onLine: "sunny-03", offset: 4, durationInFrames: 100 }],
      expression: [{ frame: 0, expression: "happy" }],
    },
  ],
  formats: wide([{ from: 0, ...GARAGE_RIGHT(-0.2, 4.1, 0.2, 50) }]),
  electrical: [key(night(1, 1))],
  energyFlow: { labels: false },
  dialogue: d3,
  overlays: [
    {
      id: "breakdown",
      kind: "energy-breakdown",
      from: 0,
      onLine: "narr-02",
      durationInFrames: LONG,
      anchor: [0.5, 0.1],
      ...L169([0.25, 0.36]),
      steps: [{ from: 0 }, { onLine: "narr-02", offset: 75 }, { onLine: "sunny-03", offset: 0 }, { onLine: "sunny-03", offset: 90 }],
    },
    { id: "gauge", kind: "battery-gauge", style: "compact", text: "ตั้งค่าสำรองขั้นต่ำ 20%", from: 0, onLine: "narr-02", offset: 60, durationInFrames: LONG, anchor: [0.5, 0.8], ...L169([0.86, 0.14]) },
  ],
  claimIds: ["c-nominal-usable", "c-reserve", "c-efficiency"],
};

// S04 --------------------------------------------------------------------------------------------- three scenarios
const d4 = lines(
  ["narr-03", null, "เมื่อใช้ไฟเฉลี่ย 500 วัตต์ แบตเตอรี่อาจจ่ายไฟได้นานประมาณ 15 ชั่วโมง แต่ถ้าใช้ไฟเพิ่มเป็น 2,000 วัตต์ ระยะเวลาจะลดลงเหลือไม่ถึง 4 ชั่วโมง", "เมื่อใช้ไฟเฉลี่ยห้าร้อยวัตต์ แบตเตอรี่อาจจ่ายไฟได้นานประมาณสิบห้าชั่วโมง… แต่ถ้าใช้ไฟเพิ่มเป็นสองพันวัตต์ ระยะเวลาจะลดลง เหลือไม่ถึงสี่ชั่วโมง"],
  ["sunny-04", "sunny", "ยิ่งใช้ไฟมาก พลังงานในแบตเตอรี่ก็ยิ่งหมดเร็วครับ", "[warmly] ยิ่งใช้ไฟมาก… พลังงานในแบตเตอรี่ก็ยิ่งหมดเร็วครับ"],
);
/** narr-03 splits at "แต่ถ้าใช้ไฟเพิ่ม…" — about 55 % into the line (re-checked against the real take). */
const C_AT = { onLine: "narr-03", offset: 150 };
const s04 = {
  id: "s04-scenarios",
  title: "S04 Same battery, three independent loads",
  durationInFrames: lenOf(d4, 150),
  transitionIn: { type: "dip-to-navy", durationInFrames: 16 },
  environment: CUTAWAY,
  lighting: { preset: "night" },
  // flow labels hide while the scenario panel is on screen (it covers the upper floor labels)
  camera: { shots: [{ from: 0, ...CUT_LOW_SHOT }, { from: 0, onLine: "sunny-04", ...CUT_LOW_SHOT, labels: false }] },
  formats: { "16:9": { ...CUT_16x9, camera: { keyframes: CUT_16x9.camera.keyframes } } },
  electrical: [
    key(night(0.5, 0.5)),
    key(night(2, 2, 1, WHOLE), { ...C_AT, transitionFrames: 8 }),
  ],
  energyFlow: CUT_FLOW,
  dialogue: d4,
  overlays: [
    tag("scnA", "สถานการณ์ A · ใช้ไฟเฉลี่ย 500 W", [0.5, 0.0], { onLine: "narr-03", untilLine: "sunny-04", ...L169([0.8, 0.05]) }, "tag"),
    {
      id: "cards",
      kind: "power-cards",
      unit: "W",
      from: 0,
      onLine: "narr-03",
      durationInFrames: LONG,
      untilLine: "sunny-04",
      anchor: [0.5, 0.66],
      ...L169([0.82, 0.42]),
      items: [
        { label: "ตู้เย็น (เฉลี่ย)", kw: 0.2, from: 0 },
        { label: "ไฟบางดวง", kw: 0.2, from: 6 },
        { label: "พัดลม + Wi-Fi", kw: 0.1, from: 12 },
        { label: "แอร์", kw: 1.2, ...C_AT },
        { label: "ทีวี + อื่น ๆ", kw: 0.3, ...C_AT },
      ],
    },
    {
      id: "scenarios",
      kind: "battery-scenarios",
      from: 0,
      onLine: "sunny-04",
      durationInFrames: LONG,
      anchor: [0.5, 0.62],
      ...L169([0.76, 0.44]),
      scenarios: [
        { label: "A · 0.5 kW", sublabel: "ตู้เย็น ไฟ พัดลม Wi-Fi", loadKw: 0.5 },
        { label: "B · 1 kW", sublabel: "เพิ่มทีวี หม้อหุงข้าว ฯลฯ", loadKw: 1 },
        { label: "C · 2 kW", sublabel: "เพิ่มแอร์", loadKw: 2 },
      ],
      countdown: { hours: 15.2, frames: 150, from: 10 },
    },
  ],
  claimIds: ["c-scenarios", "c-load-examples"],
};

// S05 --------------------------------------------------------------------------------------------- the formula
const d5 = lines(
  ["ton-02", "ton", "แล้วถ้าผมอยากรู้ว่าแบตเตอรี่จะใช้ได้นานแค่ไหน ต้องคำนวณยังไง?", "[curious] แล้วถ้าผมอยากรู้ว่าแบตเตอรี่จะใช้ได้นานแค่ไหน… ต้องคำนวณยังไง?"],
  ["sunny-05", "sunny", "เอาพลังงานที่แบตเตอรี่จ่ายให้เครื่องใช้ไฟฟ้าได้ มาหารด้วยกำลังไฟฟ้าที่ใช้เฉลี่ยครับ", "[cheerful] เอาพลังงานที่แบตเตอรี่จ่ายให้เครื่องใช้ไฟฟ้าได้… มาหารด้วยกำลังไฟฟ้าที่ใช้เฉลี่ยครับ"],
);
const s05 = {
  id: "s05-formula",
  title: "S05 The runtime formula",
  durationInFrames: lenOf(d5, 90),
  transitionIn: { type: "dip-to-navy", durationInFrames: 16 },
  environment: { id: "living-room", states: [{ frame: 0, values: { tv: 0, power: 1, lights: 1 }, transitionFrames: 0 }] },
  lighting: { preset: "evening" },
  camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 }, labels: false }] },
  formats: wide([{ from: 0, ...LIVING_WIDE_16x9 }]),
  characters: [
    {
      castId: "ton",
      keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }],
      clips: [{ clip: "sit", from: 0, durationInFrames: LONG, blendFrames: 1, params: { seatHeight: 0.56 } }, { clip: "scratch-head", from: 0, onLine: "ton-02", offset: 30, durationInFrames: 60 }],
      expression: [{ frame: 0, expression: "curious" }, { frame: 0, afterLine: "sunny-05", expression: "happy" }],
      lookAt: [{ frame: 0, target: { castId: "sunny" } }],
    },
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }],
      clips: [{ clip: "explain", from: 0, onLine: "sunny-05", offset: 4, durationInFrames: 110 }],
      expression: [{ frame: 0, expression: "happy" }],
      lookAt: [{ frame: 0, target: { castId: "ton" } }],
    },
  ],
  electrical: [key(night(1, 1))],
  energyFlow: { labels: false },
  dialogue: d5,
  overlays: [
    {
      id: "formula",
      kind: "calc-steps",
      from: 0,
      onLine: "sunny-05",
      durationInFrames: LONG,
      anchor: [0.5, 0.08],
      ...L169([0.5, 0.12]),
      steps: [
        { label: "ชั่วโมงโดยประมาณ =", text: "พลังงานที่จ่ายได้ (kWh) ÷ กำลังไฟเฉลี่ย (kW)", from: 0 },
        // owner D3: the worked example is visual only (not spoken)
        { label: "ตัวอย่าง", text: "7.6 kWh ÷ 1 kW ≈ 7 ชม. 36 นาที", emphasis: true, afterLine: "sunny-05", offset: 0 },
      ],
    },
  ],
  claimIds: ["c-formula"],
};

// S06 --------------------------------------------------------------------------------------------- kWh ≠ kW limit
const d6 = lines(
  ["ton-03", "ton", "ถ้าอย่างนั้น ซื้อแบตเตอรี่ความจุเยอะ ๆ ก็เปิดเครื่องใช้ไฟฟ้าพร้อมกันได้หมดเลยใช่ไหม?", "[excited] ถ้าอย่างนั้น… ซื้อแบตเตอรี่ความจุเยอะ ๆ ก็เปิดเครื่องใช้ไฟฟ้าพร้อมกันได้หมดเลยใช่ไหม?"],
  ["sunny-06", "sunny", "ไม่เสมอไปครับ! นอกจากความจุแล้ว ต้องดูด้วยว่าแบตเตอรี่และอินเวอร์เตอร์จ่ายกำลังไฟฟ้าได้สูงสุดเท่าไร", "ไม่เสมอไปครับ! นอกจากความจุแล้ว… ต้องดูด้วยว่าแบตเตอรี่และอินเวอร์เตอร์ จ่ายกำลังไฟฟ้าได้สูงสุดเท่าไร"],
);
const TRIP = { onLine: "ton-03", offset: 95 };
const s06 = {
  id: "s06-output-limit",
  title: "S06 Capacity (kWh) is not output (kW): 6 kW requested vs 5 kW",
  durationInFrames: lenOf(d6, 150),
  environment: {
    id: "living-room",
    states: [
      { frame: 0, values: { tv: 1, ac: 0, power: 1, lights: 1 }, transitionFrames: 0 },
      { frame: 0, onLine: "ton-03", offset: 50, values: { ac: 1 }, transitionFrames: 6 },
    ],
  },
  lighting: { preset: "evening" },
  camera: {
    shots: [
      { from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.45, relative: true }, labels: false },
      { from: 0, onLine: "sunny-06", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: 1 }, labels: false },
    ],
  },
  characters: [
    {
      castId: "ton",
      keyframes: [{ frame: 0, position: [2.15, 0, -0.7], rotationY: -1.1 }],
      clips: [
        { clip: "operate-switch", from: 0, onLine: "ton-03", offset: 45, durationInFrames: 40, params: { target: "airConditioner" } },
        { clip: "scratch-head", from: 0, onLine: "sunny-06", offset: 30, durationInFrames: 60 },
      ],
      expression: [{ frame: 0, expression: "happy" }, { frame: 0, ...TRIP, offset: TRIP.offset + 6, expression: "surprised" }, { frame: 0, afterLine: "sunny-06", expression: "curious" }],
      lookAt: [{ frame: 0, target: "airConditioner" }, { frame: 0, onLine: "sunny-06", target: { castId: "sunny" } }],
    },
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [0.95, 0, -0.7], rotationY: 1.1 }],
      clips: [{ clip: "shake-head", from: 0, onLine: "sunny-06", offset: 4, durationInFrames: 40 }, { clip: "explain", from: 0, onLine: "sunny-06", offset: 50, durationInFrames: 90 }],
      expression: [{ frame: 0, expression: "happy" }],
      lookAt: [{ frame: 0, target: { castId: "ton" } }],
    },
  ],
  formats: wide([
    { from: 0, ...LIVING_WIDE_16x9 },
  ]),
  // whole-house EXAMPLE (as EP004 S05): 1 kW → + AC 1.5 = 2.5 kW → + water heater 3.5 = 6 kW > 5 kW → output stops
  electrical: [
    key(night(1, 1, 0.9, WHOLE)),
    key(night(2.5, 1, 0.9, WHOLE), { onLine: "ton-03", offset: 50, transitionFrames: 6 }),
    key(night(6, 1, 0.9, WHOLE), { ...TRIP, transitionFrames: 4 }),
  ],
  energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
  dialogue: d6,
  overlays: [
    tag("example", "ตัวอย่าง · จ่ายไฟได้สูงสุด 5 kW", [0.5, 0.0], L169([0.5, 0.03]), "tag"),
    {
      id: "cards",
      kind: "power-cards",
      unit: "W",
      from: 0,
      onLine: "ton-03",
      durationInFrames: LONG,
      anchor: [0.5, 0.11],
      ...L169([0.18, 0.3]),
      items: [
        { label: "เครื่องใช้ไฟฟ้าจำเป็น", kw: 1, from: 0 },
        { label: "แอร์", kw: 1.5, onLine: "ton-03", offset: 50 },
        { label: "เครื่องทำน้ำอุ่น", kw: 3.5, ...TRIP },
      ],
    },
    { id: "cap", kind: "backup-capacity", from: 0, onLine: "ton-03", durationInFrames: LONG, anchor: [0.5, 0.39], ...L169([0.82, 0.3]) },
    // owner D2: start-up power as an on-screen note (qualitative, no figures)
    { id: "startup", kind: "calc-steps", from: 0, afterLine: "sunny-06", offset: 0, durationInFrames: LONG, anchor: [0.5, 0.56], ...L169([0.82, 0.62]), steps: [{ label: "หมายเหตุ", text: "เครื่องใช้ไฟฟ้าที่มีมอเตอร์ อาจต้องการกำลังไฟช่วงเริ่มทำงานสูงกว่าปกติ", from: 0 }] },
  ],
  audio: [
    { id: "click1", kind: "sfx", asset: "sfx-switch-click", from: 0, onLine: "ton-03", offset: 50, volume: 0.4, duckUnderDialogue: false },
    { id: "trip", kind: "sfx", asset: "sfx-power-down", from: 0, ...TRIP, volume: 0.45, duckUnderDialogue: false },
  ],
  claimIds: ["c-capacity-not-power", "c-overload", "c-startup"],
};

// S07 --------------------------------------------------------------------------------------------- choosing a size
const d7 = lines(
  ["narr-04", null, "ก่อนเลือกแบตเตอรี่ ควรสำรวจว่าเครื่องใช้ไฟฟ้าที่จำเป็นมีอะไรบ้าง ใช้ไฟเฉลี่ยเท่าไร และต้องการไฟสำรองนานกี่ชั่วโมง", "ก่อนเลือกแบตเตอรี่… ควรสำรวจว่าเครื่องใช้ไฟฟ้าที่จำเป็นมีอะไรบ้าง ใช้ไฟเฉลี่ยเท่าไร และต้องการไฟสำรองนานกี่ชั่วโมง"],
  ["sunny-07", "sunny", "แบตเตอรี่ที่เหมาะสม ไม่จำเป็นต้องใหญ่ที่สุด แต่ต้องเหมาะกับการใช้งานของบ้านเราครับ", "[warmly] แบตเตอรี่ที่เหมาะสม ไม่จำเป็นต้องใหญ่ที่สุด… แต่ต้องเหมาะกับการใช้งานของบ้านเราครับ"],
);
const s07 = {
  id: "s07-choose-size",
  title: "S07 Choosing a size: 5 / 10 / 15 kWh at 1 kW",
  durationInFrames: lenOf(d7, 120),
  transitionIn: { type: "dip-to-navy", durationInFrames: 16 },
  environment: GARAGE,
  lighting: { preset: "midday-sun" },
  camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.6, 0.9, -2.6], params: { distance: 4.9, height: 0.6, azimuth: 0.35, fov: 52, orbit: 0.1 }, labels: false }] },
  formats: wide([{ from: 0, ...GARAGE_RIGHT(0.2, 5.2, 0.3, 52), params: { ...GARAGE_RIGHT(0.2, 5.2, 0.3, 52).params, orbit: 0.06 } }]),
  characters: [
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [0.55, 0, -1.2], rotationY: -0.5 }],
      clips: [{ clip: "explain", from: 0, onLine: "narr-04", offset: 30, durationInFrames: 90 }, { clip: "thumbs-up", from: 0, onLine: "sunny-07", offset: 60, durationInFrames: 50 }],
      expression: [{ frame: 0, expression: "happy" }],
    },
  ],
  electrical: [key(day(1))],
  energyFlow: { labels: false },
  dialogue: d7,
  overlays: [
    {
      id: "checklist",
      kind: "calc-steps",
      text: "ก่อนเลือกแบตเตอรี่",
      from: 0,
      onLine: "narr-04",
      durationInFrames: LONG,
      untilLine: "sunny-07",
      anchor: [0.5, 0.06],
      ...L169([0.24, 0.34]),
      steps: [
        { label: "1", text: "เครื่องใช้ไฟฟ้าที่จำเป็น", onLine: "narr-04", offset: 40 },
        { label: "2", text: "ใช้ไฟเฉลี่ยเท่าไร (kW)", onLine: "narr-04", offset: 110 },
        { label: "3", text: "ต้องการไฟสำรองนานกี่ชั่วโมง", onLine: "narr-04", offset: 165 },
      ],
    },
    {
      id: "sizes",
      kind: "battery-scenarios",
      text: "เริ่ม 100% · ใช้ไฟ 1 kW เท่ากัน",
      from: 0,
      onLine: "sunny-07",
      durationInFrames: LONG,
      anchor: [0.5, 0.06],
      ...L169([0.26, 0.36]),
      scenarios: [
        { label: "5 kWh", capacityKwh: 5, loadKw: 1 },
        { label: "10 kWh", capacityKwh: 10, loadKw: 1 },
        { label: "15 kWh", capacityKwh: 15, loadKw: 1 },
      ],
      countdown: { hours: 11.4, frames: 120, from: 10 },
    },
    // owner D5: power depends on the model
    { id: "kwnote", kind: "calc-steps", from: 0, onLine: "sunny-07", offset: 60, durationInFrames: LONG, anchor: [0.5, 0.42], ...L169([0.26, 0.72]), steps: [{ label: "หมายเหตุ", text: "ความจุมากขึ้น ไม่ได้แปลว่าจ่ายกำลังไฟ (kW) ได้มากขึ้นเสมอ · ขึ้นอยู่กับรุ่น", from: 0 }] },
  ],
  claimIds: ["c-sizing-steps", "c-capacity-compare", "c-capacity-not-power"],
};

// S08 --------------------------------------------------------------------------------------------- summary + teaser
const d8 = lines(
  ["ton-04", "ton", "เข้าใจแล้ว! ต้องรู้ก่อนว่าบ้านเราใช้ไฟเท่าไร และอยากให้ไฟอยู่ได้นานแค่ไหน", "[excited] เข้าใจแล้ว! ต้องรู้ก่อนว่าบ้านเราใช้ไฟเท่าไร… และอยากให้ไฟอยู่ได้นานแค่ไหน"],
  ["sunny-08", "sunny", "ถูกต้องครับ! ตอนหน้า เรามาเจาะลึกเรื่อง kW กับ kWh กันครับ", "[cheerful] ถูกต้องครับ! ตอนหน้า… เรามาเจาะลึกเรื่องกิโลวัตต์ กับกิโลวัตต์ชั่วโมงกันครับ"],
);
const s08 = {
  id: "s08-summary",
  title: "S08 Summary and next-episode teaser",
  durationInFrames: lenOf(d8, 90),
  transitionIn: { type: "fade", durationInFrames: 12 },
  environment: { id: "modern-thai-house" },
  lighting: { preset: "golden-hour" },
  camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false }] },
  formats: wide([{ from: 0, preset: "orbit-around-equipment", subject: [2.4, 1.2, 7.7], params: { distance: 4.3, height: 0.15, azimuth: 0.35, fov: 48, orbit: 0 }, labels: false }]),
  characters: [
    {
      castId: "sunny",
      keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }],
      clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-08", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-08", offset: 60, durationInFrames: 70 }],
      expression: [{ frame: 0, expression: "happy" }],
      lookAt: [{ frame: 0, target: { castId: "ton" } }],
    },
    {
      castId: "ton",
      keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }],
      clips: [{ clip: "nod", from: 0, onLine: "ton-04", offset: 20, durationInFrames: 30 }],
      expression: [{ frame: 0, expression: "happy" }],
      lookAt: [{ frame: 0, target: { castId: "sunny" } }],
    },
  ],
  electrical: [key({ ...day(1), battery: { ...BATTERY, stateOfCharge: 0.8 } })],
  energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
  dialogue: d8,
  overlays: [
    {
      id: "summary",
      kind: "summary-cards",
      from: 0,
      onLine: "ton-04",
      durationInFrames: LONG,
      untilLine: "sunny-08",
      anchor: [0.5, 0.04],
      ...L169([0.24, 0.4]),
      cards: [
        { title: "ความจุแบตเตอรี่", text: "kWh · พลังงานที่เก็บได้", color: "batteryDC" },
        { title: "พลังงานที่ใช้ได้จริง", text: "หักระดับสำรองและการสูญเสีย", color: "solarDC" },
        { title: "การใช้ไฟของบ้าน", text: "kW เฉลี่ย · ใช้มาก หมดเร็ว", color: "householdLoad" },
        { title: "กำลังจ่ายสูงสุด", text: "kW · ต้องไม่เกินขีดจำกัดของระบบ", color: "inverterAC" },
      ],
    },
    tag("next", "ตอนหน้า: kW กับ kWh ต่างกันอย่างไร?", [0.5, 0.1], { onLine: "sunny-08", offset: 30, ...L169([0.5, 0.08]) }),
  ],
  claimIds: ["c-summary"],
};

const scenes = [s01, s02, s03, s04, s05, s06, s07, s08];

const episode = {
  schemaVersion: 1,
  id: "ep005-battery-sizing",
  title: "แบตเตอรี่ 10 kWh ใช้ไฟได้นานกี่ชั่วโมง?",
  topic:
    "Battery sizing basics: kWh (energy) vs kW (power); nominal vs usable energy; a configured reserve SOC stays in the battery; discharge losses; runtime ≈ deliverable kWh ÷ average kW for a constant load; independent scenarios 0.5 / 1 / 2 kW (15 h 12 min / 7 h 36 min / 3 h 48 min); capacity comparison 5 / 10 / 15 kWh at 1 kW; capacity does not set the maximum output (6 kW requested > 5 kW → overload, as EP004). Illustrative values only; not a product, not installation guidance.",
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
    { id: "r-huawei-s0", title: "LUNA2000-5/10/15-S0 specifications: usable 5/10/15 kWh; max output 2.5/5/5 kW; short peaks; test conditions", source: "Huawei datasheet (manufacturer, search level)", url: "https://solar.huawei.com/en/products/LUNA2000-5-10-15-S0/specs/" },
    { id: "r-huawei-s1", title: "LUNA2000-7/14/21-S1 specifications: output 3.5/7/10.5 kW", source: "Huawei datasheet (manufacturer, search level)", url: "https://solar.huawei.com/en/products/luna2000-7-14-21-s1/specs/" },
    { id: "r-powerwall2", title: "Powerwall 2: 13.5 kWh usable; 5 kW continuous on-grid / 7 kW off-grid; 10 kW peak 10 s; 90 % round-trip", source: "Tesla installation manual (manufacturer, search level)", url: "https://service.tesla.com/docs/Public/Energy/Powerwall/Powerwall-2-Backup-Gateway-2-Installation-Manual-NA-EN/GUID-05D2F038-D8E2-45AF-9F8C-7A3076858433.html" },
    { id: "r-powerwall3", title: "Powerwall 3: 89 % solar-to-battery-to-grid round-trip efficiency", source: "Tesla installation manual (manufacturer, search level)", url: "https://service.tesla.com/docs/Public/Energy/Powerwall/Powerwall-3-with-Gateway-3-Installation-Manual-NA-EN/GUID-EC527BC7-4750-4425-BBC4-DB8C000339B3.html" },
    { id: "r-solax-dod", title: "Depth of discharge: nominal 5.8 kWh vs usable 5.1 kWh", source: "SolaX blog (manufacturer)", url: "https://us.solaxpower.com/blogs/depth-of-discharge.html" },
    { id: "r-psu-ae868", title: "Battery sizing: capacity, depth of discharge, efficiency", source: "Penn State AE 868 (course text)", url: "https://courses.ems.psu.edu/ae868/book/export/html/896" },
    { id: "r-csiro", title: "Batteries for homes: performance varies with temperature, age and settings", source: "CSIRO (government research)", url: "https://research.csiro.au/infratech/wp-content/uploads/sites/38/2024/12/4379_BatteriesforHomes_WCAG.pdf" },
    { id: "r-nrel-critical", title: "Backup sizing from critical loads × required hours", source: "NREL/TP-7A40-83132", url: "https://nrel.gov/docs/fy23osti/83132.pdf" },
    { id: "r-se-th-energy", title: "Energy (kWh) = power (kW) × time (h) — Thai explainer", source: "Schneider Electric Thailand FAQ", url: "https://www.se.com/th/en/faqs/FA381531" },
    { id: "r-givenergy-eps", title: "EPS output limits; overload can stop backup", source: "GivEnergy EPS guide (manufacturer)", url: "https://givenergy.com/wp-content/uploads/2026/04/ConnectEPSguideJune2025Revised.pdf" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-depends-on-load", text: "แบตเตอรี่เท่ากัน แต่ใช้ไฟต่างกัน ก็ใช้ได้นานไม่เท่ากัน", meaning: "Runtime depends on the average load for the same battery.", referenceIds: ["r-psu-ae868", "r-se-th-energy"], status: "needs-human-review" },
    { id: "c-kwh-kw", text: "kWh = พลังงานที่เก็บได้ · kW = กำลังไฟฟ้าที่ใช้ขณะนั้น", meaning: "kWh is energy, kW is power; energy = power × time.", referenceIds: ["r-se-th-energy"], status: "needs-human-review" },
    { id: "c-nominal-usable", text: "ความจุตามสเปก (ตัวอย่าง) 10 kWh", meaning: "Datasheets state nominal and/or usable energy; the episode labels its 10 kWh as a nominal example.", referenceIds: ["r-solax-dod", "r-huawei-s0", "r-powerwall2"], status: "needs-human-review" },
    { id: "c-reserve", text: "ตั้งค่าเก็บพลังงานสำรองไว้ 20% → ใช้ได้ 8 kWh (สำรองยังอยู่ในแบตเตอรี่)", meaning: "10 × (100 − 20) % = 8 kWh above a configured reserve; the reserve is kept, not lost. Settings vary by system.", referenceIds: ["r-psu-ae868", "r-solax-dod"], status: "needs-human-review" },
    { id: "c-efficiency", text: "หักการสูญเสีย (ประสิทธิภาพ 95%) ≈ 7.6 kWh", meaning: "Illustrative 95 % discharge efficiency (95 % × 95 % ≈ 90 % round-trip, consistent with datasheets 89–90 %); 8 × 0.95 = 7.6 kWh.", referenceIds: ["r-powerwall2", "r-powerwall3"], status: "needs-human-review" },
    { id: "c-scenarios", text: "500 W ≈ 15 ชม. · 2,000 W ไม่ถึง 4 ชม. (A 15 ชม. 12 นาที · B 7 ชม. 36 นาที · C 3 ชม. 48 นาที)", meaning: "7.6 kWh ÷ 0.5 / 1 / 2 kW = 15.2 / 7.6 / 3.8 h; constant load, each scenario starts at 100 %.", referenceIds: ["r-psu-ae868", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-load-examples", text: "ตู้เย็น (เฉลี่ย) 200 W · ไฟบางดวง 200 W · พัดลม + Wi-Fi 100 W · แอร์ 1,200 W · ทีวี + อื่น ๆ 300 W", meaning: "Illustrative average loads (owner D6), not appliance ratings; Thai sources disagree widely.", referenceIds: ["r-nrel-critical", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-formula", text: "ชั่วโมงโดยประมาณ = พลังงานที่จ่ายได้ (kWh) ÷ กำลังไฟเฉลี่ย (kW)", meaning: "Constant-load estimate; real runtime depends on the load profile, settings, temperature and battery age.", referenceIds: ["r-psu-ae868", "r-csiro", "r-se-th-energy"], status: "needs-human-review" },
    { id: "c-capacity-not-power", text: "นอกจากความจุแล้ว ต้องดูว่าแบตเตอรี่และอินเวอร์เตอร์จ่ายกำลังไฟฟ้าได้สูงสุดเท่าไร", meaning: "Maximum output (kW) is a separate rating: e.g. 10 and 15 kWh models both 5 kW, a 5 kWh model 2.5 kW (one manufacturer).", referenceIds: ["r-huawei-s0", "r-huawei-s1", "r-powerwall2"], status: "needs-human-review" },
    { id: "c-overload", text: "ต้องการ 6 kW เกินขีดจำกัด 5 kW · ระบบตัวอย่างหยุดจ่ายไฟสำรอง", meaning: "Whole-house example, same behaviour as EP004 S05: exceeding the continuous limit stops the backup output (model-dependent).", referenceIds: ["r-givenergy-eps", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-startup", text: "เครื่องใช้ไฟฟ้าที่มีมอเตอร์ อาจต้องการกำลังไฟช่วงเริ่มทำงานสูงกว่าปกติ", meaning: "Qualitative only (no figures): motor loads can draw more at start; datasheets rate short peaks for seconds.", referenceIds: ["r-huawei-s0", "r-powerwall2"], status: "needs-human-review" },
    { id: "c-sizing-steps", text: "สำรวจเครื่องใช้ไฟฟ้าที่จำเป็น · ใช้ไฟเฉลี่ยเท่าไร · ต้องการไฟสำรองนานกี่ชั่วโมง", meaning: "Sizing from critical loads × required hours.", referenceIds: ["r-nrel-critical"], status: "needs-human-review" },
    { id: "c-capacity-compare", text: "1 kW: 5 kWh ≈ 3 ชม. 48 นาที · 10 kWh ≈ 7 ชม. 36 นาที · 15 kWh ≈ 11 ชม. 24 นาที", meaning: "Same reserve (20 %) and efficiency (95 %) for each size: 3.8 / 7.6 / 11.4 kWh ÷ 1 kW.", referenceIds: ["r-psu-ae868", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-summary", text: "ความจุ · พลังงานที่ใช้ได้จริง · การใช้ไฟของบ้าน · กำลังจ่ายสูงสุด", meaning: "Summary of the four sizing factors.", referenceIds: ["r-psu-ae868", "r-nrel-critical", "r-bl-policy"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-12-07", note: "Stage 2: built from the approved Stage 1 plan (D1–D10 as recommended). Claims await human verification." }] },
};

const out = path.join(root, "src/episodes/ep005-battery-sizing.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines, ${scenes.reduce((n, s) => n + s.durationInFrames, 0)} frames (mock spacing)`);
