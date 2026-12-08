#!/usr/bin/env node
/**
 * EP002 — โซลาร์เซลล์ On-Grid ทำงานอย่างไร? (ep002-ongrid-basics)
 * Builds src/episodes/ep002-ongrid-basics.episode.json from the owner-approved Stage 1 plan
 * (2026-11-30): tightened script + two accuracy edits, cloud-cover look for S05, Sunny and
 * Ton carry the story (Lumi/Nutty only in the branded outro end card).
 *
 *   node scripts/episodes/build-ep002.mjs
 *
 * Every energy flow and every kW value is DERIVED by the rules engine from the electrical
 * keyframes below (grid-tied, no battery). Timing follows the generated audio: state
 * changes, lighting, overlays and camera cuts are anchored to dialogue lines (onLine).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- electrical
/** Grid-tied on-grid system, PV 5 kW, inverter 5 kW, no battery. pv = available kW (irradiance × 5). */
const onGrid = (pvAvailable, loadKw, exportPermitted = false) => ({
  inverterType: "grid-tied",
  gridStatus: "connected",
  solarIrradiance: pvAvailable / 5,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: loadKw,
  backupLoadKw: 0,
  exportPermitted,
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

// ------------------------------------------------------------------- dialogue
const line = (id, castId, text, speak, from = 0, extra = {}) => ({ id, ...(castId ? { castId } : {}), text, speak, from, ...extra });

// ------------------------------------------------------------------ cameras
// 9:16 revision (owner, 2026-12-01): "ไฟฟ้าจากอินเวอร์เตอร์" on its AC cable beside the garage,
// not behind the energy-balance panel (the environment default projects into the panel)
const CUTAWAY_LABELS_9x16 = { labelAnchors: { "inverter-house": [6.4, 1.9, -2.8] } };
const CUT_WIDE = { frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, -2.2, 0.5], fov: 30 };
const CUT_WIDE_16x9 = { frame: 0, position: [15.2, 16.8, 31.5], target: [2.2, 1.6, 0.2], fov: 30 };

const balancePanel = (id, rows, extra = {}) => ({
  id,
  kind: "energy-balance",
  rows,
  text: "ตัวอย่างเพื่อความเข้าใจ · กำลังไฟขณะนั้น",
  from: 0,
  durationInFrames: 1200,
  anchor: [0.5, 0.63],
  layouts: { "16:9": { anchor: [0.12, 0.74] } },
  ...extra,
});

const scenes = [
  // S01 — opening hook
  {
    id: "s01-hook",
    title: "S01 Opening hook — Ton asks, Sunny points to the roof",
    durationInFrames: 240,
    environment: { id: "modern-thai-house" },
    lighting: { preset: "bright-morning" },
    camera: {
      shots: [
        { from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } },
        { from: 0, onLine: "sunny-01", preset: "establishing-wide", subject: "roofLookTarget", params: { distance: 15, height: 4 } },
      ],
    },
    characters: [
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [1.6, 0, 8.6], rotationY: 0.35 }],
        clips: [{ clip: "look-upward", from: 0, durationInFrames: 70 }, { clip: "nod", from: 0, onLine: "sunny-01", offset: 30, durationInFrames: 24 }],
        expression: [{ frame: 0, expression: "curious" }, { frame: 0, onLine: "sunny-01", offset: 20, expression: "happy" }],
      },
      {
        castId: "sunny",
        keyframes: [
          { frame: 0, position: [5.2, 0, 9.4], rotationY: -1.3 },
          { frame: 50, position: [2.9, 0, 8.9], rotationY: -0.7 },
        ],
        faceMovement: true,
        clips: [{ clip: "point", from: 0, onLine: "sunny-01", offset: 6, durationInFrames: 60, params: { target: "arrayCenter" } }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
    ],
    electrical: [key(onGrid(4.5, 2))],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid"] },
    dialogue: [
      line("ton-01", "ton", "ซันนี่… แผงบนหลังคา เปลี่ยนแสงแดดให้เป็นไฟในบ้านได้ยังไงเหรอ?", "[curious] ซันนี่… แผงบนหลังคา เปลี่ยนแสงแดดให้เป็นไฟในบ้านได้ยังไงเหรอ?", 30),
      line("sunny-01", "sunny", "เดี๋ยวผมพาไปดู ตั้งแต่แสงแดด จนถึงเครื่องใช้ไฟฟ้าในบ้านเลยครับ!", "[cheerful] เดี๋ยวผมพาไปดู ตั้งแต่แสงแดด… จนถึงเครื่องใช้ไฟฟ้าในบ้านเลยครับ!"),
    ],
    overlays: [{ id: "title", kind: "title", text: "โซลาร์เซลล์ On-Grid ทำงานอย่างไร?\nจากแสงแดด สู่ไฟฟ้าในบ้าน", from: 0, durationInFrames: 105, anchor: [0.5, 0.06], style: "compact" }],
    audio: [{ id: "pop", kind: "sfx", asset: "sfx-pop", from: 2, volume: 0.35, duckUnderDialogue: false }],
  },
  // S02 — panels make DC
  {
    id: "s02-pv-dc",
    title: "S02 Solar panels generate DC",
    durationInFrames: 300,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: { id: "modern-thai-house" },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "rooftop-aerial", subject: "arrayCenter" },
        { from: 0, onLine: "sunny-02", preset: "establishing-wide", subject: "garageDoor", params: { distance: 17, height: 7 } },
      ],
    },
    electrical: [key(onGrid(3, 3))],
    energyFlow: { labels: true, pathScale: 1.6, hidden: ["grid"], labelText: { "pv-inverter": "ไฟฟ้ากระแสตรง DC" } },
    dialogue: [
      line("narr-01", null, "เมื่อแสงแดดตกกระทบแผงโซลาร์เซลล์ แผงจะเปลี่ยนพลังงานแสง เป็นไฟฟ้ากระแสตรง หรือ DC", "[warmly] เมื่อแสงแดดตกกระทบแผงโซลาร์เซลล์… แผงจะเปลี่ยนพลังงานแสง เป็นไฟฟ้ากระแสตรง หรือ ดีซี", 15),
      line("sunny-02", "sunny", "แต่ไฟแบบนี้ ยังไม่ใช่ไฟที่เครื่องใช้ไฟฟ้าในบ้านต้องการครับ", "[cheerful] แต่ไฟแบบนี้… ยังไม่ใช่ไฟที่เครื่องใช้ไฟฟ้าในบ้านต้องการครับ"),
    ],
    overlays: [{ id: "pv-label", kind: "label", style: "solar", text: "แผงโซลาร์เซลล์", from: 0, onLine: "narr-01", offset: 10, durationInFrames: 150, anchor: [0.5, 0.2] }],
    claimIds: ["c-pv-dc"],
  },
  // S03 — inverter DC → AC
  {
    id: "s03-inverter",
    title: "S03 The inverter converts DC to AC",
    durationInFrames: 300,
    environment: { id: "garage-service-area", options: { system: "on-grid" } },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "equipment-close-up", subject: "inverter", params: { distance: 3.4 } },
        // Sunny close-up: no flow labels (they would sit over the character)
        { from: 0, onLine: "sunny-03", preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.25, relative: true }, labels: false },
      ],
    },
    characters: [
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [0.3, 0, -1.4], rotationY: 0.45 }],
        clips: [{ clip: "point", from: 0, onLine: "sunny-03", offset: 4, durationInFrames: 55, params: { target: "inverter" } }],
        expression: [{ frame: 0, expression: "happy" }],
      },
    ],
    electrical: [key(onGrid(3, 3))],
    energyFlow: { labels: true, labelText: { "pv-inverter": "ไฟฟ้ากระแสตรง DC", "inverter-house": "ไฟฟ้ากระแสสลับ AC" } },
    // 9:16 revision (owner, 2026-12-01): the AC label sits on the visible cable below the inverter
    // (the cable midpoint is outside the vertical frame)
    formats: { "9:16": { labelAnchors: { "inverter-house": [-1.2, 1.17, -2.8] } } },
    dialogue: [
      line("narr-02", null, "อินเวอร์เตอร์จะแปลงเป็นไฟฟ้ากระแสสลับ หรือ AC ให้สอดคล้องกับระบบไฟของการไฟฟ้า", "[warmly] อินเวอร์เตอร์จะแปลงเป็นไฟฟ้ากระแสสลับ หรือ เอซี… ให้สอดคล้องกับระบบไฟของการไฟฟ้า", 10),
      line("sunny-03", "sunny", "แค่นี้ ไฟจากแสงแดดก็ใช้กับเครื่องใช้ไฟฟ้าในบ้านได้แล้วครับ!", "[excited] แค่นี้… ไฟจากแสงแดด ก็ใช้กับเครื่องใช้ไฟฟ้าในบ้านได้แล้วครับ!"),
    ],
    overlays: [{ id: "inv-tag", kind: "label", style: "tag", text: "อินเวอร์เตอร์ · DC → AC", from: 0, onLine: "narr-02", offset: 6, durationInFrames: 170, anchor: [0.5, 0.55], layouts: { "16:9": { anchor: [0.72, 0.42] } } }],
    claimIds: ["c-inverter-ac"],
  },
  // S04 — balanced 3 = 3
  {
    id: "s04-balanced",
    title: "S04 Solar powers the house (3 kW = 3 kW)",
    durationInFrames: 420,
    transitionIn: { type: "dip-to-navy", durationInFrames: 14 },
    environment: { id: "energy-cutaway-house", options: { system: "on-grid" } },
    lighting: { preset: "midday-sun" },
    camera: { keyframes: [{ frame: 0, position: [6.5, 7.5, 21], target: [-0.6, 2.2, -1.2], fov: 32 }, { frame: 110, position: CUT_WIDE.position, target: CUT_WIDE.target, fov: CUT_WIDE.fov, easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": { camera: { keyframes: [{ frame: 0, position: [6.5, 6.5, 17], target: [-0.6, 2.2, -1.2], fov: 32 }, { ...CUT_WIDE_16x9, frame: 110, easing: "easeInOut" }] } } },
    electrical: [key(onGrid(3, 3))],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("narr-03", null, "สมมติบ้านใช้ไฟ 3 kW และโซลาร์ผลิตได้พอดี 3 kW ตอนนั้นบ้านแทบไม่ต้องใช้ไฟจากการไฟฟ้าเลย", "[warmly] สมมติบ้านใช้ไฟ สามกิโลวัตต์… และโซลาร์ผลิตได้พอดี สามกิโลวัตต์… ตอนนั้นบ้านแทบไม่ต้องใช้ไฟจากการไฟฟ้าเลย", 20),
      line("ton-02", "ton", "แบบนี้ก็ช่วยลดค่าไฟได้ใช่ไหม?", "[curious] แบบนี้ก็ช่วยลดค่าไฟได้ใช่ไหม?"),
      line("sunny-04", "sunny", "ใช่ครับ! ใช้ไฟจากแสงแดดได้มาก ก็ซื้อไฟจากการไฟฟ้าน้อยลงครับ", "[cheerful] ใช่ครับ! ใช้ไฟจากแสงแดดได้มาก… ก็ซื้อไฟจากการไฟฟ้าน้อยลงครับ"),
    ],
    overlays: [balancePanel("balance", ["solar", "house", "grid"], { onLine: "narr-03" })],
    claimIds: ["c-balance", "c-bill"],
  },
  // S05 — cloud cover, grid supplements 2 kW (NOT an outage)
  {
    id: "s05-cloud-import",
    title: "S05 Cloud cover — less solar, the grid supplies the rest (not an outage)",
    durationInFrames: 420,
    environment: { id: "energy-cutaway-house", options: { system: "on-grid" } },
    lighting: { preset: "midday-sun", transitions: [{ frame: 0, onLine: "narr-04", offset: 0, preset: "cloud-cover", transitionFrames: 40 }] },
    camera: { keyframes: [CUT_WIDE] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": { camera: { keyframes: [CUT_WIDE_16x9] } } },
    electrical: [key(onGrid(3, 3)), key(onGrid(1, 3), { onLine: "narr-04", offset: 15, transitionFrames: 40 })],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("narr-04", null, "แต่ถ้ามีเมฆบัง แสงแดดอ่อนลง โซลาร์ก็จะผลิตไฟได้น้อยลง", "[warmly] แต่ถ้ามีเมฆบัง… แสงแดดอ่อนลง… โซลาร์ก็จะผลิตไฟได้น้อยลง", 10),
      line("sunny-05", "sunny", "ผลิตได้ 1 kW แต่บ้านใช้ 3 kW ไฟจากการไฟฟ้าจะเสริมอีก 2 kW เองครับ", "[cheerful] ผลิตได้ หนึ่งกิโลวัตต์… แต่บ้านใช้ สามกิโลวัตต์… ไฟจากการไฟฟ้าจะเสริมอีก สองกิโลวัตต์ เองครับ"),
      line("ton-03", "ton", "เครื่องใช้ไฟฟ้าก็ยังทำงานปกติสินะ!", "[pleased] เครื่องใช้ไฟฟ้าก็ยังทำงานปกติสินะ!"),
    ],
    overlays: [
      balancePanel("balance", ["solar", "house", "grid"]),
      { id: "not-outage", kind: "label", style: "tag", text: "เมฆบัง ≠ ไฟดับ · การไฟฟ้ายังจ่ายไฟตามปกติ", from: 0, onLine: "sunny-05", offset: 30, durationInFrames: 240, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.0] } } },
    ],
    claimIds: ["c-cloud-less-output", "c-grid-supplement", "c-cloud-not-outage"],
  },
  // S06 — export (permitted) vs zero export
  {
    id: "s06-export",
    title: "S06 More solar than the house uses — Export vs Zero Export",
    durationInFrames: 450,
    environment: { id: "energy-cutaway-house", options: { system: "on-grid" } },
    lighting: { preset: "cloud-cover", transitions: [{ frame: 0, onLine: "narr-05", offset: 0, preset: "midday-sun", transitionFrames: 36 }] },
    camera: { keyframes: [CUT_WIDE] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": { camera: { keyframes: [CUT_WIDE_16x9] } } },
    electrical: [
      key(onGrid(1, 3)),
      key(onGrid(5, 3, true), { onLine: "narr-05", offset: 10, transitionFrames: 36 }),
      key(onGrid(5, 3, false), { onLine: "sunny-07", offset: 0, transitionFrames: 24 }),
    ],
    energyFlow: { labels: true, pathScale: 1.8 },
    dialogue: [
      line("narr-05", null, "แล้วถ้าโซลาร์ผลิตได้มากกว่าที่บ้านใช้ล่ะ?", "[curious] แล้วถ้าโซลาร์ผลิตได้มากกว่าที่บ้านใช้ล่ะ?", 10),
      line("sunny-06", "sunny", "ถ้าได้รับอนุญาตให้ส่งไฟเข้าระบบ ไฟส่วนเกินก็ส่งออกไปได้", "[cheerful] ถ้าได้รับอนุญาตให้ส่งไฟเข้าระบบ… ไฟส่วนเกินก็ส่งออกไปได้"),
      line("sunny-07", "sunny", "แต่ถ้าเป็นระบบ Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ให้ไฟไหลออกครับ", "แต่ถ้าเป็นระบบ ซีโร่เอ็กซ์ปอร์ต… อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ให้ไฟไหลออกครับ"),
    ],
    overlays: [
      balancePanel("balance-a", ["solar", "house", "grid"], { onLine: "narr-05", untilLine: "sunny-07" }),
      { id: "card-a", kind: "label", style: "tag", text: "Export: ส่งไฟเข้าระบบตามเงื่อนไขที่ได้รับอนุญาต", from: 0, onLine: "sunny-06", untilLine: "sunny-07", durationInFrames: 300, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.0] } } },
      balancePanel("balance-b", ["solarAvailable", "solarActual", "house", "grid"], { onLine: "sunny-07" }),
      { id: "card-b", kind: "label", style: "tag", text: "Zero Export: ควบคุมไม่ให้ส่งไฟออก", from: 0, onLine: "sunny-07", durationInFrames: 300, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.0] } } },
    ],
    claimIds: ["c-export-permission", "c-zero-export"],
  },
  // S07 — summary + teaser
  {
    id: "s07-summary",
    title: "S07 Summary — on-grid works with the grid, no battery needed; next: hybrid",
    durationInFrames: 400,
    transitionIn: { type: "dip-to-navy", durationInFrames: 14 },
    environment: { id: "modern-thai-house" },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } },
        { from: 0, onLine: "sunny-09", preset: "establishing-wide", subject: "frontDoor", params: { distance: 20, height: 6 } },
      ],
    },
    characters: [
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }],
        clips: [
          { clip: "explain", from: 0, onLine: "sunny-08", durationInFrames: 90 },
          { clip: "thumbs-up", from: 0, onLine: "sunny-09", offset: 8, durationInFrames: 45 },
        ],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }],
        clips: [
          { clip: "think", from: 0, onLine: "ton-04", durationInFrames: 60 },
          { clip: "nod", from: 0, onLine: "sunny-09", offset: 20, durationInFrames: 24 },
        ],
        expression: [{ frame: 0, expression: "listening" }, { frame: 0, onLine: "ton-04", expression: "curious" }, { frame: 0, onLine: "sunny-09", offset: 10, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "sunny" } }],
      },
    ],
    electrical: [key(onGrid(2, 3))],
    energyFlow: { pathScale: 1.6 },
    dialogue: [
      line("sunny-08", "sunny", "ระบบ On-Grid ใช้ไฟจากแสงแดดร่วมกับไฟจากการไฟฟ้า โดยไม่ต้องมีแบตเตอรี่ครับ", "[warmly] ระบบออนกริด… ใช้ไฟจากแสงแดด ร่วมกับไฟจากการไฟฟ้า โดยไม่ต้องมีแบตเตอรี่ครับ", 15),
      line("ton-04", "ton", "แล้วถ้าอยากเก็บไฟไว้ใช้ตอนกลางคืนล่ะ?", "[curious] แล้วถ้าอยากเก็บไฟไว้ใช้ตอนกลางคืนล่ะ?"),
      line("sunny-09", "sunny", "ตอนหน้า ไปรู้จักระบบ Hybrid กับแบตเตอรี่กันครับ!", "[excited] ตอนหน้า… ไปรู้จักระบบไฮบริด กับแบตเตอรี่กันครับ!"),
    ],
    claimIds: ["c-no-battery"],
  },
];

