#!/usr/bin/env node
/**
 * EP003 — ระบบโซลาร์เซลล์ Hybrid ทำงานอย่างไร? (ep003-hybrid-basics)
 * Builds src/episodes/ep003-hybrid-basics.episode.json from the owner-approved Stage 1 plan
 * (2026-12-01) with decisions D1–D8.
 *
 *   node scripts/episodes/build-ep003.mjs
 *
 * Every energy flow, kW value and battery SOC is DERIVED by the rules engine: the electrical
 * keyframes below set the conditions (sunlight, load, battery settings) and each clocked scene's
 * starting SOC; SOC then changes with power × simulated story time × efficiency (soc.ts).
 * Timing follows the generated audio: lines, overlays, camera cuts, lighting and state changes are
 * anchored to dialogue (onLine). Nothing here is installation or wiring guidance.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- electrical (D2)
/** Illustrative battery (owner D2): 10 kWh nominal, SOC 20–100 %, 5 kW / 5 kW, 95 % / 95 %, self-use. */
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** Hybrid system: PV 5 kWp, hybrid inverter 5 kW, battery, grid connected, export disabled (D2). */
const hybrid = (pvAvailable, loadKw, soc) => ({
  inverterType: "hybrid",
  gridStatus: "connected",
  solarIrradiance: pvAvailable / 5,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: loadKw,
  backupLoadKw: 0,
  exportPermitted: false,
  battery: { ...BATTERY, stateOfCharge: soc },
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

/**
 * Story-time SOC chain (same formula as src/engine/energy-flow/soc.ts for constant power).
 * Each clocked scene starts at the previous scene's end; the gaps between scenes (13:00–16:00,
 * 17:30–19:00) are held, assuming solar roughly matches the load (stated in the docs).
 */
const charge = (soc, kw, h) => Math.min(BATTERY.maxSoc, soc + (kw * h * BATTERY.chargeEfficiency) / BATTERY.capacityKwh);
const discharge = (soc, kw, h) => Math.max(BATTERY.minSoc, soc - (kw * h) / BATTERY.dischargeEfficiency / BATTERY.capacityKwh);
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const SOC = {};
SOC.s03a = 0.3; //                          10:00 → 11:00  charging 2 kW
SOC.s03b = r4(charge(SOC.s03a, 2, 1)); //    11:00 → 13:00  charging 2 kW
SOC.s04 = r4(charge(SOC.s03b, 2, 2)); //     15:55 → 17:30  (5 min of sun, then cloud: discharging 2 kW)
SOC.s05a = r4(discharge(charge(SOC.s04, 2, 5 / 60), 2, 1.5)); // 19:00 → 19:20 night, 2 kW
SOC.s05b = r4(discharge(SOC.s05a, 2, 20 / 60)); //               19:20 → 20:30
SOC.s06 = r4(discharge(SOC.s05b, 2, 70 / 60)); //                20:30 → 21:00 (reserve ≈ 20:41)

// ------------------------------------------------------------------- dialogue
const line = (id, castId, text, speak, from = 0, extra = {}) => ({ id, ...(castId ? { castId } : {}), text, speak, from, ...extra });

// ------------------------------------------------------------------ layout (9:16 safe area; 16:9 recomposed)
const CUTAWAY = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true } };
const CUT_WIDE = { frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, -2.2, 0.5], fov: 30 };
/** CUT_WIDE as a camera shot (9:16): same framing the label anchors were planned for, gentle push-in. */
const CUT_WIDE_SHOT = { preset: "interior-cutaway", subject: [2.5, -2.2, 0.5], params: { distance: 42.2, height: 26.7, azimuth: 0.4, fov: 30 } };
const CUT_WIDE_16x9 = { frame: 0, position: [15.2, 16.8, 31.5], target: [2.2, 1.6, 0.2], fov: 30 };
// inverter → house AC label on its cable beside the garage, clear of the overlays (EP002 lesson)
// battery and grid labels stacked under it on their own cables (the grid default projects off-screen in 9:16)
const CUTAWAY_LABELS_9x16 = { labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6] } };

const clockBadge = (extra = {}) => ({ id: "clock", kind: "clock-badge", from: 0, durationInFrames: 1800, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.02] } }, ...extra });
// compact gauge just above the subtitles, below the cutaway's ground floor
const gauge = (extra = {}) => ({ id: "gauge", kind: "battery-gauge", style: "compact", from: 0, durationInFrames: 1800, anchor: [0.5, 0.75], layouts: { "16:9": { anchor: [0.12, 0.45] } }, ...extra });
const tag = (id, text, onLine, offset, durationInFrames, anchor = [0.5, 0.04]) => ({ id, kind: "label", style: "tag-large", text, from: 0, onLine, offset, durationInFrames, anchor, layouts: { "16:9": { anchor: [0.5, 0.06] } } });

