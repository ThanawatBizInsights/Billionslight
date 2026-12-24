#!/usr/bin/env node
/**
 * EP004 Stage 1 reference frames (internal review episode, not published): the planned story beats
 * rendered with the EXISTING approved assets and the current rules engine, before any EP004 change.
 *   node scripts/episodes/build-ep004-reference.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const BACKUP = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true };
const hybrid = (grid, pv, load, backupLoad, soc) => ({ inverterType: "hybrid", gridStatus: grid, solarIrradiance: pv / 5, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: backupLoad, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc }, backup: BACKUP });
const key = (scenario) => [{ frame: 0, transitionFrames: 0, scenario }];
const CUT = { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads: ["fridge", "light-living", "fan", "laptop"] } };
const CUT_WIDE = { frame: 0, position: [21.44, 24.49, 45.29], target: [2.5, -2.2, 0.5], fov: 30 };
const LABELS = { labels: true, pathScale: 1.8, labelAnchors: { "inverter-house": [6.4, 1.9, -2.8], "inverter-backup": [6.4, 1.9, -2.8], battery: [7.0, 0.3, -1.0], grid: [9.3, 0.4, 2.6] } };
const scene = (id, extra) => ({ id, durationInFrames: 30, ...extra });
const ep = {
  schemaVersion: 1,
  id: "ep004-reference",
  title: "EP004 reference frames (internal)",
  aspectRatio: "9:16",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    scene("r1-living-normal", {
      environment: { id: "living-room", states: [{ frame: 0, values: { tv: 1, power: 1, lights: 1 }, transitionFrames: 0 }] },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "medium-character", subject: { castId: "ton" }, params: { azimuth: 0.35, relative: true } }] },
      characters: [{ castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 60, blendFrames: 1, params: { seatHeight: 0.56 } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: "tv" }] }],
      electrical: key(hybrid("connected", 3, 4, 1, 0.5)),
    }),
    scene("r2-living-outage", {
      environment: { id: "living-room", states: [{ frame: 0, values: { tv: 0, power: 0 }, transitionFrames: 0 }] },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "ton" }, subject2: { castId: "sunny" }, params: { side: 1 } }] },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [-1.1, 0, -1.35], rotationY: 0.5 }], clips: [{ clip: "sit", from: 0, durationInFrames: 60, blendFrames: 1, params: { seatHeight: 0.56 } }, { clip: "surprised", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "surprised" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [0.65, 0, -0.2], rotationY: -0.5 }], clips: [{ clip: "explain", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
      electrical: key(hybrid("outage", 3, 4, 1, 0.5)),
    }),
    scene("r3-cutaway-normal", { environment: CUT, lighting: { preset: "midday-sun" }, camera: { keyframes: [CUT_WIDE] }, electrical: key(hybrid("connected", 3, 4, 1, 0.5)), energyFlow: LABELS }),
    scene("r4-cutaway-backup-day", { environment: CUT, lighting: { preset: "midday-sun" }, camera: { keyframes: [CUT_WIDE] }, electrical: key(hybrid("outage", 3, 4, 1, 0.5)), energyFlow: LABELS }),
    scene("r5-garage-backup", {
      environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: [-0.85, 0.95, -2.9], params: { distance: 4.6, height: 0.3, azimuth: 0, fov: 50, orbit: 0 }, labels: false }] },
      characters: [{ castId: "sunny", keyframes: [{ frame: 0, position: [0.5, 0, -1.3], rotationY: -0.2 }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: "inverter" } }], expression: [{ frame: 0, expression: "happy" }] }],
      electrical: key(hybrid("outage", 3, 4, 1, 0.5)),
      energyFlow: { labels: false },
    }),
    scene("r6-cutaway-backup-night", { environment: CUT, lighting: { preset: "night" }, camera: { keyframes: [CUT_WIDE] }, electrical: key(hybrid("outage", 0, 4, 1, 0.6)), energyFlow: LABELS }),
    scene("r7-exterior-night-outage", {
      environment: { id: "modern-thai-house" },
      lighting: { preset: "power-outage" },
      camera: { keyframes: [{ frame: 0, position: [9.5, 3.2, 17.5], target: [2.0, 3.0, 2.0], fov: 46 }] },
      characters: [
        { castId: "sunny", keyframes: [{ frame: 0, position: [4.3, 0, 8.6], rotationY: 0.3 }], clips: [{ clip: "explain", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
        { castId: "ton", keyframes: [{ frame: 0, position: [5.6, 0, 9.0], rotationY: -0.4 }], clips: [{ clip: "look-upward", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }] },
      ],
      electrical: key(hybrid("outage", 0, 4, 1, 0.6)),
      energyFlow: { labels: false },
    }),
    scene("r8-summary-day", {
      environment: { id: "modern-thai-house" },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "two-character", subject: { castId: "sunny" }, subject2: { castId: "ton" }, params: { side: -1 } }] },
      characters: [
        { castId: "sunny", keyframes: [{ frame: 0, position: [3.9, 0, 7.8], rotationY: -0.35 }], clips: [{ clip: "thumbs-up", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
        { castId: "ton", keyframes: [{ frame: 0, position: [2.6, 0, 7.6], rotationY: 0.4 }], clips: [{ clip: "nod", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "sunny" } }] },
      ],
      electrical: key(hybrid("connected", 4, 2, 1, 0.8)),
      energyFlow: { labels: false },
    }),
  ],
};
const out = path.join(root, "src/episodes/review/ep004-reference.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
