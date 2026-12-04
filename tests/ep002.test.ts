import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Episode, episodeDurationInFrames, type Scene } from "../src/schemas/episode";
import { deriveEnergyState } from "../src/engine/energy-flow/scenario";
import { deriveFlowLinks } from "../src/engine/energy-flow/links";
import { energyBalanceAt } from "../src/components/EnergyBalance";
import { applyFormat, prepareScene, resolveLineAnchors } from "../src/engine/scene/anchors";
import { renderAspect } from "../src/compositions/EpisodeComposition";
import { LIGHTING_PRESETS } from "../src/engine/lighting/presets";
import { episodeCode } from "../src/cloud/naming";

const root = path.resolve(__dirname, "..");
const load = () => Episode.parse(JSON.parse(fs.readFileSync(path.join(root, "src/episodes/ep002-ongrid-basics.episode.json"), "utf8")));
const onGrid = (pv: number, load: number, exportPermitted = false) => ({
  inverterType: "grid-tied" as const, gridStatus: "connected" as const, solarIrradiance: pv / 5, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: load, backupLoadKw: 0, exportPermitted,
  battery: { present: false, capacityKwh: 10, stateOfCharge: 0.8, maxPowerKw: 5 }, backup: { backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false }, inverterFault: false,
});
const links = (s: ReturnType<typeof onGrid>) => deriveFlowLinks(deriveEnergyState(s), s);

describe("EP002 electrical states (rules engine, grid-tied, no battery)", () => {
  it("balanced 3 kW solar = 3 kW load → grid import 0, grid line inactive", () => {
    const st = deriveEnergyState(onGrid(3, 3));
    expect(st.pvUsedKw).toBe(3);
    expect(st.flows["grid-to-house"].kw).toBe(0);
    const l = links(onGrid(3, 3));
    expect(l.grid.active).toBe(false);
    expect(l.grid.category).toBe("inactive");
    expect(l["pv-inverter"]).toMatchObject({ active: true, kw: 3, category: "solarDC", direction: 1 });
    expect(l["inverter-house"]).toMatchObject({ active: true, kw: 3, category: "inverterAC" });
  });
  it("insufficient solar 1 kW, load 3 kW → grid import 2 kW toward the house", () => {
    const st = deriveEnergyState(onGrid(1, 3));
    expect(st.flows["grid-to-house"].kw).toBe(2);
    expect(st.houseLoadsPowered).toBe(true);
    const l = links(onGrid(1, 3));
    expect(l.grid).toMatchObject({ active: true, kw: 2, direction: 1, category: "utilityGridAC", label: "gridImport" });
  });
  it("permitted export: 5 kW solar, 3 kW load → 2 kW export, grid pulse reversed", () => {
    const st = deriveEnergyState(onGrid(5, 3, true));
    expect(st.pvUsedKw).toBe(5);
    expect(st.flows["inverter-to-grid"].kw).toBe(2);
    expect(links(onGrid(5, 3, true)).grid).toMatchObject({ active: true, kw: 2, direction: -1, label: "gridExport" });
  });
  it("zero export: 5 kW available is curtailed to the 3 kW load; no export", () => {
    const st = deriveEnergyState(onGrid(5, 3, false));
    expect(st.pvAvailableKw).toBe(5);
    expect(st.pvUsedKw).toBe(3);
    expect(st.flows["inverter-to-grid"].kw).toBe(0);
    expect(st.warnings).toContain("pv-curtailed-no-export");
    const l = links(onGrid(5, 3, false));
    expect(l.grid.active).toBe(false);
    expect(l.grid.warning).toBe(false); // curtailment is normal operation, never a red warning
  });
  it("no battery activity in any EP002 state", () => {
    for (const s of [onGrid(3, 3), onGrid(1, 3), onGrid(5, 3, true), onGrid(5, 3, false), onGrid(2, 3)]) {
      const st = deriveEnergyState(s);
      expect(st.flows["inverter-to-battery"].active).toBe(false);
      expect(st.flows["battery-to-inverter"].active).toBe(false);
      expect(links(s).battery.active).toBe(false);
    }
  });
  it("anti-islanding unchanged: an on-grid system stops during a grid outage (EP001), unlike cloud cover", () => {
    const outage = deriveEnergyState({ ...onGrid(5, 3), gridStatus: "outage" });
    expect(outage.warnings).toContain("anti-islanding-shutdown");
    expect(outage.pvUsedKw).toBe(0);
    expect(outage.houseLoadsPowered).toBe(false);
    const cloud = deriveEnergyState(onGrid(1, 3));
    expect(cloud.warnings).not.toContain("anti-islanding-shutdown");
    expect(cloud.inverterMode).toBe("grid-tied");
    expect(cloud.houseLoadsPowered).toBe(true);
  });
});

