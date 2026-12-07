#!/usr/bin/env node
/**
 * EP004 — ไฟดับแล้ว ระบบ Hybrid ยังจ่ายไฟให้บ้านได้ไหม? (ep004-hybrid-blackout)
 * Builds src/episodes/ep004-hybrid-blackout.episode.json from the owner-approved Stage 1 plan with the
 * Stage 2 decisions D1–D10 (2026-12-04).
 *
 *   node scripts/episodes/build-ep004.mjs
 *
 * Every flow, kW value, backup status and battery SOC is DERIVED by the rules engine. The electrical keyframes
 * below set the conditions (sunlight, loads, wiring, grid status) and each clocked scene's starting SOC; SOC then
 * follows power × simulated story time × efficiency (soc.ts, same model and efficiencies as EP003). State changes
 * are anchored to dialogue (onLine / afterLine), so they follow the real audio. Nothing here is installation or
 * wiring guidance: the essential-load board is conceptual and the S05 whole-house case is a separate example.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// ---------------------------------------------------------------- illustrative system (owner D2/D3)
/** Same illustrative battery as EP003: 10 kWh nominal, SOC 20–100 %, 5 kW / 5 kW, 95 % / 95 %, self-use. */
export const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
/** Backup set-up of the story house: essential-load circuit, 5 kW backup output limit, reserve 20 %. */
const BACKUP_ESSENTIAL = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2, wiring: "essential" };
/** S05 only: a separate whole-house backup EXAMPLE (same 5 kW limit), output stops on overload and restores after a delay. */
const BACKUP_WHOLE_HOUSE = { ...BACKUP_ESSENTIAL, wiring: "whole-house", overloadRecoveryFrames: 45 };
/** Example reconnection delay after the grid returns (owner D7: "ตัวอย่าง 5 นาที"). */
const RECONNECT_MINUTES = 5;

/** Loads (kW, illustrative): essential circuit 1 kW; whole house 4 kW in the afternoon, 1.5 kW at 03:00. */
const ESSENTIAL_KW = 1;
const sys = (grid, pvAvailable, houseKw, soc, backup = BACKUP_ESSENTIAL, extra = {}) => ({
  inverterType: "hybrid",
  gridStatus: grid,
  solarIrradiance: pvAvailable / 5,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: houseKw,
  backupLoadKw: ESSENTIAL_KW,
  exportPermitted: false,
  battery: { ...BATTERY, stateOfCharge: soc },
  backup,
  ...extra,
});
const key = (scenario, extra = {}) => ({ frame: 0, scenario, transitionFrames: 0, ...extra });

/**
 * Story-time SOC chain (same formula as soc.ts for constant AC-equivalent power): charge × η, discharge ÷ η.
 * Each clocked scene starts at the previous clocked scene's end. Gaps between scenes are documented assumptions:
 *  - S04 → S06 (16:30–18:00): battery held at 100 % (solar ≈ covers the 1 kW essential load).
 *  - S06 → S07 (02:00–03:00): battery at the 20 % reserve, backup off; nothing changes it.
 */
const charge = (soc, kw, h) => Math.min(BATTERY.maxSoc, soc + (kw * h * BATTERY.chargeEfficiency) / BATTERY.capacityKwh);
const discharge = (soc, kw, h, floor = BATTERY.minSoc) => Math.max(floor, soc - (kw * h) / BATTERY.dischargeEfficiency / BATTERY.capacityKwh);
const r5 = (v) => Math.round(v * 1e5) / 1e5;
export const SOC = {};
SOC.s02 = r5(0.5 + (1 * (5 / 60)) / BATTERY.dischargeEfficiency / BATTERY.capacityKwh); // 12:55, discharging 1 kW → 50 % at 13:00
SOC.s01 = 0.5; //  13:00 (the outage moment, no clock)
SOC.s03a = 0.5; // 13:00 → 13:01  outage at 13:00, then charging 2 kW
SOC.s03b = r5(charge(SOC.s03a, 2, 1 / 60)); //   13:01 → 13:05
SOC.s04 = r5(charge(SOC.s03b, 2, 4 / 60)); //    13:05 → 15:00 charging 2 kW → 88 %; 15:00 → 16:16 1 kW → full; curtail to 16:30
SOC.s06 = 1; //                                   18:00 (held at 100 % 16:30–18:00, assumption above)
SOC.s07 = 0.2; //                                 02:58 (reserve reached at 01:36 in S06)
SOC.s08 = 0.2; //                                 next morning, before the sun recharges it (no clock)
SOC.s05 = 0.8; //                                 separate whole-house EXAMPLE (not on the story timeline; no gauge)

// ------------------------------------------------------------------- dialogue
const line = (id, castId, text, speak, from = 0, extra = {}) => ({ id, ...(castId ? { castId } : {}), text, speak, from, ...extra });

// ------------------------------------------------------------------ layout (9:16 safe area; 16:9 recomposed)
const ESSENTIAL_LOADS = ["fridge", "light-living", "fan", "router"];
const CUTAWAY = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads: ESSENTIAL_LOADS, extraAppliances: ["router", "water-heater"], essentialBoard: true } };
const CUT_WIDE = { frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, -2.2, 0.5], fov: 30 };
const CUT_WIDE_SHOT = { preset: "interior-cutaway", subject: [2.5, -2.2, 0.5], params: { distance: 42.2, height: 26.7, azimuth: 0.4, fov: 30 } };
const CUT_WIDE_16x9 = { frame: 0, position: [15.2, 16.8, 31.5], target: [2.2, 1.6, 0.2], fov: 30 };
/** 16:9 cutaway: battery label moved up onto the visible cable, clear of the subtitles (preview v01 review). */
const CUTAWAY_16x9 = { camera: { keyframes: [CUT_WIDE_16x9] }, labelAnchors: { battery: [7.0, 0.3, -1.0] } };
const CUTAWAY_LABELS_9x16 = { labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], "inverter-backup": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6] } };
const FLOW = { labels: true, pathScale: 1.8 };
/** Living room, wide (9:16): Ton on the sofa, ceiling pendant, floor lamp and standing fan in frame (planned numerically). */
const LIVING_WIDE = { preset: "orbit-around-equipment", subject: [0.35, 1.1, -1.5], params: { distance: 6.04, height: 0.2, azimuth: 0.04, fov: 56, orbit: 0 } };
/** S05: same room, camera raised so both characters sit below the overlay stack (9:16). */
const LIVING_S05 = { preset: "orbit-around-equipment", subject: [1.4, 1.85, -1.0], params: { distance: 5.08, height: 0.05, azimuth: -0.64, fov: 55, orbit: 0 } };
const LIVING_WIDE_16x9 = { preset: "orbit-around-equipment", subject: [1.3, 1.15, -1.0], params: { distance: 6.0, height: 0.6, azimuth: -0.62, fov: 50, orbit: 0 } };
const TON_SOFA = { frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 };
const SIT = { clip: "sit", from: 0, durationInFrames: 2400, blendFrames: 1, params: { seatHeight: 0.56 } };

