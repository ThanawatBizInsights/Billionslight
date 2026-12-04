#!/usr/bin/env node
/**
 * EP004 Stage 2 asset review frames (internal review episode, not published): the four new props, the living
 * room's essential-load circuit option before/after an outage, the cutaway with the extra appliances and the
 * essential-load board, and the street with neighbouring houses and selective (backup-only) window light.
 *   node scripts/episodes/build-ep004-assets-review.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const BACKUP = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2 };
const hybrid = (grid, pv, load, backupLoad, soc) => ({ inverterType: "hybrid", gridStatus: grid, solarIrradiance: pv / 5, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: backupLoad, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc }, backup: BACKUP });
const key = (scenario) => [{ frame: 0, transitionFrames: 0, scenario }];
const ESSENTIAL = ["fridge", "light-living", "fan", "router"];
const CUT = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads: ESSENTIAL, extraAppliances: ["router", "water-heater"], essentialBoard: true } };
const CUT_WIDE = { frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, -2.2, 0.5], fov: 30 };
const scene = (id, extra) => ({ id, durationInFrames: 30, ...extra });
const living = (id, grid, tv) =>
  scene(id, {
    environment: { id: "living-room", options: { circuits: "essential" }, states: [{ frame: 0, values: { tv, ac: tv, lights: 1 }, transitionFrames: 0 }] },
    lighting: { preset: "evening" },
    camera: { keyframes: [{ frame: 0, position: [-2.4, 1.6, 3.9], target: [1.5, 1.15, -1.0], fov: 55 }] },
    characters: [{ castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 60, blendFrames: 1, params: { seatHeight: 0.56 } }], expression: [{ frame: 0, expression: grid === "connected" ? "happy" : "surprised" }], lookAt: [{ frame: 0, target: "tv" }] }],
    electrical: key(hybrid(grid, 0, 3.2, 0.3, 0.6)),
  });
const ep = {
  schemaVersion: 1,
  id: "ep004-assets-review",
  title: "EP004 Stage 2 asset review (internal)",
  aspectRatio: "9:16",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    scene("a1-props", {
      environment: {
        id: "review-studio",
        options: {
          showcase: [
            { prop: "essential-load-board", position: [-0.3, 1.95, -0.6], scale: 1.3 },
            { prop: "water-heater", position: [0.42, 1.95, -0.6], scale: 1.3 },
            { prop: "wifi-router", position: [-0.35, 0.74, 0.1], rotationY: 0.35, scale: 2 },
            { prop: "stand-fan", position: [0.45, 0, 0.0], rotationY: -0.35 },
          ],
          seats: [[-0.35, 0.37, 0.1]],
        },
      },
      lighting: { preset: "midday-sun" },
      camera: { keyframes: [{ frame: 0, position: [0, 1.3, 4.4], target: [0.05, 1.2, 0], fov: 40 }] },
    }),
    living("a2-living-grid", "connected", 1),
    living("a3-living-outage-backup", "outage", 1),
    scene("a4-cutaway-backup-day", { environment: CUT, lighting: { preset: "midday-sun" }, camera: { keyframes: [CUT_WIDE] }, electrical: key(hybrid("outage", 3, 4, 1, 0.5)), energyFlow: { labels: false } }),
    scene("a5-cutaway-boards", { environment: CUT, lighting: { preset: "midday-sun" }, camera: { keyframes: [{ frame: 0, position: [8.2, 2.3, 3.2], target: [6.6, 1.3, -2.8], fov: 42 }] }, electrical: key(hybrid("outage", 3, 4, 1, 0.5)), energyFlow: { labels: false } }),
    scene("a6-street-night-outage", {
      environment: { id: "modern-thai-house", options: { neighbours: true, backupRooms: ["living"] } },
      lighting: { preset: "night" },
      camera: { keyframes: [{ frame: 0, position: [9, 1.9, 12.8], target: [-5, 3.8, 0], fov: 60 }] },
      electrical: key(hybrid("outage", 0, 4, 1, 0.8)),
      energyFlow: { labels: false },
    }),
    scene("a7-street-night-grid", {
      environment: { id: "modern-thai-house", options: { neighbours: true, backupRooms: ["living"] } },
      lighting: { preset: "night" },
      camera: { keyframes: [{ frame: 0, position: [9, 1.9, 12.8], target: [-5, 3.8, 0], fov: 60 }] },
      electrical: key(hybrid("connected", 0, 2, 1, 0.8)),
      energyFlow: { labels: false },
    }),
  ],
};
const out = path.join(root, "src/episodes/review/ep004-assets-review.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