describe("EP002 episode", () => {
  it("validates, has a production code and an approval-safe draft status", () => {
    const ep = load();
    expect(ep.id).toBe("ep002-ongrid-basics");
    expect(ep.formats).toEqual(["16:9"]);
    expect(episodeCode(ep.id)).toMatchObject({ code: "EP002", tag: "OnGrid_Basics" });
    expect(ep.approval.status).toBe("draft");
    expect(ep.technicalClaims.every((c) => c.status === "needs-human-review" && c.referenceIds.length > 0)).toBe(true);
    // a draft cannot be marked approved while claims are unverified
    expect(Episode.safeParse({ ...ep, approval: { status: "approved", history: [{ status: "approved", by: "x", at: "2026-11-30" }] } }).success).toBe(false);
  });
  it("only Sunny and Ton are cast (Lumi/Nutty stay in the branded outro)", () => {
    expect(load().cast.map((c) => c.characterId).sort()).toEqual(["homeowner_male_01", "sunny"]);
  });
  it("every electrical keyframe is grid-tied with no battery", () => {
    for (const s of load().scenes) for (const k of s.electrical) {
      expect(k.scenario.inverterType).toBe("grid-tied");
      expect(k.scenario.battery.present).toBe(false);
      expect(k.scenario.gridStatus).toBe("connected");
    }
  });
  const timedFile = path.join(root, "public/assets/audio/episodes/ep002-ongrid-basics/timed-cache.json");
  // the timed episode is git-ignored (voice cache machine only); the lock check runs everywhere below
  it.skipIf(!fs.existsSync(timedFile))("timed audio: every line has real audio and the lock keeps the approved timing", () => {
    const timed = Episode.parse(JSON.parse(fs.readFileSync(timedFile, "utf8")));
    const lock = JSON.parse(fs.readFileSync(path.join(root, "src/episodes/timing/ep002-ongrid-basics.timing.json"), "utf8"));
    expect(Object.keys(lock.lines)).toHaveLength(18);
    for (const s of timed.scenes) {
      for (const d of s.dialogue) {
        expect(d.audio?.source).toBe("elevenlabs");
        expect(lock.lines[d.id].durationMs).toBe(d.audio!.durationMs);
        // speech never overruns its scene
        expect(d.from! + Math.ceil((d.audio!.durationMs! / 1000) * 30)).toBeLessThanOrEqual(s.durationInFrames);
      }
    }
    expect(episodeDurationInFrames(timed) / 30).toBeGreaterThan(80);
  });
  it("timing lock covers all 18 approved lines", () => {
    const lock = JSON.parse(fs.readFileSync(path.join(root, "src/episodes/timing/ep002-ongrid-basics.timing.json"), "utf8"));
    expect(Object.keys(lock.lines).sort()).toEqual(load().scenes.flatMap((s) => s.dialogue.map((d) => d.id)).sort());
  });
});