const scenes = [
  // S01 — hook: afternoon turns to night, the house lights come on
  {
    id: "s01-hook",
    title: "S01 Hook — can we keep daytime solar for the night?",
    durationInFrames: 300,
    environment: { id: "modern-thai-house" },
    lighting: {
      preset: "midday-sun",
      transitions: [
        { frame: 0, onLine: "ton-01", offset: 20, preset: "golden-hour", transitionFrames: 70 },
        { frame: 0, onLine: "sunny-01", offset: 0, preset: "evening", transitionFrames: 70 },
      ],
    },
    camera: {
      shots: [
        { from: 0, preset: "establishing-wide", subject: "frontDoor", params: { distance: 22, height: 6 } },
        { from: 0, onLine: "ton-01", preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.35, relative: true } },
        { from: 0, onLine: "sunny-01", preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } },
      ],
    },
    characters: [
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [1.6, 0, 8.6], rotationY: 0.35 }],
        clips: [
          { clip: "shade-eyes", from: 0, onLine: "ton-01", durationInFrames: 70 },
          { clip: "nod", from: 0, onLine: "sunny-01", offset: 30, durationInFrames: 24 },
        ],
        expression: [{ frame: 0, expression: "curious" }, { frame: 0, onLine: "sunny-01", offset: 20, expression: "happy" }],
      },
      {
        castId: "sunny",
        keyframes: [
          { frame: 0, position: [5.2, 0, 9.4], rotationY: -1.3 },
          { frame: 60, position: [2.9, 0, 8.9], rotationY: -0.7 },
        ],
        faceMovement: true,
        clips: [{ clip: "point", from: 0, onLine: "sunny-01", offset: 6, durationInFrames: 60, params: { target: "arrayCenter" } }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
    ],
    electrical: [key(hybrid(3, 2, 0.6))],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
    dialogue: [
      line("ton-01", "ton", "ซันนี่ ถ้าตอนกลางวันโซลาร์ผลิตไฟได้มากกว่าที่เราใช้ เราเก็บไฟส่วนเกินไว้ใช้ตอนกลางคืนได้ไหม?", "[curious] ซันนี่… ถ้าตอนกลางวันโซลาร์ผลิตไฟได้มากกว่าที่เราใช้ เราเก็บไฟส่วนเกินไว้ใช้ตอนกลางคืนได้ไหม?", 60),
      line("sunny-01", "sunny", "ได้ครับ! ถ้าใช้ระบบ Hybrid ร่วมกับแบตเตอรี่ วันนี้ผมจะพาไปดูว่าระบบนี้ทำงานยังไงครับ", "[cheerful] ได้ครับ! ถ้าใช้ระบบไฮบริด ร่วมกับแบตเตอรี่… วันนี้ผมจะพาไปดูว่าระบบนี้ทำงานยังไงครับ"),
    ],
    overlays: [{ id: "title", kind: "title", text: "ระบบโซลาร์เซลล์ Hybrid ทำงานอย่างไร?\nเก็บพลังงานจากแสงแดด\nไว้ใช้ได้แม้ตอนกลางคืน", from: 0, durationInFrames: 110, anchor: [0.5, 0.06], style: "compact" }],
    audio: [{ id: "pop", kind: "sfx", asset: "sfx-pop", from: 2, volume: 0.35, duckUnderDialogue: false }],
  },
  // S02 — the hybrid system, component by component; kW vs kWh (D1)
  {
    id: "s02-components",
    title: "S02 The hybrid system, one component at a time",
    durationInFrames: 600,
    transitionIn: { type: "dip-to-navy", durationInFrames: 14 },
    environment: CUTAWAY,
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "isometric-house", subject: "houseCenter" },
        { from: 0, onLine: "narr-01", offset: 45, preset: "rooftop-aerial", subject: "roofArray", params: { distance: 9, height: 6 }, labels: false },
        { from: 0, onLine: "narr-01", offset: 105, preset: "equipment-close-up", subject: "battery", params: { distance: 3.6, height: 0.6, azimuth: 0.45 }, labels: false },
        { from: 0, onLine: "narr-01", offset: 175, preset: "slow-dolly-in", subject: "livingRoom", params: { distance: 7, height: 1.6 }, labels: false },
        { from: 0, onLine: "narr-01", offset: 235, preset: "equipment-close-up", subject: "meter", params: { distance: 5.5, height: 1.4, azimuth: 0.6 }, labels: false },
        { from: 0, onLine: "sunny-02", ...CUT_WIDE_SHOT },
      ],
    },
    formats: { "9:16": CUTAWAY_LABELS_9x16 },
    electrical: [key(hybrid(3, 2, 0.6))],
    energyFlow: { labels: true, pathScale: 1.6 },
    dialogue: [
      line("narr-01", null, "ระบบโซลาร์เซลล์แบบ Hybrid ทำงานร่วมกันทั้งแผงโซลาร์เซลล์ แบตเตอรี่ และไฟจากการไฟฟ้า โดยมีไฮบริดอินเวอร์เตอร์คอยจัดการพลังงาน", "[warmly] ระบบโซลาร์เซลล์แบบไฮบริด ทำงานร่วมกันทั้งแผงโซลาร์เซลล์ แบตเตอรี่ และไฟจากการไฟฟ้า… โดยมีไฮบริดอินเวอร์เตอร์ คอยจัดการพลังงาน", 20),
      line("sunny-02", "sunny", "ต่างจากระบบ On-Grid ทั่วไปตรงที่ เราเพิ่มแบตเตอรี่ไว้เก็บพลังงานไว้ใช้ทีหลังได้ครับ", "[cheerful] ต่างจากระบบออนกริดทั่วไปตรงที่… เราเพิ่มแบตเตอรี่ ไว้เก็บพลังงานไว้ใช้ทีหลังได้ครับ"),
      // D1 (owner's wording)
      line("sunny-03", "sunny", "กิโลวัตต์ หรือ kW คือกำลังไฟฟ้า ส่วนกิโลวัตต์ชั่วโมง หรือ kWh คือปริมาณพลังงานไฟฟ้า เช่น พลังงานที่เก็บไว้ในแบตเตอรี่ครับ", "กิโลวัตต์ คือกำลังไฟฟ้า… ส่วนกิโลวัตต์ชั่วโมง คือปริมาณพลังงานไฟฟ้า เช่น พลังงานที่เก็บไว้ในแบตเตอรี่ครับ"),
    ],
    overlays: [
      tag("tag-pv", "แผงโซลาร์เซลล์", "narr-01", 50, 55),
      tag("tag-inv", "ไฮบริดอินเวอร์เตอร์\nแบตเตอรี่", "narr-01", 110, 62),
      tag("tag-load", "เครื่องใช้ไฟฟ้าในบ้าน", "narr-01", 180, 52),
      tag("tag-grid", "มิเตอร์ไฟฟ้า\nไฟจากการไฟฟ้า", "narr-01", 240, 70),
      { id: "spec", kind: "label", style: "tag-large", text: "ตัวอย่างแบตเตอรี่\nความจุ 10 kWh · ชาร์จ/จ่าย 5 kW", from: 0, onLine: "sunny-02", offset: 10, durationInFrames: 600, untilLine: "sunny-03", anchor: [0.5, 0.76], layouts: { "16:9": { anchor: [0.26, 0.74] } } },
      {
        id: "kw-kwh",
        kind: "summary-cards",
        from: 0,
        onLine: "sunny-03",
        offset: 4,
        durationInFrames: 400,
        anchor: [0.5, 0.74],
        layouts: { "16:9": { anchor: [0.27, 0.72] } },
        cards: [
          { title: "kW", text: "กำลังไฟฟ้า (ชาร์จ/จ่ายได้เร็วแค่ไหน)", color: "solarDC" },
          { title: "kWh", text: "ปริมาณพลังงาน (เก็บไว้ได้เท่าไร)", color: "batteryDC" },
        ],
      },
    ],
    claimIds: ["c-hybrid-components", "c-vs-ongrid", "c-kw-kwh"],
  },
  // S03a — daytime: close on the hybrid inverter + battery (charging starts)
  {
    id: "s03a-day-equipment",
    title: "S03a Daytime — the battery starts charging",
    durationInFrames: 240,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        // wide hold: inverter and full battery stack together (revision 2026-12-02)
        { from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.6, height: 0.3, azimuth: 0, fov: 50, orbit: 0 }, labels: false },
        { from: 0, onLine: "narr-02", offset: 100, preset: "slow-dolly-in", subject: "battery", params: { distance: 3.4, height: 0.5, azimuth: -0.15 }, labels: false },
      ],
    },
    formats: {
      "16:9": {
        camera: {
          shots: [
            { from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.8, height: 0.3, azimuth: 0, fov: 40, orbit: 0 }, labels: false },
            { from: 0, onLine: "narr-02", offset: 100, preset: "slow-dolly-in", subject: "battery", params: { distance: 3.4, height: 0.5, azimuth: -0.15 }, labels: false },
          ],
        },
      },
    },
    electrical: [key(hybrid(5, 3, SOC.s03a))],
    clock: [{ frame: 0, time: "10:00" }, { frame: 240, time: "11:00" }],
    energyFlow: { labels: false },
    dialogue: [
      line("narr-02", null, "ช่วงกลางวัน สมมติโซลาร์ผลิตไฟได้ 5 kW ขณะที่บ้านใช้ไฟเพียง 3 kW", "[warmly] ช่วงกลางวัน สมมติโซลาร์ผลิตไฟได้ ห้ากิโลวัตต์… ขณะที่บ้านใช้ไฟเพียง สามกิโลวัตต์", 15),
    ],
    overlays: [
      gauge({ anchor: [0.5, 0.12] }),
      { id: "s03-inv", kind: "label", style: "tag-large", text: "ไฮบริดอินเวอร์เตอร์", from: 6, durationInFrames: 104, anchor: [0.22, 0.57], layouts: { "16:9": { anchor: [0.22, 0.3] } } },
      { id: "s03-bat", kind: "label", style: "tag-large", text: "แบตเตอรี่", from: 12, durationInFrames: 98, anchor: [0.76, 0.45], layouts: { "16:9": { anchor: [0.8, 0.61] } } },
    ],
    claimIds: ["c-day-surplus"],
  },
  // S03b — daytime cutaway: 5 kW solar = 3 kW house + 2 kW charging
  {
    id: "s03b-day-cutaway",
    title: "S03b Daytime — solar powers the house and charges the battery",
    durationInFrames: 250,
    environment: CUTAWAY,
    lighting: { preset: "midday-sun" },
    camera: { keyframes: [{ ...CUT_WIDE, position: [16.5, 19.5, 36.0] }, { ...CUT_WIDE, frame: 250, easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": { camera: { keyframes: [CUT_WIDE_16x9] } } },
    electrical: [key(hybrid(5, 3, SOC.s03b))],
    clock: [{ frame: 0, time: "11:00" }, { frame: 250, time: "13:00" }],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("sunny-04", "sunny", "ส่วนที่เหลืออีก 2 kW ก็นำไปชาร์จแบตเตอรี่ได้ ถ้าแบตเตอรี่ยังไม่เต็ม และตั้งค่าให้ชาร์จไว้ครับ", "[cheerful] ส่วนที่เหลืออีก สองกิโลวัตต์ ก็นำไปชาร์จแบตเตอรี่ได้… ถ้าแบตเตอรี่ยังไม่เต็ม และตั้งค่าให้ชาร์จไว้ครับ", 10),
    ],
    overlays: [gauge()],
    claimIds: ["c-charge-conditions"],
  },
  // S04 — afternoon clouds: battery helps (depends on the configured mode)
  {
    id: "s04-cloud",
    title: "S04 Afternoon clouds — the battery helps",
    durationInFrames: 390,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: CUTAWAY,
    lighting: { preset: "midday-sun", transitions: [{ frame: 0, onLine: "narr-03", offset: 5, preset: "cloud-cover", transitionFrames: 50 }] },
    // slow push-in during the cloud transition (no still hold ≥ 4 s — EP002 lesson)
    camera: { keyframes: [{ ...CUT_WIDE }, { ...CUT_WIDE, frame: 390, position: [17.8, 20.6, 38.4], easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": { camera: { keyframes: [CUT_WIDE_16x9] } } },
    electrical: [key(hybrid(5, 3, SOC.s04)), key(hybrid(1, 3, SOC.s04), { onLine: "narr-03", offset: 15, transitionFrames: 40 })],
    clock: [{ frame: 0, time: "15:55" }, { frame: 0, onLine: "narr-03", offset: 15, time: "16:00" }, { frame: 390, time: "17:30" }],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("narr-03", null, "พอแสงแดดอ่อนลง โซลาร์ก็ผลิตไฟได้น้อยลง", "[warmly] พอแสงแดดอ่อนลง… โซลาร์ก็ผลิตไฟได้น้อยลง", 20),
      line("sunny-05", "sunny", "ถ้าตั้งค่าให้แบตเตอรี่ช่วยจ่ายไฟ และยังมีพลังงานพอ แบตเตอรี่ก็จะช่วยจ่ายไฟให้บ้านได้ครับ", "ถ้าตั้งค่าให้แบตเตอรี่ช่วยจ่ายไฟ และยังมีพลังงานพอ… แบตเตอรี่ก็จะช่วยจ่ายไฟให้บ้านได้ครับ"),
    ],
    overlays: [
      gauge(),
      { id: "mode", kind: "label", style: "tag", text: "ขึ้นอยู่กับโหมดการทำงานที่ตั้งค่าไว้", from: 0, onLine: "sunny-05", offset: 8, durationInFrames: 600, anchor: [0.5, 0.6], layouts: { "16:9": { anchor: [0.5, 0.1] } } },
    ],
    claimIds: ["c-cloud-less-output", "c-battery-assists"],
  },
  // S05a — night in the living room: Ton's question
  {
    id: "s05a-night-question",
    title: "S05a Night — Ton asks about stored energy",
    durationInFrames: 175,
    transitionIn: { type: "dip-to-navy", durationInFrames: 16 },
    environment: { id: "living-room" },
    lighting: { preset: "night" },
    camera: {
      shots: [
        { from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } },
        { from: 0, onLine: "ton-02", offset: 30, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.35, relative: true } },
      ],
    },
    characters: [
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }],
        clips: [{ clip: "think", from: 0, onLine: "ton-02", durationInFrames: 60 }],
        expression: [{ frame: 0, expression: "curious" }],
        lookAt: [{ frame: 0, target: { castId: "sunny" } }],
      },
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }],
        expression: [{ frame: 0, expression: "listening" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
    ],
    electrical: [key(hybrid(0, 2, SOC.s05a))],
    clock: [{ frame: 0, time: "19:00" }, { frame: 175, time: "19:20" }],
    dialogue: [line("ton-02", "ton", "ตอนกลางคืนไม่มีแดดแล้ว แต่เรายังใช้ไฟที่เก็บไว้ได้ใช่ไหม?", "[curious] ตอนกลางคืนไม่มีแดดแล้ว… แต่เรายังใช้ไฟที่เก็บไว้ได้ใช่ไหม?", 20)],
    overlays: [clockBadge()],
  },
  // S05b — night cutaway: battery → inverter → house
  {
    id: "s05b-night-battery",
    title: "S05b Night — the battery supplies the house",
    durationInFrames: 260,
    environment: CUTAWAY,
    lighting: { preset: "night" },
    camera: {
      shots: [
        { from: 0, preset: "equipment-close-up", subject: "battery", params: { distance: 4.2, height: 0.8, azimuth: 0.4 }, labels: false },
        { from: 0, onLine: "sunny-06", offset: 70, ...CUT_WIDE_SHOT },
      ],
    },
    formats: { "9:16": CUTAWAY_LABELS_9x16 },
    electrical: [key(hybrid(0, 2, SOC.s05b))],
    clock: [{ frame: 0, time: "19:20" }, { frame: 260, time: "20:30" }],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [line("sunny-06", "sunny", "ใช่ครับ แบตเตอรี่จะจ่ายพลังงานที่เก็บไว้ผ่านอินเวอร์เตอร์ ให้เครื่องใช้ไฟฟ้าในบ้านครับ", "[warmly] ใช่ครับ แบตเตอรี่จะจ่ายพลังงานที่เก็บไว้ ผ่านอินเวอร์เตอร์… ให้เครื่องใช้ไฟฟ้าในบ้านครับ", 10)],
    overlays: [gauge()],
    claimIds: ["c-night-discharge"],
  },
  // S06 — minimum reserve: battery stops, grid takes over
  {
    id: "s06-reserve",
    title: "S06 Minimum reserve — the grid takes over",
    durationInFrames: 420,
    environment: CUTAWAY,
    lighting: { preset: "night" },
    camera: {
      shots: [
        // cable-following camera: battery → inverter
        { from: 0, preset: "follow-path", subject: "battery", params: { route: "battery-to-inverter", distance: 4.4, height: 1.4, azimuth: 0.5 }, labels: false },
        { from: 0, onLine: "narr-04", offset: 40, ...CUT_WIDE_SHOT },
      ],
    },
    formats: { "9:16": CUTAWAY_LABELS_9x16 },
    electrical: [key(hybrid(0, 2, SOC.s06))],
    // the reserve is reached ≈ 20:41, timed to land while the narrator explains it
    clock: [{ frame: 0, time: "20:30" }, { frame: 0, onLine: "narr-04", offset: 90, time: "20:42" }, { frame: 420, time: "21:00" }],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("narr-04", null, "เมื่อแบตเตอรี่ลดลงถึงระดับขั้นต่ำที่ตั้งไว้ ระบบจะหยุดหรือลดการจ่ายไฟจากแบตเตอรี่ แล้วใช้ไฟจากการไฟฟ้าแทน ถ้าไฟจากการไฟฟ้ายังใช้งานได้ตามปกติ", "[warmly] เมื่อแบตเตอรี่ลดลงถึงระดับขั้นต่ำที่ตั้งไว้… ระบบจะหยุดหรือลดการจ่ายไฟจากแบตเตอรี่ แล้วใช้ไฟจากการไฟฟ้าแทน ถ้าไฟจากการไฟฟ้ายังใช้งานได้ตามปกติ", 20),
      line("sunny-07", "sunny", "ระบบจะเลือกใช้แหล่งพลังงานตามการตั้งค่าและการใช้งานของเราครับ", "[cheerful] ระบบจะเลือกใช้แหล่งพลังงาน ตามการตั้งค่าและการใช้งานของเราครับ"),
    ],
    overlays: [gauge()],
    claimIds: ["c-min-reserve", "c-grid-fallback"],
  },
  // S07 — summary + EP004 teaser
  {
    id: "s07-summary",
    title: "S07 Summary — and what happens in a blackout?",
    durationInFrames: 360,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: { id: "modern-thai-house" },
    lighting: { preset: "night" },
    camera: {
      shots: [
        { from: 0, preset: "establishing-wide", subject: "frontDoor", params: { distance: 22, height: 6 } },
        { from: 0, onLine: "ton-03", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } },
      ],
    },
    characters: [
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }],
        clips: [{ clip: "explain", from: 0, onLine: "sunny-08", durationInFrames: 80 }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }],
        clips: [{ clip: "think", from: 0, onLine: "ton-03", durationInFrames: 60 }],
        expression: [{ frame: 0, expression: "listening" }, { frame: 0, onLine: "ton-03", expression: "curious" }],
        lookAt: [{ frame: 0, target: { castId: "sunny" } }],
      },
    ],
    electrical: [key(hybrid(0, 2, 0.2))],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
    dialogue: [
      line("ton-03", "ton", "แล้วถ้าไฟจากการไฟฟ้าดับ ระบบ Hybrid จะยังจ่ายไฟให้บ้านได้ไหม?", "[curious] แล้วถ้าไฟจากการไฟฟ้าดับ… ระบบไฮบริดจะยังจ่ายไฟให้บ้านได้ไหม?", 100),
      line("sunny-08", "sunny", "คำตอบขึ้นอยู่กับอุปกรณ์และการออกแบบระบบครับ ตอนหน้าเรามาหาคำตอบกัน!", "[excited] คำตอบขึ้นอยู่กับอุปกรณ์ และการออกแบบระบบครับ… ตอนหน้าเรามาหาคำตอบกัน!"),
    ],
    overlays: [
      {
        id: "summary",
        kind: "summary-cards",
        from: 6,
        durationInFrames: 600,
        untilLine: "sunny-08",
        anchor: [0.5, 0.2],
        layouts: { "16:9": { anchor: [0.5, 0.5] } },
        cards: [
          { title: "กลางวัน", text: "ผลิตไฟและชาร์จแบตเตอรี่", color: "solarDC" },
          { title: "กลางคืน", text: "ใช้พลังงานที่เก็บไว้", color: "batteryDC" },
          { title: "พลังงานไม่พอ", text: "ใช้ไฟจากการไฟฟ้า", color: "utilityGridAC" },
          { title: "ไฟดับ", text: "ไฟสำรองต้องมีอุปกรณ์และการติดตั้งที่รองรับ", color: "inactive" },
        ],
      },
    ],
    claimIds: ["c-backup-not-automatic"],
  },
];

