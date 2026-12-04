#!/usr/bin/env node
/**
 * YouTube 16:9 thumbnail source scenes for EP001 and EP002 (internal review episode, not
 * published). Real 3D renders of the approved Sunny/Ton models and episode environments; the
 * YouTubeThumbnail composition adds the Thai headline and the official logo.
 *   node scripts/episodes/build-youtube-thumbnail-scenes.mjs
 * Stills: frame 20 of each scene (mid-gesture).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ongrid = (grid, irr) => ({ inverterType: "grid-tied", gridStatus: grid, solarIrradiance: irr, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 2.5, backupLoadKw: 0, exportPermitted: false });
const ep = {
  schemaVersion: 1,
  id: "yt-thumbnail-scenes",
  title: "YouTube thumbnail scenes EP001/EP002 (internal)",
  aspectRatio: "16:9",
  fps: 30,
  cast: [{ id: "sunny", characterId: "sunny" }, { id: "ton", characterId: "homeowner_male_01" }],
  branding: { showLogo: false },
  scenes: [
    {
      // EP001: midday blackout indoors; the lamp is off, the rooftop PV beyond the window is sunlit
      id: "ep001-interior",
      durationInFrames: 60,
      environment: { id: "living-room", options: { windowView: "solar-roof" }, states: [{ frame: 0, values: { power: 0, lights: 1 }, transitionFrames: 0 }] },
      lighting: { preset: "midday-sun" },
      camera: { keyframes: [{ frame: 0, position: [0.0, 1.2, 2.3], target: [-0.9, 1.3, -2.4], fov: 52 }] },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: ongrid("outage", 0.95) }],
      energyFlow: { labels: false },
      characters: [
        { castId: "ton", keyframes: [{ frame: 0, position: [0.55, 0, -1.0], rotationY: -0.35 }], clips: [{ clip: "surprised", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "surprised" }], lookAt: [{ frame: 0, target: "floorLamp" }] },
        { castId: "sunny", keyframes: [{ frame: 0, position: [-2.15, 0, 0.05], rotationY: 0.75 }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { hand: "left", yaw: 1.45, pitch: 0.75 } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: { castId: "ton" } }] },
      ],
    },
    {
      // EP002: bright three-quarter view of the solar house (rooftop PV); the approved house keeps
      // its inverter inside the garage, so the inverter is shown as a close-up card (next scene)
      id: "ep002-house",
      durationInFrames: 60,
      environment: { id: "modern-thai-house" },
      lighting: { preset: "bright-morning" },
      camera: { keyframes: [{ frame: 0, position: [12.5, 4.4, 16.5], target: [2.6, 2.4, 0.8], fov: 44 }] },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: ongrid("connected", 0.95) }],
      energyFlow: { labels: false },
      characters: [
        { castId: "sunny", keyframes: [{ frame: 0, position: [6.4, 0, 6.6], rotationY: 0.55 }], clips: [{ clip: "point", from: 0, durationInFrames: 60, params: { target: "arrayCenter", hand: "left" } }], expression: [{ frame: 0, expression: "happy" }], lookAt: [{ frame: 0, target: [12.5, 3, 16.5] }] },
        { castId: "ton", keyframes: [{ frame: 0, position: [7.7, 0, 7.1], rotationY: 0.1 }], clips: [{ clip: "look-upward", from: 0, durationInFrames: 60 }], expression: [{ frame: 0, expression: "curious" }], lookAt: [{ frame: 0, target: "arrayCenter" }] },
      ],
    },
    {
      id: "ep002-inverter",
      durationInFrames: 60,
      environment: { id: "garage-service-area", options: { system: "on-grid" } },
      lighting: { preset: "midday-sun" },
      camera: { shots: [{ from: 0, preset: "equipment-close-up", subject: "inverter", params: { distance: 2.6 } }] },
      electrical: [{ frame: 0, transitionFrames: 0, scenario: ongrid("connected", 0.95) }],
      energyFlow: { labels: false },
    },
  ],
};
const out = path.join(root, "src/episodes/review/yt-thumbnail-scenes.json");
fs.writeFileSync(out, JSON.stringify(ep, null, 2) + "\n");
console.log("wrote", path.relative(root, out));
