#!/usr/bin/env node
/**
 * EP005 Stage 1 reference frames (internal review episode, not published): the planned story beats of
 * "Battery_Sizing" rendered with the EXISTING approved assets, overlays and rules engine — no EP005 engine
 * change yet. New components (scenario comparison, energy breakdown, capacity comparison) are shown as
 * HTML mock-ups in the dashboard until Stage 2.
 *   node scripts/episodes/build-ep005-reference.mjs
 *   node scripts/render-stills.mjs <plan>   (output is git-ignored)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const ESSENTIAL = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2, wiring: "essential" };
const WHOLE = { ...ESSENTIAL, wiring: "whole-house", overloadRecoveryFrames: 45 };
/** Night outage, no PV, no grid: the battery is the only source (the EP005 illustrative condition). */
const night = (houseKw, backupKw, soc, backup = ESSENTIAL) => ({
  inverterType: "hybrid", gridStatus: "outage", solarIrradiance: 0, pvRatedKw: 5, inverterRatedKw: 5,
  householdLoadKw: houseKw, backupLoadKw: backupKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc }, backup,
});
const key = (scenario) => [{ frame: 0, transitionFrames: 0, scenario }];
const CUT = (backupLoads) => ({ id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads, extraAppliances: ["router", "water-heater"], essentialBoard: true } });
const ESSENTIAL_LOADS = ["fridge", "light-living", "fan", "router"];
/** S04 opening angle differs from EP004's wide: lower, closer, from the garage side. */
const CUT_LOW = { frame: 0, position: [19.0, 19.5, 40.5], target: [2.6, -2.6, 0.5], fov: 31 };
const LABELS = { labels: true, pathScale: 1.8, labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], "inverter-backup": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6] } };
const GARAGE = { id: "garage-service-area", options: { system: "hybrid", battery: true } };
const scene = (id, extra) => ({ id, durationInFrames: 90, ...extra });
const tag = (id, text, anchor, style = "tag-large") => ({ id, kind: "label", style, text, from: 0, durationInFrames: 120, anchor });
const gauge = (text, anchor = [0.5, 0.74]) => ({ id: "gauge", kind: "battery-gauge", style: "compact", text, from: 0, durationInFrames: 120, anchor });
const clockBadge = (anchor = [0.5, 0.0]) => ({ id: "clock", kind: "clock-badge", from: 0, durationInFrames: 120, anchor });