const episode = {
  schemaVersion: 1,
  id: "ep003-hybrid-basics",
  title: "ระบบโซลาร์เซลล์ Hybrid ทำงานอย่างไร?",
  topic: "How a hybrid solar system with a battery works in self-use mode: PV supplies the house first, surplus charges the battery; when PV falls the battery assists (if configured); at night the battery supplies the house through the inverter until the configured minimum reserve, then the grid supplies the load. kW (power) vs kWh (energy). Illustrative battery 10 kWh nominal, SOC 20–100 %, 5 kW, 95 %/95 %, export disabled. SOC simulated over compressed story time. Backup during outages is NOT automatic (EP004). Simplified; not installation or wiring instructions.",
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
    { id: "r-hybrid-modes", title: "Hybrid inverter working modes — self-use (loads > battery > grid), minimum SOC (no discharge at the set value), export control 0", source: "SolaX knowledge base: Inverter working mode introduction (read 2026-12-01); Sungrow energy management (self-consumption); SMA battery management (self-consumption SOC ranges)", url: "https://kb.solaxpower.com/solution/detail/ff80808188eb4b9201891a3715d00284", notes: "Manufacturer-specific names and defaults (e.g. SolaX Min SoC default 10 %, range 10–100 %); used only for the general principle." },
    { id: "r-zero-export-ct", title: "Hybrid inverter zero export to CT: supplies backup and home loads, takes grid energy as a supplement, does not sell to the grid; battery shutdown / low-battery SOC settings", source: "Deye SUN-5/8K-SG01LP1 hybrid inverter user manual (2024-02, read 2026-12-01)", url: "https://www.deyeinverter.com/deyeinverter/2024/02/03/instructions_sun-5-8k-sg01lp1-us-eu_240203_en.pdf" },
    { id: "r-backup-config", title: "Backup power needs a backup output, automatic grid isolation and loads on the backup circuit (e.g. Huawei Backup Box / SmartGuard; EPS ports)", source: "Huawei SmartGuard product page and LUNA2000 documentation (search-level; page not reachable from the render environment); SolaX/Deye manuals (EPS / load port)", url: "https://solar.huawei.com/en/products/HUAWEI-SmartGuard/" },
    { id: "r-battery-datasheets", title: "Home LFP battery datasheets: capacity in kWh (usable below nominal), charge/discharge power in kW, round-trip efficiency ≈ 89–98 %", source: "Pytes, BYD Battery-Box LVS, Solwall, LiHUB datasheets (search-level)", url: "https://bydbatterybox.com/uploads/downloads/BBOX_LVS_Datasheet_EN_V1.0_240626_L-668f94bd814fd.pdf" },
    { id: "r-iec-61727", title: "IEC 61727:2004 — Photovoltaic (PV) systems: characteristics of the utility interface", source: "IEC 61727:2004" },
    { id: "r-ieee-1547", title: "IEEE 1547-2018 — Interconnection and interoperability of distributed energy resources with electric power systems", source: "IEEE Std 1547-2018" },
    { id: "r-iec-60904", title: "IEC 60904 series — Photovoltaic devices (PV output depends on irradiance)", source: "IEC 60904 (general)" },
    { id: "r-thai-connection", title: "Thai connection process: MEA/PEA applications and the ERC rooftop PV programme (no battery-specific rule found)", source: "ERC rooftop PV page; PEA PPIM connection portal (search-level; ERC not reachable from the render environment)", url: "https://www.erc.or.th/th/rooftop-pv-system/" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-hybrid-components", text: "ระบบโซลาร์เซลล์แบบ Hybrid ทำงานร่วมกันทั้งแผงโซลาร์เซลล์ แบตเตอรี่ และไฟจากการไฟฟ้า โดยมีไฮบริดอินเวอร์เตอร์คอยจัดการพลังงาน", meaning: "A hybrid system combines PV, battery storage and the grid; the hybrid inverter and its control manage power flows.", referenceIds: ["r-hybrid-modes"], status: "needs-human-review" },
    { id: "c-vs-ongrid", text: "ต่างจากระบบ On-Grid ทั่วไปตรงที่ เราเพิ่มแบตเตอรี่ไว้เก็บพลังงานไว้ใช้ทีหลังได้", meaning: "A typical on-grid system has no battery; a hybrid system can add one to store energy for later use. (AC-coupled batteries exist; 'ทั่วไป' keeps it general.)", referenceIds: ["r-hybrid-modes", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-kw-kwh", text: "กิโลวัตต์ หรือ kW คือกำลังไฟฟ้า ส่วนกิโลวัตต์ชั่วโมง หรือ kWh คือปริมาณพลังงานไฟฟ้า", meaning: "kW is power; kWh is energy (power × time), e.g. the energy stored in a battery.", referenceIds: ["r-battery-datasheets"], status: "needs-human-review" },
    { id: "c-day-surplus", text: "ช่วงกลางวัน สมมติโซลาร์ผลิตไฟได้ 5 kW ขณะที่บ้านใช้ไฟเพียง 3 kW", meaning: "Illustrative instantaneous values (AC-equivalent kW).", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-charge-conditions", text: "ส่วนที่เหลืออีก 2 kW ก็นำไปชาร์จแบตเตอรี่ได้ ถ้าแบตเตอรี่ยังไม่เต็ม และตั้งค่าให้ชาร์จไว้", meaning: "In self-use mode PV supplies loads first and surplus charges the battery, if the battery is below its maximum SOC and charging is enabled; within the battery's charge power limit.", referenceIds: ["r-hybrid-modes"], status: "needs-human-review" },
    { id: "c-cloud-less-output", text: "พอแสงแดดอ่อนลง โซลาร์ก็ผลิตไฟได้น้อยลง", meaning: "PV output falls with lower irradiance.", referenceIds: ["r-iec-60904"], status: "needs-human-review" },
    { id: "c-battery-assists", text: "ถ้าตั้งค่าให้แบตเตอรี่ช่วยจ่ายไฟ และยังมีพลังงานพอ แบตเตอรี่ก็จะช่วยจ่ายไฟให้บ้านได้", meaning: "When PV is insufficient, the battery covers the shortfall in self-use mode, above the minimum SOC and within its discharge limit; behaviour depends on the configured mode.", referenceIds: ["r-hybrid-modes"], status: "needs-human-review" },
    { id: "c-night-discharge", text: "แบตเตอรี่จะจ่ายพลังงานที่เก็บไว้ผ่านอินเวอร์เตอร์ ให้เครื่องใช้ไฟฟ้าในบ้าน", meaning: "At night the battery discharges through the hybrid inverter to supply household loads (grid connected, self-use).", referenceIds: ["r-hybrid-modes"], status: "needs-human-review" },
    { id: "c-min-reserve", text: "เมื่อแบตเตอรี่ลดลงถึงระดับขั้นต่ำที่ตั้งไว้ ระบบจะหยุดหรือลดการจ่ายไฟจากแบตเตอรี่", meaning: "The battery stops discharging at the configured minimum SOC (manufacturer settings differ, e.g. SolaX 'Min SoC', Deye shutdown/low-battery %).", referenceIds: ["r-hybrid-modes", "r-zero-export-ct"], status: "needs-human-review" },
    { id: "c-grid-fallback", text: "แล้วใช้ไฟจากการไฟฟ้าแทน ถ้าไฟจากการไฟฟ้ายังใช้งานได้ตามปกติ", meaning: "With the grid available, loads not covered by PV or the battery are supplied by the grid (priority loads > battery > grid).", referenceIds: ["r-hybrid-modes", "r-zero-export-ct"], status: "needs-human-review" },
    { id: "c-backup-not-automatic", text: "ไฟสำรองตอนไฟดับ ต้องมีอุปกรณ์และการติดตั้งที่รองรับ · คำตอบขึ้นอยู่กับอุปกรณ์และการออกแบบระบบ", meaning: "Power during a grid outage needs a backup/EPS output, automatic grid isolation and loads on the backup circuit; a hybrid inverter alone does not guarantee backup (EP004).", referenceIds: ["r-backup-config", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-battery-example", text: "ตัวอย่าง: แบตเตอรี่ 10 kWh · ชาร์จ/จ่ายสูงสุด 5 kW · สำรองขั้นต่ำ 20%", meaning: "Educational example values (owner D2), not a product specification: 10 kWh nominal, SOC 20–100 % (8 kWh, ≈ 7.6 kWh delivered at 95 % discharge efficiency), 5 kW limits.", referenceIds: ["r-battery-datasheets", "r-bl-policy"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-12-01", note: "Stage 1 plan approved by the owner with decisions D1–D8. Claims await human verification." }] },
};

// Script order = play order (the timing layout sorts lines by `from`).
for (const sc of scenes) sc.dialogue.forEach((d, i, a) => { if (i > 0 && d.from <= a[i - 1].from) d.from = a[i - 1].from + 1; });

const out = path.join(root, "src/episodes/ep003-hybrid-basics.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines; SOC chain ${JSON.stringify(SOC)}`);