const clockBadge = (extra = {}) => ({ id: "clock", kind: "clock-badge", from: 0, durationInFrames: 2400, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.02] } }, ...extra });
const gauge = (extra = {}) => ({ id: "gauge", kind: "battery-gauge", style: "compact", from: 0, durationInFrames: 2400, anchor: [0.5, 0.75], layouts: { "16:9": { anchor: [0.12, 0.45] } }, ...extra });
const gridStatus = (extra = {}) => ({ id: "grid", kind: "grid-status", from: 0, durationInFrames: 2400, anchor: [0.5, 0.1], layouts: { "16:9": { anchor: [0.84, 0.1] } }, ...extra });
const backupBadge = (extra = {}) => ({ id: "backup", kind: "backup-status", from: 0, durationInFrames: 2400, anchor: [0.5, 0.2], layouts: { "16:9": { anchor: [0.84, 0.25] } }, ...extra });
const tag = (id, text, at, durationInFrames, anchor = [0.5, 0.3], l169 = [0.5, 0.06]) => ({ id, kind: "label", style: "tag-large", text, from: 0, ...at, durationInFrames, anchor, layouts: { "16:9": { anchor: l169 } } });

const scenes = [
  // S01 — hook: partial blackout in the living room (owner D4)
  {
    id: "s01-hook",
    title: "S01 Hook — some lights stay on, some go dark",
    durationInFrames: 420,
    environment: { id: "living-room", options: { circuits: "essential" }, states: [{ frame: 0, values: { tv: 1, ac: 1, lights: 1 }, transitionFrames: 0 }] },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, ...LIVING_WIDE },
        { from: 0, onLine: "ton-01", preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.35, relative: true } },
        { from: 0, onLine: "sunny-01", preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } },
      ],
    },
    formats: {
      "16:9": {
        camera: {
          shots: [
            { from: 0, ...LIVING_WIDE_16x9 },
            { from: 0, onLine: "ton-01", preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.35, relative: true } },
            { from: 0, onLine: "sunny-01", preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } },
          ],
        },
      },
    },
    characters: [
      {
        castId: "ton",
        keyframes: [TON_SOFA],
        clips: [SIT, { clip: "open-hands", from: 0, onLine: "ton-01", offset: 30, durationInFrames: 60 }],
        expression: [{ frame: 0, expression: "happy" }, { frame: 50, expression: "surprised" }, { frame: 0, onLine: "sunny-01", offset: 30, expression: "curious" }],
        lookAt: [{ frame: 0, target: "tv" }, { frame: 56, target: "floorLamp" }, { frame: 0, onLine: "sunny-01", target: { castId: "sunny" } }],
      },
      {
        castId: "sunny",
        keyframes: [
          { frame: 0, position: [2.4, 0, 1.2], rotationY: -2.2 },
          { frame: 150, position: [2.4, 0, 1.2], rotationY: -2.2 },
          { frame: 210, position: [0.65, 0, -0.2], rotationY: -0.5 },
        ],
        faceMovement: true,
        clips: [{ clip: "explain", from: 0, onLine: "sunny-01", offset: 6, durationInFrames: 90 }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
    ],
    // 13:00 outage: grid isolated first, backup energises after a short transfer gap with one flicker (D6)
    electrical: [key(sys("connected", 3, 4, SOC.s01)), key(sys("outage", 3, 4, SOC.s01), { frame: 45, transferFrames: 20 })],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
    dialogue: [
      line("ton-01", "ton", "เอ๊ะ! ทำไมไฟบางจุดยังดับ ทั้งที่บ้านเรามีแบตเตอรี่?", "[surprised] เอ๊ะ! ทำไมไฟบางจุดยังดับ… ทั้งที่บ้านเรามีแบตเตอรี่?", 100),
      line("sunny-01", "sunny", "มีแบตเตอรี่อย่างเดียวอาจยังไม่พอครับ! ต้องดูด้วยว่าระบบ Hybrid ของเรารองรับการจ่ายไฟสำรองหรือไม่ และต่อวงจรไว้แบบไหน", "[cheerful] มีแบตเตอรี่อย่างเดียว อาจยังไม่พอครับ! ต้องดูด้วยว่าระบบไฮบริดของเรา รองรับการจ่ายไฟสำรองหรือไม่… และต่อวงจรไว้แบบไหน"),
    ],
    overlays: [{ id: "title", kind: "title", text: "ไฟดับแล้ว\nระบบ Hybrid ยังจ่ายไฟให้บ้านได้ไหม?", from: 0, durationInFrames: 96, anchor: [0.5, 0.06], style: "compact" }],
    audio: [
      { id: "off", kind: "sfx", asset: "sfx-power-down", from: 45, volume: 0.5, duckUnderDialogue: false },
      { id: "on", kind: "sfx", asset: "sfx-power-up", from: 60, volume: 0.25, duckUnderDialogue: false },
    ],
    claimIds: ["c-battery-not-enough"],
  },
  // S02 — before the outage (12:55): normal hybrid operation
  {
    id: "s02-normal",
    title: "S02 Before the outage — normal hybrid operation",
    durationInFrames: 330,
    transitionIn: { type: "dip-to-navy", durationInFrames: 14 },
    environment: CUTAWAY,
    lighting: { preset: "midday-sun" },
    camera: { keyframes: [{ ...CUT_WIDE, position: [16.5, 19.5, 36.0] }, { ...CUT_WIDE, frame: 330, easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": CUTAWAY_16x9 },
    electrical: [key(sys("connected", 3, 4, SOC.s02))],
    clock: [{ frame: 0, time: "12:55" }, { frame: 330, time: "13:00" }],
    energyFlow: FLOW,
    dialogue: [
      line("narr-01", null, "ในสภาวะปกติ ระบบ Hybrid จะจัดการพลังงานจากโซลาร์เซลล์ แบตเตอรี่ และไฟฟ้าจากการไฟฟ้า เพื่อจ่ายให้กับเครื่องใช้ไฟฟ้าภายในบ้าน", "[warmly] ในสภาวะปกติ ระบบไฮบริดจะจัดการพลังงานจากโซลาร์เซลล์ แบตเตอรี่ และไฟฟ้าจากการไฟฟ้า เพื่อจ่ายให้กับเครื่องใช้ไฟฟ้าภายในบ้าน", 20),
    ],
    overlays: [gauge({ text: "ก่อนไฟดับ · ระดับพลังงานแบตเตอรี่" })],
    claimIds: ["c-normal-operation"],
  },
  // S03a — outage at 13:00: anti-islanding, isolation, backup (cutaway, cable-following camera)
  {
    id: "s03a-outage",
    title: "S03a Outage — isolate from the grid first",
    durationInFrames: 330,
    environment: CUTAWAY,
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, ...CUT_WIDE_SHOT },
        { from: 0, onLine: "narr-02", offset: 30, preset: "follow-path", subject: "meter", params: { route: "grid-to-house", distance: 5.2, height: 1.8, azimuth: 0.55, fov: 40 }, labels: false },
      ],
    },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": CUTAWAY_16x9 },
    electrical: [key(sys("connected", 3, 4, SOC.s03a)), key(sys("outage", 3, 4, SOC.s03a), { frame: 0, onLine: "narr-02", offset: 12, transferFrames: 20 })],
    clock: [{ frame: 0, time: "13:00" }, { frame: 0, onLine: "narr-02", offset: 12, time: "13:00" }, { frame: 0, afterLine: "narr-02", offset: 10, time: "13:01" }],
    energyFlow: FLOW,
    dialogue: [
      line("narr-02", null, "เมื่อไฟฟ้าจากการไฟฟ้าดับ ระบบต้องหยุดจ่ายไฟกลับเข้าสู่โครงข่าย เพื่อป้องกันอันตรายต่อเจ้าหน้าที่และระบบไฟฟ้า", "เมื่อไฟฟ้าจากการไฟฟ้าดับ… ระบบต้องหยุดจ่ายไฟกลับเข้าสู่โครงข่าย เพื่อป้องกันอันตรายต่อเจ้าหน้าที่ และระบบไฟฟ้า", 16),
    ],
    overlays: [
      gridStatus({ anchor: [0.5, 0.06] }),
      tag("t-ai", "ป้องกันการจ่ายไฟย้อนเข้าโครงข่าย\n(Anti-Islanding)", { onLine: "narr-02", offset: 70 }, 200, [0.5, 0.62], [0.5, 0.86]),
    ],
    audio: [{ id: "off", kind: "sfx", asset: "sfx-power-down", from: 0, onLine: "narr-02", offset: 12, volume: 0.4, duckUnderDialogue: false }],
    tailFrames: 20,
    claimIds: ["c-anti-islanding"],
  },
  // S03b — garage close-up with Sunny: isolation, then the backup output
  {
    id: "s03b-backup",
    title: "S03b Backup — the backup circuit is supplied",
    durationInFrames: 300,
    environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.6, height: 0.3, azimuth: 0, fov: 50, orbit: 0 }, labels: false },
        { from: 0, onLine: "sunny-02", offset: 120, preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.3, relative: true }, labels: false },
      ],
    },
    formats: {
      "16:9": {
        camera: {
          shots: [
            { from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.8, height: 0.3, azimuth: 0, fov: 40, orbit: 0 }, labels: false },
            { from: 0, onLine: "sunny-02", offset: 120, preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.3, relative: true }, labels: false },
          ],
        },
      },
    },
    characters: [
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [0.5, 0, -1.3], rotationY: -0.2 }],
        clips: [{ clip: "point", from: 0, onLine: "sunny-02", offset: 10, durationInFrames: 70, params: { target: "inverter" } }, { clip: "explain", from: 0, onLine: "sunny-02", offset: 120, durationInFrames: 90 }],
        expression: [{ frame: 0, expression: "happy" }],
      },
    ],
    electrical: [key(sys("outage", 3, 4, SOC.s03b))],
    clock: [{ frame: 0, time: "13:01" }, { frame: 300, time: "13:05" }],
    energyFlow: { labels: false },
    dialogue: [
      line("sunny-02", "sunny", "ถ้าระบบรองรับไฟสำรอง และติดตั้งอย่างถูกต้อง ระบบจะแยกวงจรสำรองออกจากการไฟฟ้า แล้วจ่ายไฟให้เครื่องใช้ไฟฟ้าในวงจรสำรองได้ครับ", "[excited] แต่ถ้าระบบรองรับไฟสำรอง และติดตั้งอย่างถูกต้อง… ระบบจะแยกวงจรสำรองออกจากการไฟฟ้า แล้วจ่ายไฟให้เครื่องใช้ไฟฟ้าในวงจรสำรองได้ครับ", 10),
    ],
    overlays: [gridStatus({ anchor: [0.5, 0.06] }), backupBadge({ anchor: [0.5, 0.17], layouts: { "16:9": { anchor: [0.84, 0.25] } } })],
    tailFrames: 20,
    claimIds: ["c-backup-isolation"],
  },
  // S04 — essential-load backup through the afternoon (13:05 → 16:30): charging, full at 16:16, curtailment
  {
    id: "s04-essential",
    title: "S04 Essential loads on backup — the afternoon",
    durationInFrames: 480,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: CUTAWAY,
    lighting: { preset: "midday-sun", transitions: [{ frame: 0, afterLine: "sunny-03", offset: 0, preset: "golden-hour", transitionFrames: 80 }] },
    camera: { keyframes: [{ ...CUT_WIDE }, { ...CUT_WIDE, frame: 480, position: [17.8, 20.6, 38.4], easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": CUTAWAY_16x9 },
    // 15:00: solar falls from 3 kW to 2 kW available; the SOC simulation marks "full" at 16:16 (curtailment follows)
    electrical: [key(sys("outage", 3, 4, SOC.s04)), key(sys("outage", 2, 4, SOC.s04), { onLine: "sunny-03", offset: 0, transitionFrames: 20 })],
    clock: [{ frame: 0, time: "13:05" }, { frame: 0, onLine: "sunny-03", offset: 0, time: "15:00" }, { frame: 0, afterLine: "sunny-03", offset: 70, time: "16:30" }],
    energyFlow: FLOW,
    dialogue: [
      line("ton-02", "ton", "อ๋อ! แบบนี้เราก็ยังเปิดไฟ ใช้ตู้เย็น และใช้อินเทอร์เน็ตได้ใช่ไหม?", "[curious] อ๋อ! แบบนี้เราก็ยังเปิดไฟ ใช้ตู้เย็น แล้วก็ใช้อินเทอร์เน็ตได้ใช่ไหม?", 20),
      line("sunny-03", "sunny", "ใช่ครับ ถ้าเครื่องใช้ไฟฟ้าเหล่านั้นต่อกับวงจรสำรอง และกำลังไฟรวมไม่เกินความสามารถของระบบ", "[warmly] ใช่ครับ! ถ้าเครื่องใช้ไฟฟ้าเหล่านั้นต่อกับวงจรสำรอง และกำลังไฟรวม ไม่เกินความสามารถของระบบ"),
    ],
    overlays: [
      gauge(),
      {
        id: "groups",
        kind: "load-groups",
        from: 0,
        onLine: "ton-02",
        offset: 10,
        durationInFrames: 2400,
        untilAfterLine: "sunny-03",
        untilOffset: 45,
        anchor: [0.5, 0.53],
        layouts: { "16:9": { anchor: [0.88, 0.42], stacked: true } },
        groups: { essential: ["ตู้เย็น", "ไฟบางดวง", "พัดลม", "Wi-Fi"], other: ["แอร์", "ทีวี", "เครื่องทำน้ำอุ่น", "ไฟเพดาน"] },
      },
      { id: "curtail", kind: "energy-balance", rows: ["solarAvailable", "solarActual", "curtailed"], text: "แบตเตอรี่เต็ม · ใช้แสงอาทิตย์ได้ไม่หมด (ตัวอย่าง)", from: 0, afterLine: "sunny-03", offset: 50, durationInFrames: 2400, anchor: [0.5, 0.53], layouts: { "16:9": { anchor: [0.17, 0.2] } } },
    ],
    tailFrames: 110,
    claimIds: ["c-essential-loads", "c-curtail"],
  },
  // S05 — a SEPARATE, clearly labelled whole-house example (owner D2): 6 kW > 5 kW → output stops; heater off → restores
  {
    id: "s05-whole-house-example",
    title: "S05 Separate example — whole-house backup, 5 kW limit",
    durationInFrames: 450,
    transitionIn: { type: "dip-to-navy", durationInFrames: 18 },
    environment: { id: "living-room", states: [{ frame: 0, values: { tv: 0, ac: 0, lights: 1 }, transitionFrames: 0 }, { frame: 0, onLine: "ton-03", offset: 40, values: { ac: 1 }, transitionFrames: 6 }] },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [{ from: 0, ...LIVING_S05, labels: false }],
    },
    formats: {
      "16:9": {
        camera: {
          shots: [
            { from: 0, ...LIVING_WIDE_16x9, labels: false },
            { from: 0, onLine: "sunny-05", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 }, labels: false },
            { from: 0, afterLine: "sunny-05", offset: 0, ...LIVING_WIDE_16x9, labels: false },
          ],
        },
      },
    },
    characters: [
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [2.15, 0, -0.7], rotationY: -1.1 }],
        clips: [
          { clip: "operate-switch", from: 0, onLine: "ton-03", offset: 30, durationInFrames: 40, params: { target: "airConditioner" } },
          { clip: "scratch-head", from: 0, onLine: "sunny-05", offset: 50, durationInFrames: 60 },
          { clip: "operate-switch", from: 0, afterLine: "sunny-05", offset: 0, durationInFrames: 40, params: { target: "lightSwitch" } },
        ],
        expression: [{ frame: 0, expression: "happy" }, { frame: 0, onLine: "sunny-05", offset: 20, expression: "surprised" }, { frame: 0, afterLine: "sunny-05", offset: 30, expression: "happy" }],
        lookAt: [{ frame: 0, target: "airConditioner" }],
      },
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [0.95, 0, -0.7], rotationY: 1.1 }],
        clips: [{ clip: "shake-head", from: 0, onLine: "sunny-05", offset: 4, durationInFrames: 40 }, { clip: "explain", from: 0, onLine: "sunny-05", offset: 50, durationInFrames: 90 }, { clip: "thumbs-up", from: 0, afterLine: "sunny-05", offset: 60, durationInFrames: 50 }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
    ],
    // requested demand: essential 1 → + AC 1.5 = 2.5 → + water heater 3.5 = 6.0 kW (> 5 kW) → overload, output stops;
    // heater off (after Sunny's warning) → 2.5 kW → output restores after the recovery delay (example behaviour)
    electrical: [
      key(sys("outage", 2, ESSENTIAL_KW, SOC.s05, BACKUP_WHOLE_HOUSE)),
      key(sys("outage", 2, 2.5, SOC.s05, BACKUP_WHOLE_HOUSE), { onLine: "ton-03", offset: 40, transitionFrames: 8 }),
      key(sys("outage", 2, 6, SOC.s05, BACKUP_WHOLE_HOUSE), { onLine: "ton-03", offset: 75, transitionFrames: 4 }),
      key(sys("outage", 2, 2.5, SOC.s05, BACKUP_WHOLE_HOUSE), { afterLine: "sunny-05", offset: 20, transitionFrames: 4 }),
    ],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
    dialogue: [
      line("ton-03", "ton", "ถ้าอย่างนั้น เปิดแอร์กับเครื่องทำน้ำอุ่นพร้อมกันเลยได้ไหม?", "[excited] ถ้าอย่างนั้น… เปิดแอร์กับเครื่องทำน้ำอุ่นพร้อมกันเลยได้ไหม?", 70),
      line("sunny-05", "sunny", "ต้องระวังครับ! ถ้ากำลังไฟรวมเกินขีดจำกัดของระบบ ระบบอาจจำกัดการจ่ายไฟ หรือตัดการทำงานเพื่อป้องกันความเสียหาย", "ต้องระวังครับ! ถ้ากำลังไฟรวมเกินขีดจำกัดของระบบ… ระบบอาจจำกัดการจ่ายไฟ หรือตัดการทำงาน เพื่อป้องกันความเสียหาย"),
    ],
    overlays: [
      // owner D2 wording; stays the whole scene so the example can never be mistaken for the story house
      { id: "example", kind: "label", style: "tag-large", text: "ตัวอย่างระบบสำรองไฟทั้งบ้าน\nกำลังจ่ายสูงสุด 5 kW", from: 0, durationInFrames: 2400, anchor: [0.5, 0.0], layouts: { "16:9": { anchor: [0.5, 0.03] } } },
      { id: "separate", kind: "label", style: "tag", text: "ตัวอย่างแยก · ไม่ใช่วงจรของบ้านในเรื่อง", from: 0, durationInFrames: 2400, untilLine: "sunny-05", anchor: [0.5, 0.105], layouts: { "16:9": { anchor: [0.5, 0.16] } } },
      {
        id: "cards",
        kind: "power-cards",
        from: 0,
        onLine: "ton-03",
        offset: 0,
        durationInFrames: 2400,
        anchor: [0.5, 0.25],
        layouts: { "16:9": { anchor: [0.18, 0.3] } },
        items: [
          { label: "เครื่องใช้ไฟฟ้าจำเป็น", kw: ESSENTIAL_KW, from: 0 },
          { label: "แอร์", kw: 1.5, onLine: "ton-03", offset: 40 },
          { label: "เครื่องทำน้ำอุ่น", kw: 3.5, onLine: "ton-03", offset: 75, offAfterLine: "sunny-05", offOffset: 20 },
        ],
      },
      { id: "cap", kind: "backup-capacity", from: 0, onLine: "ton-03", offset: 0, durationInFrames: 2400, anchor: [0.5, 0.485], layouts: { "16:9": { anchor: [0.82, 0.3] } } },
      { id: "depends", kind: "label", style: "tag", text: "การตัด/กลับมาจ่ายไฟ ขึ้นอยู่กับรุ่นอินเวอร์เตอร์และการตั้งค่า", from: 0, onLine: "sunny-05", offset: 0, durationInFrames: 2400, anchor: [0.5, 0.105], layouts: { "16:9": { anchor: [0.5, 0.16] } } },
    ],
    audio: [
      { id: "click1", kind: "sfx", asset: "sfx-switch-click", from: 0, onLine: "ton-03", offset: 40, volume: 0.4, duckUnderDialogue: false },
      { id: "trip", kind: "sfx", asset: "sfx-power-down", from: 0, onLine: "ton-03", offset: 75, volume: 0.45, duckUnderDialogue: false },
      { id: "click2", kind: "sfx", asset: "sfx-switch-click", from: 0, afterLine: "sunny-05", offset: 18, volume: 0.4, duckUnderDialogue: false },
      { id: "restore", kind: "sfx", asset: "sfx-power-up", from: 0, afterLine: "sunny-05", offset: 65, volume: 0.3, duckUnderDialogue: false },
    ],
    tailFrames: 130,
    claimIds: ["c-overload", "c-overload-depends"],
  },
  // S06 — night: how long can the battery supply backup? 18:00 → 02:00, reserve at 01:36
  {
    id: "s06-runtime",
    title: "S06 Night — how long the backup lasts",
    durationInFrames: 780,
    transitionIn: { type: "dip-to-navy", durationInFrames: 18 },
    environment: CUTAWAY,
    lighting: { preset: "evening", transitions: [{ frame: 0, onLine: "narr-04", offset: 0, preset: "night", transitionFrames: 90 }] },
    camera: { keyframes: [{ ...CUT_WIDE }, { ...CUT_WIDE, frame: 780, position: [18.6, 21.4, 39.6], easing: "easeInOut" }] },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": CUTAWAY_16x9 },
    electrical: [key(sys("outage", 0, 2, SOC.s06))],
    // reserve (20 %) is reached at 01:36: timed to land while narr-06 is spoken
    clock: [
      { frame: 0, time: "18:00" },
      { frame: 0, onLine: "narr-04", offset: 0, time: "18:10" },
      { frame: 0, onLine: "sunny-07", offset: 0, time: "23:00" },
      { frame: 0, onLine: "narr-06", offset: 0, time: "01:20" },
      { frame: 0, onLine: "narr-06", offset: 60, time: "01:50" },
      { frame: 0, afterLine: "narr-06", offset: 60, time: "02:00" },
    ],
    energyFlow: FLOW,
    dialogue: [
      line("narr-04", null, "ระยะเวลาที่ใช้ไฟสำรองได้ ขึ้นอยู่กับพลังงานที่เหลือในแบตเตอรี่ และปริมาณไฟฟ้าที่เราใช้งาน", "[warmly] ระยะเวลาที่ใช้ไฟสำรองได้… ขึ้นอยู่กับพลังงานที่เหลือในแบตเตอรี่ และปริมาณไฟฟ้าที่เราใช้งาน", 40),
      line("narr-05", null, "ตัวอย่างนี้ แบตเตอรี่ 10 kWh ใช้ได้ถึงระดับสำรอง 20% จ่ายไฟ 1 kW ได้ราว 7 ชั่วโมงครึ่ง", "ตัวอย่างนี้ แบตเตอรี่สิบกิโลวัตต์ชั่วโมง ใช้ได้ถึงระดับสำรองยี่สิบเปอร์เซ็นต์… จ่ายไฟหนึ่งกิโลวัตต์ ได้ราวเจ็ดชั่วโมงครึ่ง"),
      line("sunny-07", "sunny", "ยิ่งเราใช้เครื่องใช้ไฟฟ้าน้อยลง แบตเตอรี่ก็ยิ่งจ่ายไฟได้นานขึ้นครับ", "[cheerful] ยิ่งเราใช้เครื่องใช้ไฟฟ้าน้อยลง แบตเตอรี่ก็ยิ่งจ่ายไฟได้นานขึ้นครับ"),
      line("narr-06", null, "เมื่อถึงระดับสำรองขั้นต่ำ ระบบในตัวอย่างนี้จะหยุดจ่ายไฟสำรอง", "เมื่อถึงระดับสำรองขั้นต่ำ… ระบบในตัวอย่างนี้จะหยุดจ่ายไฟสำรอง"),
    ],
    overlays: [
      gauge(),
      { id: "runtime", kind: "runtime-card", text: "ไฟสำรองใช้ได้นานเท่าไร? (ตัวอย่าง · เริ่ม 18:00)", from: 0, onLine: "narr-05", offset: 0, durationInFrames: 2400, untilLine: "narr-06", anchor: [0.5, 0.12], layouts: { "16:9": { anchor: [0.785, 0.26] } } },
      backupBadge({ from: 0, onLine: "narr-06", offset: 0, anchor: [0.5, 0.14] }),
    ],
    tailFrames: 80,
    claimIds: ["c-runtime-factors", "c-runtime-example", "c-reserve-stop"],
  },
  // S07 — utility power returns (03:00): check the grid (example 5 min), then reconnect (03:05)
  {
    id: "s07-grid-returns",
    title: "S07 The grid returns — check, then reconnect",
    durationInFrames: 420,
    environment: CUTAWAY,
    lighting: { preset: "night" },
    camera: {
      shots: [
        { from: 0, preset: "equipment-close-up", subject: "meter", params: { distance: 6.0, height: 1.6, azimuth: 0.6, fov: 40 }, labels: false },
        { from: 0, onLine: "sunny-08", ...CUT_WIDE_SHOT },
      ],
    },
    formats: { "9:16": CUTAWAY_LABELS_9x16, "16:9": CUTAWAY_16x9 },
    electrical: [
      key(sys("outage", 0, 1.5, SOC.s07)),
      key(sys("restoring", 0, 1.5, SOC.s07, BACKUP_ESSENTIAL, { reconnectDelayMinutes: RECONNECT_MINUTES }), { onLine: "narr-07", offset: 8 }),
    ],
    // 03:00 → 03:05 runs across narr-07 so the countdown is visible; reconnection is inserted by the engine
    clock: [{ frame: 0, time: "02:58" }, { frame: 0, onLine: "narr-07", offset: 8, time: "03:00" }, { frame: 0, afterLine: "narr-07", offset: 0, time: "03:05" }, { frame: 0, afterLine: "sunny-08", offset: 30, time: "03:10" }],
    energyFlow: FLOW,
    dialogue: [
      line("narr-07", null, "เมื่อไฟฟ้ากลับมา ระบบจะตรวจสอบโครงข่ายก่อน แล้วจึงกลับเข้าสู่การทำงานตามปกติเมื่อเงื่อนไขครบถ้วน", "เมื่อไฟฟ้ากลับมา… ระบบจะตรวจสอบโครงข่ายก่อน แล้วจึงกลับเข้าสู่การทำงานตามปกติ เมื่อเงื่อนไขครบถ้วน", 30),
      line("sunny-08", "sunny", "ระบบที่ออกแบบและติดตั้งอย่างเหมาะสม จึงจัดการพลังงานและไฟสำรองได้อย่างปลอดภัยครับ", "[warmly] ระบบที่ออกแบบและติดตั้งอย่างเหมาะสม จึงจัดการพลังงานและไฟสำรองได้อย่างปลอดภัยครับ", 10),
    ],
    overlays: [gauge(), gridStatus({ anchor: [0.5, 0.06], text: "ตรวจสอบโครงข่าย · ตัวอย่าง 5 นาที" })],
    audio: [{ id: "up", kind: "sfx", asset: "sfx-power-up", from: 0, afterLine: "narr-07", offset: 0, volume: 0.3, duckUnderDialogue: false }],
    tailFrames: 40,
    claimIds: ["c-reconnect-check", "c-design-install"],
  },
  // S08 — summary (next morning, outside) + EP005 teaser
  {
    id: "s08-summary",
    title: "S08 Summary — and how big should the battery be?",
    durationInFrames: 480,
    transitionIn: { type: "fade", durationInFrames: 12 },
    environment: { id: "modern-thai-house" },
    lighting: { preset: "midday-sun" },
    camera: {
      shots: [
        { from: 0, preset: "establishing-wide", subject: "frontDoor", params: { distance: 22, height: 6 } },
        { from: 0, onLine: "ton-04", preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } },
      ],
    },
    characters: [
      {
        castId: "sunny",
        keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }],
        clips: [{ clip: "thumbs-up", from: 0, onLine: "sunny-09", durationInFrames: 50 }, { clip: "explain", from: 0, onLine: "sunny-10", durationInFrames: 80 }],
        expression: [{ frame: 0, expression: "happy" }],
        lookAt: [{ frame: 0, target: { castId: "ton" } }],
      },
      {
        castId: "ton",
        keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }],
        clips: [{ clip: "nod", from: 0, onLine: "ton-04", offset: 20, durationInFrames: 30 }, { clip: "think", from: 0, onLine: "sunny-09", offset: 30, durationInFrames: 60 }],
        expression: [{ frame: 0, expression: "happy" }, { frame: 0, onLine: "sunny-09", offset: 30, expression: "curious" }],
        lookAt: [{ frame: 0, target: { castId: "sunny" } }],
      },
    ],
    electrical: [key(sys("connected", 4, 2, SOC.s08))],
    energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
    dialogue: [
      line("ton-04", "ton", "เข้าใจแล้ว! ไม่ใช่แค่มีแบตเตอรี่ แต่ต้องเลือกระบบและออกแบบวงจรสำรองให้เหมาะสมด้วย", "[cheerful] เข้าใจแล้ว! ไม่ใช่แค่มีแบตเตอรี่… แต่ต้องเลือกระบบ และออกแบบวงจรสำรองให้เหมาะสมด้วย", 90),
      line("sunny-09", "sunny", "ถูกต้องครับ! แล้วบ้านของเราควรใช้แบตเตอรี่ขนาดกี่ kWh?", "[excited] ถูกต้องครับ! แล้ว… บ้านของเราควรใช้แบตเตอรี่ขนาดกี่กิโลวัตต์ชั่วโมงล่ะ?"),
      line("sunny-10", "sunny", "ตอนหน้า เรามาคำนวณขนาดแบตเตอรี่ให้เหมาะกับการใช้งานจริงกันครับ!", "[cheerful] ตอนหน้า… เรามาคำนวณขนาดแบตเตอรี่ให้เหมาะกับการใช้งานจริงกันครับ!"),
    ],
    overlays: [
      {
        id: "summary",
        kind: "summary-cards",
        from: 6,
        durationInFrames: 2400,
        untilLine: "sunny-09",
        anchor: [0.5, 0.2],
        layouts: { "16:9": { anchor: [0.5, 0.5] } },
        cards: [
          { title: "ระบบรองรับไฟสำรอง", text: "อินเวอร์เตอร์ Hybrid ที่มีเอาต์พุตสำรอง", color: "inverterAC" },
          { title: "แยกวงจรอย่างปลอดภัย", text: "ไม่จ่ายไฟย้อนเข้าโครงข่ายขณะไฟดับ", color: "utilityGridAC" },
          { title: "พลังงานในแบตเตอรี่", text: "ใช้ได้ถึงระดับสำรองที่ตั้งไว้", color: "batteryDC" },
          { title: "กำลังไฟไม่เกินขีดจำกัด", text: "ต่อเฉพาะวงจรที่จำเป็น หรือออกแบบให้รองรับ", color: "householdLoad" },
        ],
      },
    ],
    claimIds: ["c-summary"],
  },
];

