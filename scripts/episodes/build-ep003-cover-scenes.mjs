#!/usr/bin/env node
/**
 * EP003 cover source scenes (owner D8: covers from the real EP003 3D scenes). Internal review
 * episode, not published: two still scenes rendered at cover sizes, then composed by the
 * reusable EpisodeCover composition (day/night split, headline, official logo).
 *   node scripts/episodes/build-ep003-cover-scenes.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const battery = { present: true, capacityKwh: 10, maxPowerKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const hybrid = (pv, load, soc) => ({ inverterType: "hybrid", gridStatus: "connected", solarIrradiance: pv / 5, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: 0, exportPermitted: false, battery: { ...battery, stateOfCharge: soc } });
const ep = {
  schemaVersion: 1,
  id: "ep003-cover-scenes",
  title: "EP003 cover scenes (internal)",
  aspectRatio: "9:16",
  formats: ["16:9"],
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }],
  branding: { showLogo: false },
  scenes: [
    {
      id: "day-house",
      durationInFrames: 30,
      environment: { id: "modern-thai-house" },
      lighting: { preset: "midday-sun" },
      camera: { keyframes: [{ frame: 0, position: [7.5, 7.5, 21.0], target: [0.8, 7.5, 0.0], fov: 42 }] },
      formats: { "16:9": { camera: { keyframes: [{ frame: 0, position: [9.5, 7.0, 20.0], target: [1.4, 6.4, 1.5], fov: 36 }] } } },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: hybrid(5, 3, 0.8) }],
      energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
    },
    {
      id: "night-battery",
      durationInFrames: 30,
      environment: { id: "energy-cutaway-house", options: { system: "hybrid", battery: true } },
      lighting: { preset: "night" },
      camera: { keyframes: [{ frame: 0, position: [17.5, 9.0, 24.0], target: [3.6, 2.2, -0.6], fov: 40 }] },
      formats: { "16:9": { camera: { keyframes: [{ frame: 0, position: [14.0, 10.5, 21.0], target: [3.2, 2.0, -0.4], fov: 34 }] } } },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: hybrid(0, 2, 0.7) }],
      energyFlow: { labels: false, pathScale: 1.8 },
    },
    {
      id: "sunny-portrait",
      durationInFrames: 30,
      environment: { id: "modern-thai-house" },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "medium-character", subject: { castId: "sunny" }, params: { azimuth: 0.35, relative: true, distance: 2.9, fov: 36 } }] },
      characters: [{ castId: "sunny", keyframes: [{ frame: 0, position: [3.0, 0, 9.0], rotationY: 0.2 }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: "arrayCenter" } }], expression: [{ frame: 0, expression: "happy" }] }],
      electrical: [{ frame: 0, transitionFrames: 0, scenario: hybrid(5, 3, 0.8) }],
      energyFlow: { hidden: ["pv-inverter", "inverter-house", "grid", "battery"] },
    },
    {
      id: "battery-closeup",
      durationInFrames: 30,
      environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
      lighting: { preset: "evening" },
      camera: { keyframes: [{ frame: 0, position: [0.6, 1.25, 0.2], target: [-0.75, 0.85, -2.9], fov: 40 }] },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: hybrid(0, 2, 0.8) }],
      energyFlow: { labels: false, pathScale: 1.6 },
    },
  ],
};
const out = path.join(root, "src/episodes/review/ep003-cover-scenes.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
