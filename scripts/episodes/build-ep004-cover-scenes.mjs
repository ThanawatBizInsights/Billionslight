#!/usr/bin/env node
/**
 * EP004 cover source scenes (owner D10): a night neighbourhood during a blackout — neighbouring houses dark,
 * our house with ONLY the backup (essential-load) room lit, the solar array on the roof, Sunny explaining —
 * plus a battery close-up for the inset. Internal review episode (not published); frames are composed by the
 * SceneCover composition (full-bleed night scene, headline, official logo). Electrical state comes from the
 * rules engine: grid outage, essential-load backup from the battery.
 *   node scripts/episodes/build-ep004-cover-scenes.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use", stateOfCharge: 0.8 };
const BACKUP = { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2, wiring: "essential" };
const outage = { inverterType: "hybrid", gridStatus: "outage", solarIrradiance: 0, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 4, backupLoadKw: 1, exportPermitted: false, battery: BATTERY, backup: BACKUP };
const elec = [{ frame: 0, transitionFrames: 0, scenario: outage }];
const STREET = { id: "modern-thai-house", options: { neighbours: true, backupRooms: ["living", "upper"] } };
// owner feedback 2026-12-05: brighter cover — stronger backup-room glow and a lifted night exposure;
// neighbours and the non-backup ground-floor room stay dark (selective backup still reads).
const COVER_LIGHT = { preset: "night", overrides: { exposure: 1.45, interiorGlow: 1.9, ambient: { intensity: 0.32 }, hemisphere: { intensity: 0.62 }, fill: { intensity: 0.55 } } };
const sunny = (position, rotationY) => ({
  castId: "sunny",
  keyframes: [{ frame: 0, position, rotationY }],
  clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: [-2.0, 2.0, 3.0] } }],
  expression: [{ frame: 0, expression: "happy" }],
  lookAt: [{ frame: 0, target: [12.5, 1.4, 12.5] }],
});
const street = (id, cam, pos) => ({
  id,
  durationInFrames: 30,
  environment: STREET,
  lighting: COVER_LIGHT,
  camera: { keyframes: [{ frame: 0, ...cam }] },
  characters: [sunny(pos, 0.35)],
  electrical: elec,
  energyFlow: { hidden: ["pv-inverter", "inverter-house", "inverter-backup", "grid", "battery"] },
});
const ep = {
  schemaVersion: 1,
  id: "ep004-cover-scenes",
  title: "EP004 cover scenes (internal)",
  aspectRatio: "9:16",
  formats: ["16:9", "4:5"],
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }],
  branding: { showLogo: false },
  scenes: [
    street("street-9x16", { position: [12.5, 1.4, 12.5], target: [-5, 4.2, 0], fov: 62 }, [7.8, 0, 10.2]),
    street("street-4x5", { position: [12.5, 1.4, 12.5], target: [-5, 4.0, 0], fov: 58 }, [7.8, 0, 10.2]),
    street("street-16x9", { position: [13, 1.5, 13.5], target: [-6, 3.8, 0], fov: 50 }, [9.2, 0, 10.0]),
    {
      id: "battery-backup",
      durationInFrames: 30,
      environment: { id: "garage-service-area", options: { system: "hybrid", battery: true } },
      lighting: { preset: "night", overrides: { exposure: 1.4, ambient: { intensity: 0.34 } } },
      camera: { keyframes: [{ frame: 0, position: [0.6, 1.25, 0.2], target: [-0.75, 0.85, -2.9], fov: 40 }] },
      electrical: elec,
      energyFlow: { labels: false, pathScale: 1.6 },
    },
  ],
};
const out = path.join(root, "src/episodes/review/ep004-cover-scenes.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