describe("line anchors, formats and the energy-balance panel", () => {
  const sceneOf = (id: string) => load().scenes.find((s) => s.id === id)! as Scene;
  const timedScene = (id: string): Scene => {
    const s = structuredClone(sceneOf(id));
    s.dialogue.forEach((d, i) => (d.from = 100 + i * 200));
    return s;
  };
  it("state changes, lighting, overlays follow dialogue lines", () => {
    const s = resolveLineAnchors(timedScene("s05-cloud-import"));
    expect(s.electrical.map((k) => k.frame)).toEqual([0, 115]); // narr-04 at 100 + offset 15
    expect(s.lighting.transitions[0]).toMatchObject({ frame: 100, preset: "cloud-cover" });
    expect(s.overlays.find((o) => o.id === "not-outage")!.from).toBe(330); // sunny-05 at 300 + 30
  });
  it("untilLine ends the Export card when Sunny starts Zero Export", () => {
    const s = resolveLineAnchors(timedScene("s06-export"));
    const a = s.overlays.find((o) => o.id === "balance-a")!;
    const b = s.overlays.find((o) => o.id === "balance-b")!;
    expect(a.from + a.durationInFrames).toBe(b.from);
    expect(s.electrical.map((k) => [k.frame, k.scenario.exportPermitted])).toEqual([[0, false], [110, true], [500, false]]);
  });
  it("16:9 uses its own camera and overlay anchors; 9:16 keeps the original", () => {
    const s = sceneOf("s04-balanced");
    expect(applyFormat(s, "16:9").camera.keyframes[0]!.position).not.toEqual(s.camera.keyframes[0]!.position);
    expect(applyFormat(s, "16:9").overlays[0]!.anchor).toEqual([0.12, 0.74]);
    expect(prepareScene(s, "9:16").camera).toEqual(s.camera);
    expect(renderAspect(load(), "16:9")).toBe("16:9");
    const ep1 = Episode.parse(JSON.parse(fs.readFileSync(path.join(root, "src/episodes/phase5-blackout-sunny-day.episode.json"), "utf8")));
    expect(() => renderAspect({ ...ep1, formats: [] }, "16:9")).toThrow(/no 16:9 layout/);
  });
  it("balance panel values are derived and blend between states", () => {
    const s = resolveLineAnchors(timedScene("s05-cloud-import"));
    expect(energyBalanceAt(s, 0)).toMatchObject({ solarActual: 3, house: 3, gridImport: 0 });
    const end = energyBalanceAt(s, 400)!;
    expect(end).toMatchObject({ solarActual: 1, house: 3, gridImport: 2, gridExport: 0 });
    const mid = energyBalanceAt(s, 135)!;
    expect(mid.solarActual).toBeGreaterThan(1);
    expect(mid.solarActual).toBeLessThan(3);
    expect(mid.solarActual + mid.gridImport).toBeCloseTo(3, 5); // power balance holds during the blend
    const z = energyBalanceAt(resolveLineAnchors(timedScene("s06-export")), 900)!;
    expect(z).toMatchObject({ solarAvailable: 5, solarActual: 3, curtailed: 2, gridExport: 0 });
  });
  it("cloud-cover still reads as daytime with softer light than midday", () => {
    const c = LIGHTING_PRESETS["cloud-cover"]!;
    const m = LIGHTING_PRESETS["midday-sun"]!;
    expect(c.sun.intensity).toBeLessThan(m.sun.intensity);
    expect(c.ambient.intensity + c.hemisphere.intensity).toBeGreaterThan(m.ambient.intensity + m.hemisphere.intensity);
    expect(c.daylight).toBeGreaterThanOrEqual(0.8);
    expect(c.interiorGlow).toBe(0);
  });
});

describe("per-aspect flow-label placement (generic)", async () => {
  const { applyFormat } = await import("../src/engine/scene/anchors");
  const { activeShotSpec } = await import("../src/engine/scene/SceneView");
  const { Episode } = await import("../src/schemas/episode");
  const fs = await import("node:fs");
  const ep = Episode.parse(JSON.parse(fs.readFileSync("src/episodes/ep002-ongrid-basics.episode.json", "utf8")));
  const s03 = ep.scenes.find((s) => s.id === "s03-inverter")!;
  const s04 = ep.scenes.find((s) => s.id === "s04-balanced")!;

  it("merges formats[aspect].labelAnchors over the scene's label anchors for that aspect only", () => {
    expect(applyFormat(s03, "9:16").energyFlow.labelAnchors?.["inverter-house"]).toEqual([-1.2, 1.17, -2.8]);
    expect(applyFormat(s03, "16:9").energyFlow.labelAnchors).toBeUndefined();
    expect(applyFormat(s04, "9:16").energyFlow.labelAnchors?.["inverter-house"]).toEqual([6.4, 1.9, -2.8]);
    expect(applyFormat(s04, "16:9").camera).toEqual(s04.formats!["16:9"]!.camera);
  });

  it("hides flow labels during a shot marked labels:false (S03 Sunny close-up)", () => {
    expect(activeShotSpec(s03, 0)?.labels).toBeUndefined();
    const sunny = s03.dialogue.find((d) => d.id === "sunny-03")!;
    expect(activeShotSpec({ ...s03, dialogue: s03.dialogue.map((d) => (d.id === "sunny-03" ? { ...d, from: 200 } : d)) }, 250)?.labels).toBe(false);
    expect(sunny).toBeDefined();
  });
});