const episode = {
  schemaVersion: 1,
  id: "ep004-hybrid-blackout",
  title: "ไฟดับแล้ว ระบบ Hybrid ยังจ่ายไฟให้บ้านได้ไหม?",
  topic:
    "What a hybrid solar system with a battery can do in a grid outage: anti-islanding (stop exporting), automatic isolation, backup output to the loads on the backup (essential-load) circuit only, within the backup output limit; PV keeps charging while the battery is not full (surplus is curtailed when full); runtime = usable energy (above the reserve) × discharge efficiency ÷ load; backup stops at the configured reserve; when the grid returns the system checks it for a configured delay before reconnecting. S05 is a separate whole-house example (5 kW limit) showing overload behaviour, which depends on the inverter model and configuration. Illustrative values only; not installation or wiring instructions.",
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
    { id: "r-pea-gridcode", title: "PEA Grid Code (Connection Code / Operation Code, B.E. 2559) — DER integration", source: "PEA (index page; clause-level anti-islanding and reconnection text not read in this session)", url: "https://www.pea.co.th/about-pea/sgi/der-integration/gridcode" },
    { id: "r-giz-rooftop", title: "Thai rooftop solar regulation (GIZ English translation; the Thai text is authoritative)", source: "GIZ / Asia-Pacific Energy portal (search level)", url: "https://policy.asiapacificenergy.org/sites/default/files/20130918_giz_translation_solar_rooftop.pdf" },
    { id: "r-iec-62116", title: "IEC 62116 — test procedure of islanding prevention measures for utility-interconnected PV inverters", source: "IEC 62116 (general)" },
    { id: "r-ieee-1547", title: "IEEE 1547-2018 — interconnection of DER: cease to energise on abnormal grid conditions; return-to-service delay (300 s default)", source: "IEEE Std 1547-2018; Schneider Electric FAQ FA308830", url: "https://www.se.com/us/en/faqs/FA308830" },
    { id: "r-tesla-reconnect", title: "Grid qualification before reconnection: 15 s (Rule 21) or 300 s (other codes)", source: "Tesla Powerwall troubleshooting manual (manufacturer)", url: "https://energylibrary.tesla.com/docs/Public/EnergyStorage/Powerwall/2/TroubleshootingManual/SetupAndInstall/en-us/GUID-CE784C0E-5D39-43A6-B196-D64FBC9090A2.html" },
    { id: "r-solax-switch", title: "EPS switch-over time depends on the model (e.g. < 1.5 s X3-Hybrid G2; < 10 ms X3-Hybrid G4 Pro)", source: "SolaX support articles (manufacturer)", url: "https://solaxpowerservice.zendesk.com/hc/en-001/articles/12893447619343-What-is-the-switchover-time-to-EPS-mode-during-a-grid-failure-for-X3-Hybrid-G2-inverter" },
    { id: "r-sungrow-backup", title: "Back-up switching normally < 10 ms; external factors may prevent back-up", source: "Sungrow SH-RS user manual (mirror)", url: "https://manualshive.com/en/manual/sungrow/sh3-0rs/1396757?page=20" },
    { id: "r-givenergy-eps", title: "EPS wiring options (single socket → whole house with changeover); EPS overload can stop backup for 5+ minutes; EPS limits", source: "GivEnergy EPS guide (manufacturer)", url: "https://givenergy.com/wp-content/uploads/2026/04/ConnectEPSguideJune2025Revised.pdf" },
    { id: "r-solax-eps-peak", title: "EPS output limits and short peak rating (e.g. 130 % for 10 s, X3-Hybrid G4)", source: "SolaX support (manufacturer)", url: "https://solaxpowerservice.zendesk.com/hc/en-001/articles/11119950219151" },
    { id: "r-solis-reserve", title: "Battery reserve / backup SOC settings", source: "Solis seminar 61 (manufacturer training)", url: "https://solisinverters.com/uploads/file/Solis_Seminar_61_English_V2,1_202405.pdf" },
    { id: "r-victron-curtail", title: "Off-grid, PV output is limited when the battery is full (frequency shifting / power limiting)", source: "Victron AC-coupling documentation (manufacturer)", url: "https://www.victronenergy.com/live/ac_coupling:start" },
    { id: "r-critical-loads", title: "Critical-load (essential-load) panels vs whole-home backup", source: "EnergySage (secondary)", url: "https://www.energysage.com/energy-storage/what-are-critical-load-panels/" },
    { id: "r-battery-datasheets", title: "Home LFP battery datasheets: usable capacity, charge/discharge kW, round-trip efficiency ≈ 89–98 %", source: "BYD Battery-Box LVS and others (search level)", url: "https://bydbatterybox.com/uploads/downloads/BBOX_LVS_Datasheet_EN_V1.0_240626_L-668f94bd814fd.pdf" },
    { id: "r-bl-policy", title: "Billionslight electrical-accuracy and safety policy", source: "docs/electrical-accuracy.md (internal)" },
  ],
  technicalClaims: [
    { id: "c-battery-not-enough", text: "มีแบตเตอรี่อย่างเดียวอาจยังไม่พอ ต้องดูว่าระบบ Hybrid รองรับการจ่ายไฟสำรองหรือไม่ และต่อวงจรไว้แบบไหน", meaning: "Backup during an outage needs a backup/EPS output, automatic isolation and loads on the backup circuit; a battery alone does not guarantee it.", referenceIds: ["r-givenergy-eps", "r-critical-loads", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-normal-operation", text: "ในสภาวะปกติ ระบบ Hybrid จะจัดการพลังงานจากโซลาร์เซลล์ แบตเตอรี่ และไฟฟ้าจากการไฟฟ้า", meaning: "Self-use mode with the grid connected (as EP003): PV 3 kW + battery 1 kW supply a 4 kW house; illustrative values.", referenceIds: ["r-solis-reserve", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-anti-islanding", text: "เมื่อไฟฟ้าจากการไฟฟ้าดับ ระบบต้องหยุดจ่ายไฟกลับเข้าสู่โครงข่าย เพื่อป้องกันอันตรายต่อเจ้าหน้าที่และระบบไฟฟ้า", meaning: "Anti-islanding: grid-connected inverters must cease to energise the utility network during an outage (IEC 62116 test procedure; IEEE 1547; Thai PEA/MEA grid codes require protection — clause not quoted).", referenceIds: ["r-iec-62116", "r-ieee-1547", "r-pea-gridcode", "r-giz-rooftop"], status: "needs-human-review" },
    { id: "c-backup-isolation", text: "ถ้าระบบรองรับไฟสำรอง และติดตั้งอย่างถูกต้อง ระบบจะแยกวงจรสำรองออกจากการไฟฟ้า แล้วจ่ายไฟให้เครื่องใช้ไฟฟ้าในวงจรสำรองได้", meaning: "A backup-capable hybrid opens its grid connection (isolation) before energising the backup output; switch-over time is model-dependent (ms to ~1.5 s) and not every system is uninterrupted. Shown as a generic short flicker without a time value.", referenceIds: ["r-solax-switch", "r-sungrow-backup", "r-givenergy-eps"], status: "needs-human-review" },
    { id: "c-essential-loads", text: "ใช้ไฟได้ ถ้าเครื่องใช้ไฟฟ้าเหล่านั้นต่อกับวงจรสำรอง และกำลังไฟรวมไม่เกินความสามารถของระบบ", meaning: "Only loads on the backup (essential-load) circuit are supplied, within the backup output limit; other circuits stay off by design.", referenceIds: ["r-critical-loads", "r-givenergy-eps"], status: "needs-human-review" },
    { id: "c-curtail", text: "แบตเตอรี่เต็ม · ใช้แสงอาทิตย์ได้ไม่หมด", meaning: "Off-grid with the battery full and export impossible, PV output is reduced to the load (the surplus is not produced).", referenceIds: ["r-victron-curtail"], status: "needs-human-review" },
    { id: "c-overload", text: "ถ้ากำลังไฟรวมเกินขีดจำกัดของระบบ ระบบอาจจำกัดการจ่ายไฟ หรือตัดการทำงานเพื่อป้องกันความเสียหาย", meaning: "Backup output has a continuous limit (short peaks may be allowed); exceeding it can make the inverter limit or stop the backup output (example shown: stop, then restore after the load is reduced).", referenceIds: ["r-solax-eps-peak", "r-givenergy-eps"], status: "needs-human-review" },
    { id: "c-overload-depends", text: "ตัวอย่างระบบสำรองไฟทั้งบ้าน — กำลังจ่ายสูงสุด 5 kW · การตัด/กลับมาจ่ายไฟ ขึ้นอยู่กับรุ่นอินเวอร์เตอร์และการตั้งค่า", meaning: "Separate whole-house example; overload/recovery behaviour (limit vs trip, delay) is model- and configuration-specific (e.g. GivEnergy: backup can stay off 5+ min).", referenceIds: ["r-givenergy-eps", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-runtime-factors", text: "ระยะเวลาที่ใช้ไฟสำรองได้ ขึ้นอยู่กับพลังงานที่เหลือในแบตเตอรี่ และปริมาณไฟฟ้าที่เราใช้งาน", meaning: "Runtime ≈ usable energy above the reserve × discharge efficiency ÷ load power; inverter self-consumption, temperature and battery health also matter (footnote).", referenceIds: ["r-battery-datasheets", "r-solis-reserve"], status: "needs-human-review" },
    { id: "c-runtime-example", text: "ตัวอย่างนี้ แบตเตอรี่ 10 kWh ใช้ได้ถึงระดับสำรอง 20% จ่ายไฟ 1 kW ได้ราว 7 ชั่วโมงครึ่ง", meaning: "10 kWh × (100 − 20) % = 8 kWh × 0.95 = 7.6 kWh ÷ 1 kW = 7.6 h (≈ 7 h 36 min, 18:00 → 01:36). Illustrative example, not a product.", referenceIds: ["r-battery-datasheets", "r-bl-policy"], status: "needs-human-review" },
    { id: "c-reserve-stop", text: "เมื่อถึงระดับสำรองขั้นต่ำ ระบบในตัวอย่างนี้จะหยุดจ่ายไฟสำรอง", meaning: "In this example the backup output stops at the configured reserve SOC (behaviour and settings differ by manufacturer).", referenceIds: ["r-solis-reserve"], status: "needs-human-review" },
    { id: "c-reconnect-check", text: "เมื่อไฟฟ้ากลับมา ระบบจะตรวจสอบโครงข่ายก่อน แล้วจึงกลับเข้าสู่การทำงานตามปกติเมื่อเงื่อนไขครบถ้วน · ตรวจสอบโครงข่าย ตัวอย่าง 5 นาที", meaning: "After the grid returns, the inverter qualifies voltage/frequency for a configured time before reconnecting (e.g. 300 s IEEE 1547 default; 15 s Rule 21). 5 minutes is labelled as an example; Thai values not confirmed.", referenceIds: ["r-ieee-1547", "r-tesla-reconnect", "r-pea-gridcode"], status: "needs-human-review" },
    { id: "c-design-install", text: "ระบบที่ออกแบบและติดตั้งอย่างเหมาะสม จึงจัดการพลังงานและไฟสำรองได้อย่างปลอดภัย", meaning: "Safety depends on correct design and installation by qualified people; no DIY guidance.", referenceIds: ["r-bl-policy"], status: "needs-human-review" },
    { id: "c-summary", text: "ระบบรองรับไฟสำรอง · แยกวงจรอย่างปลอดภัย · พลังงานในแบตเตอรี่ · กำลังไฟไม่เกินขีดจำกัด", meaning: "Summary of the four conditions for backup in an outage.", referenceIds: ["r-givenergy-eps", "r-critical-loads", "r-bl-policy"], status: "needs-human-review" },
  ],
  approval: { status: "draft", history: [{ status: "draft", by: "claude", at: "2026-12-04", note: "Stage 2: built from the approved plan (D1–D10). Claims await human verification." }] },
};

// Script order = play order (the timing layout sorts lines by `from`).
for (const sc of scenes) sc.dialogue.forEach((d, i, a) => { if (i > 0 && d.from <= a[i - 1].from) d.from = a[i - 1].from + 1; });

const out = path.join(root, "src/episodes/ep004-hybrid-blackout.episode.json");
fs.writeFileSync(out, JSON.stringify(episode, null, 2) + "\n");
console.log(`wrote ${path.relative(root, out)} — ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.dialogue.length, 0)} lines; SOC ${JSON.stringify(SOC)}`);
