#!/usr/bin/env node
/**
 * EP006 Stage 1 reference frames (internal review episode, not published): the planned story beats of
 * "Power_vs_Energy" rendered with the EXISTING approved assets, overlays and rules engine — no EP006 engine
 * change yet. New components (power meter, energy counter, power-vs-time graph, equal-energy comparison,
 * illustrative bill, solar profile) are HTML mock-ups in the dashboard until Stage 2.
 *   node scripts/episodes/build-ep006-reference.mjs
 *   node scripts/render-stills.mjs renders/ep006-reference/stills-plan.json   (output is git-ignored)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** Daytime, grid connected, hybrid example system (5 kWp, 5 kW inverter, 10 kWh battery). Export disabled. */
const day = (irr, houseKw, soc = 0.6) => ({
  inverterType: "hybrid", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5,
  householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc },
});
const key = (scenario) => [{ frame: 0, transitionFrames: 0, scenario }];
const scene = (id, extra) => ({ id, durationInFrames: 90, ...extra });
const tag = (id, text, anchor, style = "tag-large") => ({ id, kind: "label", style, text, from: 0, durationInFrames: 120, anchor });
const clockBadge = (text, anchor = [0.5, 0.0]) => ({ id: "clock", kind: "clock-badge", text, from: 0, durationInFrames: 120, anchor });
const steps = (id, text, items, anchor) => ({ id, kind: "calc-steps", text, from: 0, durationInFrames: 120, anchor, steps: items.map(([label, t]) => ({ label, text: t, from: 0 })) });
const LIVING = (values) => ({ id: "living-room", states: [{ frame: 0, values, transitionFrames: 0 }] });
const CUT = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, extraAppliances: ["water-heater"] } };
const CUT_WIDE = { frame: 0, position: [19.0, 19.5, 40.5], target: [2.6, -2.6, 0.5], fov: 31 };

