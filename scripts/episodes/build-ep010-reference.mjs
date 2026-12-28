#!/usr/bin/env node
/**
 * EP010 Solar Savings & Payback — Stage 1 REFERENCE frames (internal review, 2026-12-22). Not an episode render.
 * Approved houses only (+ EP009 prototypes `pvPanels`, `triple-solar-houses`; EP010 opt-in `pvPanels: 0` = the same
 * house before solar, and `pvPanels` on `twin-solar-houses`). Every number on screen comes from
 * src/engine/energy-flow/finance.ts (Mode A, standard scenario) — run tests/ep010-finance.test.ts.
 *
 *   node scripts/episodes/build-ep010-reference.mjs
 *   node scripts/render-stills.mjs renders/ep010-reference/stills-plan.json
 *   node scripts/render-stills.mjs renders/ep010-reference/cover-stills-plan.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const LONG = 60;
const ongrid = (irr, houseKw, exportPermitted = true) => [{ frame: 0, transitionFrames: 0, scenario: {
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: houseKw, exportPermitted } }];
const wtag = (id, world, text, extra = {}) => ({ id, kind: "world-tag", world, text, from: 0, durationInFrames: LONG, ...extra });
const hook = (id, text, anchor = [0.5, 0.07]) => ({ id, kind: "label", style: "tag-large", text, from: 0, durationInFrames: LONG, anchor });
const fixed = (preset, subject, f, extra = {}) => ({ from: 0, preset, subject, params: { start: f, end: f, ...extra }, labels: false });
const scene = (id, title, environment, lighting, shot, overlays = [], extra = {}) => ({
  id, title, durationInFrames: LONG, environment, lighting: { preset: lighting }, camera: { shots: [shot] }, electrical: ongrid(1, 2),
  energyFlow: { labels: false }, overlays, ...extra,
});

const HOUSE = { id: "modern-thai-house", options: { pvPanels: 10 } };
const CUT = { id: "energy-cutaway-house", options: { pvCols: 5 } };
const GAP = 22; // triple-solar-houses: B = A + 22 m, C = A + 44 m
const array = wtag("kwp", "arrayCenter", "5 kWp · 10 แผง", { style: "large", color: "solarDC" });

const scenes = [
  // 0–3 s · the whole house and its rooftop array; narration starts at once
  scene("f1-aerial", "0–3 s whole house + 5 kWp array", HOUSE, "midday-sun",
    fixed("house-aerial", [1.5, 3, 0.5], { distance: 34, height: 22, azimuth: 0.62, fov: 46 }), [array]),
  // 3–6 s · onto the roof with the hook and the investment
  scene("f2-roof", "3–6 s roof + hook: ฿150,000, how many years?", HOUSE, "midday-sun",
    fixed("roof-orbit", [1.5, 4.2, -0.2], { distance: 25, height: 9, azimuth: 0.85, fov: 46 }), [
      hook("h", "ลงทุน 150,000 บาท\nกี่ปีคืนทุน?"),
      wtag("kwp", "arrayCenter", "5 kWp", { style: "large", color: "solarDC" }),
    ]),
  // 6–10 s · cutaway: 20 kWh available vs 14 kWh used; zero export → the inverter reduces output (not wasted energy)
  scene("f3-cutaway", "6–10 s cutaway: 20 available · 14 used · inverter limits 6", CUT, "midday-sun",
    fixed("cutaway-reveal", [1.2, 2.6, 0], { distance: 30, height: 9, azimuth: 0.45, fov: 48 }), [
      wtag("pv", "roofArray", "ผลิตได้ ≈ 20 หน่วย/วัน", { color: "solarDC" }),
      wtag("use", "livingRoom", "ใช้ได้จริง 14 หน่วย (70%)", { color: "householdLoad" }),
      wtag("inv", "inverter", "Zero Export: ลดกำลังผลิต", { color: "inverterAC" }),
    ], { electrical: ongrid(1, 2, false) }),
];

// ---- cover sources -----------------------------------------------------------------------------------------
const TWIN = { id: "twin-solar-houses", options: { a: { pvPanels: 0 }, b: { pvPanels: 10 } } };
const TRIPLE = { id: "triple-solar-houses", options: { a: { pvPanels: 10 }, b: { pvPanels: 10 }, c: { pvPanels: 10 } } };
const coverScenes = [
  // A — investment payback: the house + panels, Sunny inset with the tablet; headline carries ฿150,000
  scene("cA", "Cover A house + panels", HOUSE, "golden-hour",
    fixed("roof-orbit", [0.5, 4.4, -0.5], { distance: 22, height: 7.5, azimuth: 0.62, fov: 50 })),
  scene("cA-sunny", "Cover A inset: Sunny with tablet", HOUSE, "golden-hour",
    { from: 0, preset: "medium-character", subject: { castId: "sunny" }, params: { distance: 3.4, height: 0.2, azimuth: -0.4 }, labels: false }, [],
    { characters: [{ castId: "sunny", keyframes: [{ frame: 0, position: [3.0, 0, 6.4], rotationY: -0.4 }],
      clips: [{ clip: "explain", from: 0, durationInFrames: LONG, params: { target: "arrayCenter" } }], expression: [{ frame: 0, expression: "happy" }],
      props: [{ prop: "tablet", joint: "wristL", from: 0, durationInFrames: LONG }] }] }),
  // B — before / after: the same house without and with solar (bill figures from the energy-charge-only example)
  scene("cB", "Cover B before / after", TWIN, "midday-sun",
    fixed("roof-orbit", [12, 3.6, 0], { distance: 40, height: 9, azimuth: 1.05, fov: 46 }), [
      wtag("before", "arrayCenterA", "ก่อนติดโซลาร์", { style: "large", color: "utilityGridAC" }),
      wtag("after", "arrayCenterB", "หลังติด 5 kWp", { style: "large", color: "solarDC" }),
    ]),
  // C — three identical houses, same system, cost and sun; three payback periods
  scene("cC", "Cover C three houses, three payback periods", TRIPLE, "midday-sun",
    fixed("roof-orbit", [GAP + 7, 10, 0], { distance: 46, height: 12, azimuth: 1.28, fov: 46 }), [
      wtag("a", "arrayCenterA", "A · ใช้ได้ 40%", { style: "large", color: "solarDC" }),
      wtag("b", "arrayCenterB", "B · ใช้ได้ 70%", { style: "large", color: "solarDC" }),
      wtag("c", "arrayCenterC", "C · ใช้ได้ 100%", { style: "large", color: "solarDC" }),
    ]),
];

const ep = (id, title, list, aspectRatio = "9:16") => ({
  schemaVersion: 1, id, title, aspectRatio, fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false }, scenes: list,
});
const dir = path.join(root, "src/episodes/review");
const write = (name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2) + "\n");
write("ep010-reference.json", ep("ep010-reference", "EP010 Stage 1 reference frames (internal)", scenes));
write("ep010-cover-scenes.json", ep("ep010-cover-scenes", "EP010 cover concept scenes (internal)", coverScenes));
const out = path.join(root, "renders/ep010-reference");
fs.mkdirSync(out, { recursive: true });
const plan = (episode, list, quality) => ({
  outDir: "renders/ep010-reference",
  jobs: list.map((s, i) => ({ episode, frame: i * LONG + 40, out: `ep010-${s.id}.png`, quality })),
});
fs.writeFileSync(path.join(out, "stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep010-reference.json", scenes, "final"), null, 2));
fs.writeFileSync(path.join(out, "cover-stills-plan.json"), JSON.stringify(plan("src/episodes/review/ep010-cover-scenes.json", coverScenes, "final"), null, 2));
console.log(`wrote ${scenes.length} reference scenes, ${coverScenes.length} cover scenes, 2 stills plans`);
