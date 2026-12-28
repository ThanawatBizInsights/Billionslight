#!/usr/bin/env node
/**
 * EP006 house-first OPENING proposal (internal review episode, 2026-12-08 brief "House-First Visual Storytelling").
 * Scenes A–D (≈ 15 s) built only from approved assets + the generic house-first camera moves and world tags:
 *   A 0–3 s   full house + rooftop array, elevated three-quarter, morning light — narration starts at once (no logo intro)
 *   B 3–6 s   continuous move from the house down to the panels; rated 5 kWp + simulated "now" output on the roof
 *   C 6–10 s  architectural cutaway reveal: panels → inverter → battery → appliances, live V3 flows, values in place
 *   D 10–15 s front of the house → Sunny and Ton (house stays behind them) → straight into the explanation
 *
 *   node scripts/episodes/build-ep006-house-first.mjs
 *   node scripts/render.mjs Episode --episode=src/episodes/review/ep006-hf-opening.json --audio=mock --quality=draft
 *
 * Audio is free MOCK narration (placeholder voices at estimated length) — no ElevenLabs. Not published.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const day = (irr, houseKw, soc = 0.6) => ({
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5,
  householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc },
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });
const est = (speak) => Math.ceil((speak.replace(/\[[^\]]+\]/g, "").replace(/\s/g, "").length / 13) * 30);
const LONG = 3000;
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor, extra = {}) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor, ...extra });

/** The proposed opening lines (narrator A–C, Sunny D). text = captions, speak = voice. */
export const OPENING_LINES = [
  ["narr-o1", null, "บ้านหลังนี้ติดตั้งโซลาร์เซลล์ขนาด 5 kWp", "บ้านหลังนี้ ติดตั้งโซลาร์เซลล์ขนาด ห้ากิโลวัตต์พีก"],
  ["narr-o2", null, "แต่ทำไมพลังงานที่ผลิตได้ในแต่ละวัน ถึงมีหน่วยเป็น kWh?", "[curious] แต่ทำไม… พลังงานที่ผลิตได้ในแต่ละวัน ถึงมีหน่วยเป็นกิโลวัตต์ชั่วโมง?"],
  ["narr-o3", null, "แล้ว kW กับ kWh แตกต่างกันอย่างไร?", "แล้ว กิโลวัตต์ กับ กิโลวัตต์ชั่วโมง… แตกต่างกันอย่างไร?"],
  ["sunny-o1", "sunny", "วันนี้ซันนี่จะพาทุกคนไปหาคำตอบกันครับ!", "[cheerful] วันนี้ซันนี่จะพาทุกคน ไปหาคำตอบกันครับ!"],
];
const line = (i, from) => {
  const [id, castId, text, speak] = OPENING_LINES[i];
  return { id, ...(castId ? { castId } : {}), text, speak, from };
};
const HOUSE = [2, 3.4, 0.4]; // whole house incl. garage wing (x −5…9)
const ARRAY_TOP = [-0.9, 7.1, -1.0];

// A + B — one continuous exterior: aerial hold → move to the roof (no visible cut: matching framing at the switch)
const lA = line(0, 4);
const lB = line(1, lA.from + est(lA.speak) + 8);
const sAB = {
  id: "oA-house",
  title: "A/B House + rooftop (aerial → roof)",
  durationInFrames: lB.from + est(lB.speak) + 18,
  environment: { id: "modern-thai-house" },
  lighting: { preset: "bright-morning" },
  camera: {
    shots: [
      { from: 0, preset: "house-aerial", subject: HOUSE, params: { start: { distance: 40, height: 19, azimuth: 0.66 }, end: { distance: 36, height: 17, azimuth: 0.58 } }, labels: false },
      { from: 0, onLine: "narr-o2", offset: -6, preset: "aerial-to-roof", subject: HOUSE, subject2: "arrayCenter", params: { start: { distance: 36, height: 17, azimuth: 0.58 }, end: { distance: 14, height: 8.5, azimuth: 0.32 } }, labels: false },
    ],
  },
  // illustrative morning output ramps 2.8 → 3.4 kW while the meter is on screen (rated stays 5 kWp)
  electrical: [key(day(0.56, 1)), key(day(0.68, 1), { onLine: "narr-o2", transitionFrames: 80 })],
  energyFlow: { labels: false },
  dialogue: [lA, lB],
  overlays: [
    wtag("rated", "arrayCenter", "โซลาร์ {v}", { value: "pvRatedKw", style: "large", from: 10, untilLine: "narr-o2" }),
    wtag("now", ARRAY_TOP, "ขณะนี้ผลิตได้ {v} (จำลอง)", { value: "pvKw", style: "large", onLine: "narr-o2", offset: 6 }),
    wtag("rated2", ARRAY_TOP, "กำลังพิกัด 5 kWp", { onLine: "narr-o2", offset: 6, lift: 175, color: "solarDC" }),
    hook("q", "ผลิตได้วันละกี่ kWh?", [0.5, 0.06], { onLine: "narr-o2", offset: 30, layouts: { "16:9": { anchor: [0.8, 0.1] } } }),
  ],
  claimIds: ["c-kwp", "c-kwp-not-constant"],
};

