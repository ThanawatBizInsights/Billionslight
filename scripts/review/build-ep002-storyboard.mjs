#!/usr/bin/env node
/**
 * EP002 Stage 1 storyboard: one short beat per storyboard panel, built from the
 * APPROVED assets (Sunny, Ton, modern-thai-house, garage-service-area,
 * energy-cutaway-house, approved lighting, V3 energy flows derived by the rules
 * engine). Planning only — not the production episode, no audio.
 *
 *   node scripts/review/build-ep002-storyboard.mjs
 *   node scripts/render-stills.mjs renders/ep002-storyboard/stills-plan.json --quality=preview
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = "renders/ep002-storyboard";
fs.mkdirSync(path.join(root, outDir), { recursive: true });

const grid = (pv, load, exportPermitted = false) => ({
  pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: 0, exportPermitted,
  inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: pv / 5,
});
const elec = (s) => [{ frame: 0, scenario: s, transitionFrames: 0 }];
const tag = (text) => ({ id: "sb", kind: "label", text, from: 0, durationInFrames: 30, anchor: [0.5, 0.05] });
const note = (id, text, y) => ({ id, kind: "label", text, from: 0, durationInFrames: 30, anchor: [0.5, y] });
const exterior = (preset = "midday-sun") => ({ environment: { id: "modern-thai-house" }, lighting: { preset } });
const cutaway = { environment: { id: "energy-cutaway-house", options: { system: "on-grid" } }, lighting: { preset: "midday-sun" } };
const cutCam = { keyframes: [{ frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, 1, 0.5], fov: 30 }] };
const pair = (sunnyPos, tonPos, sunnyClip, tonClip, sunnyRot = 0.5, tonRot = -0.4, sunnyTarget) => [
  { castId: "sunny", keyframes: [{ frame: 0, position: sunnyPos, rotationY: sunnyRot }], clips: sunnyClip ? [{ clip: sunnyClip, from: 0, durationInFrames: 60, ...(sunnyTarget ? { params: { target: sunnyTarget } } : {}) }] : [], expression: [{ frame: 0, expression: "happy" }] },
  { castId: "ton", keyframes: [{ frame: 0, position: tonPos, rotationY: tonRot }], clips: tonClip ? [{ clip: tonClip, from: 0, durationInFrames: 60 }] : [], expression: [{ frame: 0, expression: "curious" }] },
];

const panels = [
  { id: "s01-hook", ...exterior("bright-morning"), camera: { shots: [{ from: 0, preset: "establishing-wide", subject: "presenterSpot", params: { distance: 15, height: 3.2 } }] },
    characters: pair([4.4, 0, 6.6], [2.8, 0, 6.4], "point", "look-upward", 0.2, 0.3, "arrayCenter"), electrical: elec(grid(4.5, 2)),
    overlays: [tag("S01 Hook · เช้าแดดจ้า · ต้นมองแผง ซันนี่ชี้หลังคา")] },
  { id: "s02-pv-dc", ...exterior(), camera: { shots: [{ from: 0, preset: "rooftop-aerial", subject: "arrayCenter" }] }, electrical: elec(grid(4.5, 3)),
    energyFlow: { labels: true, pathScale: 1.6 }, overlays: [tag("S02 แผง → DC (เส้นเหลือง)"), note("n", "แผงโซลาร์เซลล์ · ไฟฟ้ากระแสตรง DC", 0.62)] },
  { id: "s03-inverter", environment: { id: "garage-service-area", options: { system: "on-grid" } }, lighting: { preset: "midday-sun" },
    camera: { shots: [{ from: 0, preset: "equipment-close-up", subject: "inverter" }] }, electrical: elec(grid(3, 3)), energyFlow: { labels: true },
    overlays: [tag("S03 อินเวอร์เตอร์ · DC → AC (ฟ้า)"), note("n", "อินเวอร์เตอร์ · ไฟฟ้ากระแสสลับ AC", 0.62)] },
  { id: "s04-balanced", ...cutaway, camera: cutCam, electrical: elec(grid(3, 3)), energyFlow: { labels: true, pathScale: 1.8 },
    overlays: [tag("S04 โซลาร์ 3 kW = บ้าน 3 kW · ดึงจากการไฟฟ้า 0 kW")] },
  { id: "s05-import", ...cutaway, camera: cutCam, electrical: elec(grid(1, 3)), energyFlow: { labels: true, pathScale: 1.8 },
    overlays: [tag("S05 เมฆบัง · โซลาร์ 1 kW · บ้าน 3 kW · ดึง 2 kW (น้ำเงิน →บ้าน)")] },
  { id: "s06a-export", ...cutaway, camera: cutCam, electrical: elec(grid(5, 3, true)), energyFlow: { labels: true, pathScale: 1.8 },
    overlays: [tag("S06A Export (ได้รับอนุญาต) · 5 kW · บ้าน 3 · ส่งออก 2 kW (น้ำเงิน →เสา)")] },
  { id: "s06b-zero-export", ...cutaway, camera: cutCam, electrical: elec(grid(5, 3, false)), energyFlow: { labels: true, pathScale: 1.8 },
    overlays: [tag("S06B Zero Export · ศักยภาพ 5 · ผลิตจริง 3 kW · ส่งออก 0 (เส้นเทา)")] },
  { id: "s07-summary", ...exterior(), camera: { shots: [{ from: 0, preset: "establishing-wide", subject: "frontDoor", params: { distance: 22, height: 6 } }] },
    characters: pair([4.2, 0, 7.0], [2.9, 0, 6.8], "explain", "think", 0.35, 0.2), electrical: elec(grid(2, 3)), energyFlow: { pathScale: 1.6 },
    overlays: [tag("S07 สรุป · ใช้ร่วมกับการไฟฟ้า ไม่ต้องมีแบตเตอรี่")] },
];

const episode = (aspectRatio, list) => ({
  schemaVersion: 1, id: `ep002-storyboard-${aspectRatio.replace(":", "x")}`, title: "EP002 storyboard (planning only)", language: "th", aspectRatio, fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  subtitles: { enabled: false },
  scenes: list.map((p) => ({ durationInFrames: 30, title: p.id, ...p })),
  approval: { status: "draft", history: [] },
});
const jobs = [];
for (const [aspect, list] of [["9:16", panels], ["16:9", panels.filter((p) => ["s01-hook", "s04-balanced", "s06a-export", "s07-summary"].includes(p.id))]]) {
  const ep = episode(aspect, list);
  const file = `${outDir}/storyboard-${aspect.replace(":", "x")}.episode.json`;
  fs.writeFileSync(path.join(root, file), JSON.stringify(ep, null, 1));
  list.forEach((p, i) => jobs.push({ episode: file, frame: i * 30 + 15, out: `${aspect.replace(":", "x")}/${p.id}.png` }));
}
fs.writeFileSync(path.join(root, outDir, "stills-plan.json"), JSON.stringify({ outDir, jobs }, null, 1));
console.log(`${jobs.length} storyboard stills planned → ${outDir}/stills-plan.json`);
