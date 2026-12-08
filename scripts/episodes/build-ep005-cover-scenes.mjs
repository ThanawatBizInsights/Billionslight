#!/usr/bin/env node
/**
 * EP005 cover source scenes: night, grid outage, Sunny and Ton beside the 10 kWh battery stack in the garage
 * (the episode's hook setting), plus the night cutaway house (essential loads on battery) for the inset.
 * Internal review episode (not published); frames are composed by the SceneCover composition.
 * Electrical state comes from the rules engine (same scenario as EP005 S01: battery is the only source).
 *   node scripts/episodes/build-ep005-cover-scenes.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ESSENTIAL = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2, wiring: "essential" };
const scenario = { inverterType: "hybrid", gridStatus: "outage", solarIrradiance: 0, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 1, backupLoadKw: 1, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: 1 }, backup: ESSENTIAL };
const elec = [{ frame: 0, transitionFrames: 0, scenario }];
const LIGHT = { preset: "night" };
const GARAGE = { id: "garage-service-area", options: { system: "hybrid", battery: true } };
const chars = (camPos, portrait = false) => portrait ? [
  { castId: "ton", keyframes: [{ frame: 0, position: [0.2, 0, -2.05], rotationY: -0.5 }], expression: [{ frame: 0, expression: "curious" }], clips: [{ clip: "scratch-head", from: 0, durationInFrames: 60 }], lookAt: [{ frame: 0, target: [-0.4, 0.9, -2.7] }] },
  { castId: "sunny", keyframes: [{ frame: 0, position: [-1.05, 0, -1.35], rotationY: 0.35 }], expression: [{ frame: 0, expression: "happy" }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: [-0.4, 0.9, -2.7], hand: "left" } }], lookAt: [{ frame: 0, target: camPos }] },
] : [
  { castId: "ton", keyframes: [{ frame: 0, position: [0.55, 0, -1.35], rotationY: -0.55 }], expression: [{ frame: 0, expression: "curious" }], clips: [{ clip: "scratch-head", from: 0, durationInFrames: 60 }], lookAt: [{ frame: 0, target: [-0.85, 1.1, -2.9] }] },
  { castId: "sunny", keyframes: [{ frame: 0, position: [1.45, 0, -1.0], rotationY: 0.1 }], expression: [{ frame: 0, expression: "happy" }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: [-0.85, 1.0, -2.9] } }], lookAt: [{ frame: 0, target: camPos }] },
];
const BAT = [-0.4, 0.9, -2.5];
const garage = (id, params, portrait = false) => ({ id, durationInFrames: 30, environment: GARAGE, lighting: LIGHT, camera: { shots: [{ from: 0, preset: "orbit-around-equipment", subject: params.subject ?? BAT, params: { orbit: 0, ...params }, labels: false }] }, characters: chars([4, 1.3, 2], portrait), electrical: elec, energyFlow: { labels: false, pathScale: 1.6 } });
const ep = {
  schemaVersion: 1, id: "ep005-cover-scenes", title: "EP005 cover scenes (internal)", aspectRatio: "9:16", formats: ["16:9", "4:5"], fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    // portrait: group left of centre and below the headline gradient (the detail inset sits bottom-right)
    garage("garage-9x16", { subject: [0.05, 1.7, -1.9], distance: 4.6, height: -0.55, azimuth: 0.05, fov: 64 }, true),
    garage("garage-4x5", { subject: [0.15, 1.6, -1.9], distance: 5.0, height: -0.5, azimuth: 0.05, fov: 58 }, true),
    // landscape: headline on the left, group on the right
    garage("garage-16x9", { subject: [-1.1, 1.0, -2.0], distance: 5.0, height: -0.2, azimuth: 0.15, fov: 54 }),
    { id: "cutaway", durationInFrames: 30, environment: { id: "energy-cutaway-house", options: { system: "hybrid", battery: true, backupLoads: ["fridge", "light-living", "fan", "router"], extraAppliances: ["router", "water-heater"], essentialBoard: true } },
      lighting: { preset: "night", overrides: { exposure: 1.4, interiorGlow: 1.8 } },
      camera: { shots: [{ from: 0, preset: "interior-cutaway", subject: [1.2, 1.5, 0.5], params: { distance: 24, height: 12, azimuth: 0.3892, fov: 30, push: 0 }, labels: false }] },
      electrical: elec, energyFlow: { labels: false, pathScale: 1.8 } },
  ],
};
const out = path.join(root, "src/episodes/review/ep005-cover-scenes.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