const ep = {
  schemaVersion: 1,
  id: "ep005-reference",
  title: "EP005 reference frames (internal)",
  aspectRatio: "9:16",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    // S01 hook — garage at night, low angle up at the battery; Ton looks at it, Sunny beside him
    scene("r1-hook-garage-night", {
      environment: GARAGE,
      lighting: { preset: "night" },
      camera: { keyframes: [{ frame: 0, position: [2.6, 0.6, 2.4], target: [-0.6, 1.15, -2.7], fov: 56 }] },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [-0.55, 0, -0.95], rotationY: -2.8 }], clips: [{ clip: "scratch-head", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "curious" }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [0.55, 0, -0.35], rotationY: -1.2 }], clips: [{ clip: "explain", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
      electrical: key(night(1, 1, 1)),
      clock: [{ frame: 0, time: "18:00" }],
      energyFlow: { labels: false },
      overlays: [tag("hook", "แบตเตอรี่ 10 kWh\nใช้ไฟได้กี่ชั่วโมง?", [0.5, 0.08]), gauge("ระดับพลังงานแบตเตอรี่", [0.5, 0.78])],
    }),
    // S02 — kWh vs kW, Sunny points at the battery stack
    scene("r2-kwh-vs-kw", {
      environment: GARAGE,
      lighting: { preset: "evening" },
      camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.9, height: 0.3, azimuth: 0.05, fov: 54, orbit: 0 }, labels: false }] },
      characters: [{ castId: "sunny", keyframes: [{ frame: 0, position: [0.1, 0, -1.6], rotationY: -0.4 }], clips: [{ clip: "point", from: 0, durationInFrames: 120, params: { target: "inverter" } }], expression: [{ frame: 0, expression: "happy" }] }],
      electrical: key(night(1, 1, 1)),
      energyFlow: { labels: false },
      overlays: [{
        id: "units", kind: "summary-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.72],
        cards: [
          { title: "kWh", text: "ปริมาณพลังงาน (เก็บไว้ได้เท่าไร)", color: "batteryDC" },
          { title: "kW", text: "กำลังไฟฟ้าที่ใช้อยู่ตอนนี้", color: "inverterAC" },
        ],
      }],
    }),
    // S03 — why 10 kWh is not always 10 kWh: worked calculation (existing runtime card, 1 kW example)
    scene("r3-usable-energy", {
      environment: GARAGE,
      lighting: { preset: "night" },
      camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 5.2, height: 0.45, azimuth: -0.25, fov: 52, orbit: 0 }, labels: false }] },
      electrical: key(night(1, 1, 1)),
      clock: [{ frame: 0, time: "18:00" }],
      energyFlow: { labels: false },
      overlays: [{ id: "calc", kind: "runtime-card", text: "แบตเตอรี่ 10 kWh ใช้ได้จริงเท่าไร? (ตัวอย่าง)", from: 0, durationInFrames: 120, anchor: [0.5, 0.1] }, gauge("ตั้งค่าสำรองขั้นต่ำ 20%", [0.5, 0.76])],
    }),
    // S04 — scenario A (essential loads, 0.5 kW) in the cutaway at night
    scene("r4-scenario-a", {
      environment: CUT(ESSENTIAL_LOADS),
      lighting: { preset: "night" },
      camera: { keyframes: [CUT_LOW] },
      electrical: key(night(0.5, 0.5, 1)),
      clock: [{ frame: 0, time: "18:00" }],
      energyFlow: LABELS,
      overlays: [
        tag("scn", "สถานการณ์ A · ใช้ไฟเฉลี่ย 0.5 kW", [0.5, 0.0], "tag"),
        { id: "cards", kind: "power-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.64], items: [{ label: "ตู้เย็น (เฉลี่ย)", kw: 0.2 }, { label: "ไฟบางดวง", kw: 0.2 }, { label: "พัดลม + Wi-Fi", kw: 0.1 }] },
      ],
    }),
    // S04 — scenario C (2 kW incl. air conditioner), whole-house example, same battery
    scene("r5-scenario-c", {
      environment: CUT(ESSENTIAL_LOADS),
      lighting: { preset: "night" },
      camera: { keyframes: [CUT_LOW] },
      electrical: key(night(2, 2, 1, WHOLE)),
      clock: [{ frame: 0, time: "18:00" }],
      energyFlow: LABELS,
      overlays: [
        tag("scn", "สถานการณ์ C · ใช้ไฟเฉลี่ย 2 kW", [0.5, 0.0], "tag"),
        { id: "cards", kind: "power-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.64], items: [{ label: "เครื่องใช้ไฟฟ้าจำเป็น", kw: 0.5 }, { label: "แอร์", kw: 1.2 }, { label: "ทีวี + อื่น ๆ", kw: 0.3 }] },
      ],
    }),
    // S05 — Ton asks how to calculate; two-character in the living room on backup at night
    scene("r6-how-to-calc", {
      environment: { id: "living-room", states: [{ frame: 0, values: { tv: 0, power: 1, lights: 1 }, transitionFrames: 0 }] },
      lighting: { preset: "evening" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } }] },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 120, blendFrames: 1, params: { seatHeight: 0.56 } }, { clip: "scratch-head", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }], clips: [{ clip: "explain", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
      electrical: key(night(1, 1, 1)),
      overlays: [tag("formula", "ชั่วโมงโดยประมาณ =\nพลังงานที่จ่ายได้ (kWh) ÷ กำลังไฟเฉลี่ย (kW)", [0.5, 0.06]), tag("ex", "7.6 kWh ÷ 1 kW = 7.6 ชม. ≈ 7 ชม. 36 นาที", [0.5, 0.2], "tag")],
    }),
    // S06 — capacity vs output limit: 6 kW requested vs 5 kW maximum output (EP004 components, new angle)
    scene("r7-output-limit", {
      environment: { id: "living-room", states: [{ frame: 0, values: { tv: 1, power: 1, lights: 1, ac: 1 }, transitionFrames: 0 }] },
      lighting: { preset: "evening" },
      camera: { shots: [{ from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.45, relative: true } }] },
      characters: [{ castId: "ton", keyframes: [{ frame: 0, position: [2.15, 0, -0.7], rotationY: -1.1 }], clips: [{ clip: "operate-switch", from: 0, durationInFrames: 120, params: { target: "airConditioner" } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: "airConditioner" }] }],
      electrical: key(night(6, 1, 0.9, WHOLE)),
      overlays: [
        tag("example", "ตัวอย่าง · จ่ายไฟได้สูงสุด 5 kW", [0.5, 0.02], "tag"),
        { id: "cards", kind: "power-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.12], items: [{ label: "เครื่องใช้ไฟฟ้าจำเป็น", kw: 1 }, { label: "แอร์", kw: 1.5 }, { label: "เครื่องทำน้ำอุ่น", kw: 3.5 }] },
        { id: "cap", kind: "backup-capacity", from: 0, durationInFrames: 120, anchor: [0.5, 0.4] },
      ],
    }),
    // S07 — choosing a size: Sunny beside the battery stack, three capacity options (mock-up tags)
    scene("r8-choose-size", {
      environment: GARAGE,
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.6, 0.9, -2.6], params: { distance: 4.9, height: 0.6, azimuth: 0.35, fov: 52, orbit: 0 }, labels: false }] },
      characters: [{ castId: "sunny", keyframes: [{ frame: 0, position: [0.55, 0, -1.2], rotationY: -0.5 }], clips: [{ clip: "explain", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }] }],
      electrical: key({ ...night(1, 1, 1), gridStatus: "connected", solarIrradiance: 0.6 }),
      energyFlow: { labels: false },
      overlays: [
        tag("q", "ต้องการไฟสำรองกี่ชั่วโมง?", [0.5, 0.05]),
        tag("o5", "5 kWh → 3 ชม. 48 นาที", [0.5, 0.66], "tag"),
        tag("o10", "10 kWh → 7 ชม. 36 นาที", [0.5, 0.72], "tag"),
        tag("o15", "15 kWh → 11 ชม. 24 นาที", [0.5, 0.78], "tag"),
      ],
    }),
    // S08 — summary cards, daytime exterior, both characters
    scene("r9-summary", {
      environment: { id: "modern-thai-house" },
      lighting: { preset: "golden-hour" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } }] },
      characters: [
        { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }], clips: [{ clip: "thumbs-up", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
        { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }], clips: [{ clip: "nod", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
      ],
      electrical: key({ ...night(1, 1, 0.8), gridStatus: "connected", solarIrradiance: 0.5 }),
      energyFlow: { labels: false },
      overlays: [{
        id: "summary", kind: "summary-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.04],
        cards: [
          { title: "ความจุแบตเตอรี่", text: "kWh · พลังงานที่เก็บได้", color: "batteryDC" },
          { title: "กำลังไฟฟ้าที่ใช้", text: "kW · ใช้ไฟมากแค่ไหน", color: "inverterAC" },
          { title: "พลังงานที่ใช้ได้จริง", text: "หักสำรองขั้นต่ำและการสูญเสีย", color: "solarDC" },
          { title: "ต้องการสำรองนานเท่าไร", text: "ชั่วโมงที่ต้องการ", color: "householdLoad" },
        ],
      }],
    }),
  ],
};
const out = path.join(root, "src/episodes/review/ep005-reference.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