// C — cutaway reveal of the system with live flows and in-place values
const lC = line(2, 8);
const sC = {
  id: "oC-cutaway",
  title: "C Cutaway reveal: panels → inverter → battery → appliances",
  durationInFrames: lC.from + est(lC.speak) + 40,
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"] } },
  lighting: { preset: "bright-morning" },
  camera: { shots: [{ from: 0, preset: "cutaway-reveal", subject: "inverter", subject2: [2.6, 1.2, 0.2], params: { start: { distance: 11, height: 6, azimuth: 0.39 }, end: { distance: 30, height: 15, azimuth: 0.39, fov: 31 } }, labels: false }] },
  electrical: [key(day(0.68, 1.2))],
  energyFlow: { labels: false },
  dialogue: [lC],
  overlays: [
    wtag("inv", "inverter", "อินเวอร์เตอร์ {v}", { value: "inverterKw", from: 6 }),
    wtag("bat", "battery", "แบตเตอรี่ 10 kWh", { color: "batteryDC", from: 34 }),
    wtag("house", "livingRoom", "บ้านใช้ไฟ {v}", { value: "houseKw", from: 48 }),
    hook("q2", "kW กับ kWh ต่างกันอย่างไร?", [0.5, 0.06], { onLine: "narr-o3", offset: 10 }),
  ],
  claimIds: ["c-units-differ"],
};

// D — front of the house → Sunny and Ton, house behind them
const lD = line(3, 30);
const sD = {
  id: "oD-characters",
  title: "D House front → Sunny + Ton",
  durationInFrames: lD.from + est(lD.speak) + 30,
  transitionIn: { type: "fade", durationInFrames: 8 },
  environment: { id: "modern-thai-house" },
  lighting: { preset: "bright-morning" },
  camera: { shots: [{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: [3.25, 1.1, 7.7], params: { end: { distance: 7, height: 0.9, azimuth: 0.08 } }, labels: false }] },
  // 16:9: landscape has no portrait distance boost — end further back so the house stays above Sunny and Ton
  formats: { "16:9": { camera: { shots: [{ from: 0, preset: "house-to-characters", subject: HOUSE, subject2: [3.25, 1.4, 7.7], params: { end: { distance: 9.5, height: 1.6, azimuth: 0.08, fov: 34 } }, labels: false }] } } },
  characters: [
    { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: 0.25 }], clips: [{ clip: "wave", from: 0, onLine: "sunny-o1", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-o1", offset: 50, durationInFrames: 60 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: [3.25, 1.2, 14] }] },
    { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.45 }], clips: [{ clip: "nod", from: 0, onLine: "sunny-o1", offset: 30, durationInFrames: 30 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
  ],
  electrical: [key(day(0.7, 1))],
  energyFlow: { labels: false },
  dialogue: [lD],
  overlays: [],
  claimIds: [],
};

/** The approved opening scenes A–D, reused by build-ep006.mjs (owner approval 2026-12-08). */
export const OPENING_SCENES = [sAB, sC, sD];

const ep = {
  schemaVersion: 1,
  id: "ep006-hf-opening",
  title: "EP006 house-first opening proposal (internal)",
  aspectRatio: "9:16",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  subtitles: { enabled: true, maxCharsPerLine: 26, maxLines: 2, speakerNames: false },
  audio: [{ id: "bed", kind: "music", asset: "music-bright-bed", from: 0, volume: 0.3, fadeInFrames: 10, fadeOutFrames: 30, duckUnderDialogue: true }],
  audioMix: { dialogueVolume: 1, duckTo: 0.25, duckRampFrames: 8 },
  branding: { showLogo: true },
  scenes: [sAB, sC, sD],
  references: [
    { id: "r-kwp-stc", title: "kWp = rated power at STC", source: "pv.de FAQ", url: "https://content.pv.de/en/photovoltaics/faq/definitions/what-does-the-unit-kilowatt-peak-kwp-mean/" },
    { id: "r-enel-rated", title: "Rated vs actual photovoltaic power", source: "Enel (utility)", url: "https://www.enel.it/en-us/blog/guide/potenza-nominale-effettiva-fotovoltaico" },
    { id: "r-bipm-si", title: "SI Brochure: watt = joule per second; kWh = 3.6 MJ", source: "BIPM", url: "https://www.bipm.org/en/si-brochure-9" },
  ],
  technicalClaims: [
    { id: "c-kwp", text: "แผงโซลาร์ระบุกำลังพิกัดเป็น kWp", meaning: "Rated DC power at STC.", referenceIds: ["r-kwp-stc"], status: "needs-human-review" },
    { id: "c-kwp-not-constant", text: "5 kWp ไม่ได้ผลิต 5 kW ตลอดเวลา (ค่าตัวอย่างจำลอง)", meaning: "Actual output varies.", referenceIds: ["r-enel-rated"], status: "needs-human-review" },
    { id: "c-units-differ", text: "kW ≠ kWh", meaning: "Power vs energy.", referenceIds: ["r-bipm-si"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-12-08", note: "House-first opening proposal (internal review, mock audio)." }] },
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
const out = path.join(root, "src/episodes/review/ep006-hf-opening.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const starts = [];
let t = 0;
for (const s of ep.scenes) { starts.push(t); t += s.durationInFrames; }
const chars = OPENING_LINES.reduce((n, l) => n + l[3].replace(/\[[^\]]+\]\s*/g, "").length, 0);
console.log(`wrote ${path.relative(root, out)} — ${ep.scenes.length} scenes, ${t} frames (${(t / 30).toFixed(1)} s, mock spacing); scene starts ${starts.map((f) => (f / 30).toFixed(1) + " s").join(", ")}; ~${chars} spoken chars`);
}