const episode = {
  schemaVersion: 1,
  id: "ep002-ongrid-basics",
  title: "โซลาร์เซลล์ On-Grid ทำงานอย่างไร?",
  topic: "How an on-grid (grid-tied) solar system works in normal conditions: PV makes DC, the inverter converts to grid-synchronised AC, solar reduces grid import, the grid supplies the shortfall (cloud cover is not an outage), export only when permitted, zero export curtails output, no battery needed. Simplified lossless illustration; instantaneous kW; not installation or wiring instructions.",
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
    { id: "r-iec-60904", title: "IEC 60904 series — Photovoltaic devices (measurement of current–voltage characteristics; PV cells and modules produce direct current)", source: "IEC 60904 (general)" },
    { id: "r-iec-61727", title: "IEC 61727:2004 — Photovoltaic (PV) systems: characteristics of the utility interface", source: "IEC 61727:2004" },
    { id: "r-ieee-1547", title: "IEEE 1547-2018 — Interconnection and interoperability of distributed energy resources with electric power systems", source: "IEEE Std 1547-2018" },
    { id: "r-export-limit", title: "Grid-tied inverter export power limitation (zero export) — inverter output is reduced using a meter/CT at the grid connection", source: "Manufacturers' installation manuals for grid-tied inverters with export limitation (general; no specific product)", notes: "Kept general, like EP001's hybrid reference." },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-pv-dc", text: "แผงจะเปลี่ยนพลังงานแสง เป็นไฟฟ้ากระแสตรง หรือ DC", meaning: "PV modules convert light into direct-current electricity.", referenceIds: ["r-iec-60904"], status: "needs-human-review" },
    { id: "c-inverter-ac", text: "อินเวอร์เตอร์จะแปลงเป็นไฟฟ้ากระแสสลับ หรือ AC ให้สอดคล้องกับระบบไฟของการไฟฟ้า", meaning: "A grid-tied inverter converts DC to AC synchronised with the utility grid.", referenceIds: ["r-iec-61727", "r-ieee-1547"], status: "needs-human-review" },
    { id: "c-balance", text: "สมมติบ้านใช้ไฟ 3 kW และโซลาร์ผลิตได้พอดี 3 kW ตอนนั้นบ้านแทบไม่ต้องใช้ไฟจากการไฟฟ้าเลย", meaning: "Instantaneous power balance: when PV output equals the load, grid import is (near) zero. Simplified, lossless, instantaneous kW.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-bill", text: "ใช้ไฟจากแสงแดดได้มาก ก็ซื้อไฟจากการไฟฟ้าน้อยลง", meaning: "Using more of your own solar electricity means buying less energy (kWh) from the utility over time. No savings figure is claimed.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-cloud-less-output", text: "ถ้ามีเมฆบัง แสงแดดอ่อนลง โซลาร์ก็จะผลิตไฟได้น้อยลง", meaning: "PV output falls with lower irradiance (cloud cover).", referenceIds: ["r-iec-60904"], status: "needs-human-review" },
    { id: "c-grid-supplement", text: "ผลิตได้ 1 kW แต่บ้านใช้ 3 kW ไฟจากการไฟฟ้าจะเสริมอีก 2 kW", meaning: "With the grid connected, the grid automatically supplies the difference between load and PV output (instantaneous, lossless illustration).", referenceIds: ["r-ieee-1547", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-cloud-not-outage", text: "เมฆบัง ≠ ไฟดับ · การไฟฟ้ายังจ่ายไฟตามปกติ", meaning: "Reduced PV output under cloud is not a grid outage: the grid stays connected and the on-grid system keeps operating; only a grid outage triggers the anti-islanding shutdown shown in EP001.", referenceIds: ["r-ieee-1547", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-export-permission", text: "ถ้าได้รับอนุญาตให้ส่งไฟเข้าระบบ ไฟส่วนเกินก็ส่งออกไปได้", meaning: "Surplus PV power can be exported only where export is permitted/approved. No income is implied; selling requires the applicable approvals and agreements.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-zero-export", text: "ถ้าเป็นระบบ Zero Export อินเวอร์เตอร์จะลดกำลังผลิตลง ไม่ให้ไฟไหลออก", meaning: "With export limitation (zero export), the inverter curtails its output to about the household load so that (almost) no power flows to the grid.", referenceIds: ["r-export-limit"], status: "needs-human-review" },
    { id: "c-no-battery", text: "ระบบ On-Grid ใช้ไฟจากแสงแดดร่วมกับไฟจากการไฟฟ้า โดยไม่ต้องมีแบตเตอรี่", meaning: "An on-grid system works together with the utility grid and does not require a battery (it does not supply power during outages — EP001).", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-11-30", note: "Stage 1 plan approved by the owner (script, accuracy edits, cloud-cover look). Claims await human verification." }] },
};

// Script order = play order: the timing layout sorts lines by `from` and pushes each line after the
// previous one has finished, so later lines only need a larger `from` than the line before.
for (const sc of scenes) sc.dialogue.forEach((d, i, a) => { if (i > 0 && d.from <= a[i - 1].from) d.from = a[i - 1].from + 1; });

const out = path.join(root, "src/episodes/ep002-ongrid-basics.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines`);