const ep = {
  schemaVersion: 1,
  id: "ep006-reference",
  title: "EP006 reference frames (internal)",
  aspectRatio: "9:16",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    // S01 hook — living room, Ton with the bill + quotation, Sunny explains; "kW ≠ kWh" + three unit cards
    scene("r1-hook", {
      environment: LIVING({ tv: 0, power: 1, lights: 0 }),
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } }] },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 120, blendFrames: 1, params: { seatHeight: 0.56 } }, { clip: "scratch-head", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }], clips: [{ clip: "explain", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
      electrical: key(day(0.9, 1)),
      overlays: [
        tag("hook", "kW ≠ kWh", [0.5, 0.05]),
        { id: "units", kind: "summary-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.7], cards: [
          { title: "แผงโซลาร์", text: "5 kWp", color: "solarDC" },
          { title: "แบตเตอรี่", text: "10 kWh", color: "batteryDC" },
          { title: "บิลค่าไฟ", text: "240 หน่วย (kWh)", color: "householdLoad" },
        ] },
      ],
    }),
    // S02 — kW: appliances in the cutaway house, illustrative operating power in W → kW
    scene("r2-kw", {
      environment: CUT,
      lighting: { preset: "midday-sun" },
      camera: { keyframes: [CUT_WIDE] },
      electrical: key(day(0.9, 4.56)),
      energyFlow: { labels: false },
      overlays: [
        tag("t", "kW = กำลังไฟฟ้า ณ ขณะนั้น\n1 kW = 1,000 W", [0.5, 0.04]),
        { id: "cards", kind: "power-cards", unit: "W", from: 0, durationInFrames: 120, anchor: [0.5, 0.66], items: [{ label: "หลอด LED", kw: 0.01 }, { label: "พัดลม", kw: 0.05 }, { label: "แอร์", kw: 1 }, { label: "เครื่องทำน้ำอุ่น", kw: 3.5 }] },
      ],
    }),
    // S03 — kWh: Ton switches on the 1 kW air conditioner; simulated clock + the core equation
    scene("r3-kwh", {
      environment: LIVING({ tv: 0, power: 1, lights: 0, ac: 1 }),
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.45, relative: true } }] },
      characters: [{ castId: "ton", keyframes: [{ frame: 0, position: [2.15, 0, -0.7], rotationY: -1.1 }], clips: [{ clip: "operate-switch", from: 0, durationInFrames: 120, params: { target: "airConditioner" } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: "airConditioner" }] }],
      electrical: key(day(0.9, 1)),
      clock: [{ frame: 0, time: "13:00" }],
      overlays: [clockBadge("เวลาจำลอง"), steps("eq", "พลังงาน = กำลังไฟ × เวลา", [["1 ชั่วโมง", "1 kW × 1 ชม. = 1 kWh"], ["3 ชั่วโมง", "1 kW × 3 ชม. = 3 kWh"]], [0.5, 0.66])],
    }),
    // S04 — different power, same energy (three-graph comparison is a Stage 2 component; tags here)
    scene("r4-same-energy", {
      environment: LIVING({ tv: 1, power: 1, lights: 1, ac: 1 }),
      lighting: { preset: "evening" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } }] },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 120, blendFrames: 1, params: { seatHeight: 0.56 } }], expression: [{ frame: 0, expression: "surprised" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }], clips: [{ clip: "explain", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
      electrical: key({ ...day(0, 1), solarIrradiance: 0 }),
      overlays: [steps("abc", "กำลังไฟต่างกัน พลังงานเท่ากัน", [["A", "1 kW × 1 ชม. = 1 kWh"], ["B", "0.5 kW × 2 ชม. = 1 kWh"], ["C", "0.1 kW × 10 ชม. = 1 kWh"]], [0.5, 0.06])],
    }),
    // S05 — the bill: 1 หน่วย = 1 kWh, illustrative monthly sum
    scene("r5-bill", {
      environment: LIVING({ tv: 0, power: 1, lights: 1 }),
      lighting: { preset: "evening" },
      camera: { shots: [{ from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: -0.35, relative: true } }] },
      characters: [{ castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 120, blendFrames: 1, params: { seatHeight: 0.56 } }, { clip: "scratch-head", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "curious" }] }],
      electrical: key({ ...day(0, 1), solarIrradiance: 0 }),
      overlays: [
        tag("unit", "ไฟฟ้า 1 หน่วย = 1 kWh", [0.5, 0.04]),
        steps("bill", "ตัวอย่างสมมติ", [["ต่อวัน", "1 kW × 8 ชม. = 8 kWh"], ["ต่อเดือน", "8 × 30 = 240 kWh"], ["ค่าพลังงาน", "240 × 4.50 = 1,080 บาท*"]], [0.5, 0.64]),
      ],
    }),
    // S06 — kWp / kW / kWh on the cutaway system
    scene("r6-system-units", {
      environment: CUT,
      lighting: { preset: "midday-sun" },
      camera: { keyframes: [CUT_WIDE] },
      electrical: key(day(0.8, 1.5, 0.6)),
      energyFlow: { labels: true, pathScale: 1.8 },
      overlays: [{ id: "units", kind: "summary-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.04], cards: [
        { title: "แผงโซลาร์ 5 kWp", text: "กำลังพิกัด (สภาวะทดสอบมาตรฐาน)", color: "solarDC" },
        { title: "อินเวอร์เตอร์ 5 kW", text: "กำลังจ่ายไฟ AC สูงสุดตามพิกัด", color: "inverterAC" },
        { title: "แบตเตอรี่ 10 kWh", text: "ความจุพลังงาน (ระบุ)", color: "batteryDC" },
      ] }],
    }),
    // S07 — from solar power to daily energy: exterior, sun at midday, clock
    scene("r7-solar-day", {
      environment: { id: "modern-thai-house" },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "establishing-wide", subject: [0, 2.5, 0] }] },
      electrical: key(day(0.8, 1.2, 0.7)),
      clock: [{ frame: 0, time: "12:00" }],
      energyFlow: { labels: false },
      overlays: [clockBadge("เวลาจำลอง"), steps("prof", "ตัวอย่างการผลิตไฟ (จำลอง)", [["11:00–13:00", "เฉลี่ย 3.5 kW × 2 ชม. = 7 kWh"], ["รวมทั้งวัน", "≈ 20 kWh"]], [0.5, 0.7])],
    }),
    // S08 — summary cards, golden hour, both characters
    scene("r8-summary", {
      environment: { id: "modern-thai-house" },
      lighting: { preset: "golden-hour" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } }] },
      characters: [
        { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }], clips: [{ clip: "thumbs-up", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
        { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }], clips: [{ clip: "nod", from: 0, durationInFrames: 120 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
      ],
      electrical: key(day(0.4, 1, 0.9)),
      energyFlow: { labels: false },
      overlays: [{ id: "summary", kind: "summary-cards", from: 0, durationInFrames: 120, anchor: [0.5, 0.04], cards: [
        { title: "kW", text: "กำลังไฟฟ้า", color: "inverterAC" },
        { title: "kWh", text: "พลังงานไฟฟ้า", color: "batteryDC" },
        { title: "kWp", text: "กำลังพิกัดของแผงโซลาร์", color: "solarDC" },
        { title: "1 หน่วยไฟ", text: "= 1 kWh", color: "householdLoad" },
      ] }],
    }),
  ],
};
const out = path.join(root, "src/episodes/review/ep006-reference.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
const planDir = path.join(root, "renders/ep006-reference");
fs.mkdirSync(planDir, { recursive: true });
const jobs = ep.scenes.map((s, i) => ({ episode: "src/episodes/review/ep006-reference.json", frame: i * 90 + 60, out: `${s.id}.png`, quality: "preview" }));
fs.writeFileSync(path.join(planDir, "stills-plan.json"), JSON.stringify({ outDir: "renders/ep006-reference/stills", jobs }, null, 2));
console.log("wrote", path.relative(root, out), "+ stills plan");
