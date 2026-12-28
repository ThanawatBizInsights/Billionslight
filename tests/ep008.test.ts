/**
 * EP008 Inverter_Comparison — module-level PV model, per-house systems and episode data (brief §12).
 *  - model: identical unshaded output, module generation, string configuration, shading inputs, bypass diodes + global
 *    MPPT, MPPT grouping, microinverter units + unit limits, efficiency, central-inverter clipping.
 *  - systems: two independent instances under one scenario; power balance; DC/AC flows per house (prefixed cables);
 *    monitoring values = model values; moving shadow ↔ shading inputs.
 *  - episode: identity, 24 approved lines in order, house-first opening, technical wording rules, claims.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode, type Scene } from "../src/schemas/episode";
import { deriveEnergyState } from "../src/engine/energy-flow/scenario";
import { simulateArray, seriesMpp, shadeFromEllipse, shadowAt, type PvArrayInput } from "../src/engine/energy-flow/pv-array";
import { sampleFlowLinks, systemIdsOf, systemKeys } from "../src/engine/energy-flow/timeline";
import { prepareScene } from "../src/engine/scene/anchors";
import { applyDialogueTiming } from "../src/engine/audio/timing";
import { arrayAt } from "../src/components/InverterOverlays";
import { sampleEnvironmentState } from "../src/engine/scene/SceneView";
import { SOLAR_HOUSE_MODULES } from "../src/engine/environments/ModernSolarHouse";
import { ENVIRONMENTS } from "../src/engine/environments/registry";
import { episodeCode } from "../src/cloud/naming";

const arr = (architecture: PvArrayInput["architecture"], extra: Partial<PvArrayInput> = {}): PvArrayInput => ({ architecture, modules: 10, moduleRatedW: 500, ...extra });
const scen = (pvArray: PvArrayInput, extra = {}) =>
  ({
    inverterType: "grid-tied", gridStatus: "connected", solarIrradiance: 1, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 4.85, exportPermitted: false,
    backupLoadKw: 0.8, inverterFault: false, battery: { present: false }, backup: { backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false }, pvArray, ...extra,
  }) as never;

describe("module-level PV model (simplified, illustrative)", () => {
  it("identical unshaded arrays give identical output for string and micro", () => {
    const s = simulateArray(arr("string"), 1);
    const m = simulateArray(arr("micro"), 1);
    expect([s.dcW, m.dcW]).toEqual([5000, 5000]);
    expect([s.acW, m.acW]).toEqual([4850, 4850]);
    expect(s.mismatchW).toBe(0);
    expect(s.modules.every((x) => x.operatingW === 500 && x.bypassed === 0)).toBe(true);
  });

  it("module generation scales with sunlight and temperature", () => {
    expect(simulateArray(arr("micro"), 0.5).dcW).toBe(2500);
    const hot = simulateArray(arr("micro", { cellTempC: 45 }), 1);
    expect(hot.dcW).toBeCloseTo(5000 * (1 - 0.0035 * 20), 0);
  });

  it("bypass diodes + global MPPT: one shaded cell group does not stop the string", () => {
    const sh = { shading: { 0: [1, 0, 0] } };
    const s = simulateArray(arr("string", sh), 1);
    const m = simulateArray(arr("micro", sh), 1);
    // shaded group bypassed: 29 of 30 groups at full current
    expect(s.dcW).toBeCloseTo((5000 * 29) / 30, 0);
    expect(s.modules[0]!.bypassed).toBe(1);
    expect(s.dcW).toBeGreaterThan(4500); // never "one shaded panel stops the string"
    // micro: module 0 also produces less (its tracker finds the same best point) — not zero loss
    expect(m.dcW).toBeLessThan(5000);
  });

  it("whole-module shade: both lose output; string loses more than micro; micro does not eliminate the loss", () => {
    const sh = { shading: { 3: 1 } };
    const s = simulateArray(arr("string", sh), 1);
    const m = simulateArray(arr("micro", sh), 1);
    expect(m.dcW).toBeCloseTo(4500 + 500 * 0.2, 0); // diffuse light still reaches the shaded module
    expect(s.dcW).toBe(4500); // module bypassed at the string's best point
    expect(s.dcW).toBeLessThan(m.dcW);
    expect(m.dcW).toBeLessThan(5000);
  });

  it("series MPP picks the best of all local peaks", () => {
    expect(seriesMpp([1, 1, 1, 0.2])).toEqual({ current: 1, power: 3 });
    expect(seriesMpp([0.9, 0.9, 0.9, 0.9])).toEqual({ current: 0.9, power: 3.6 });
  });

  it("MPPT grouping: a second input isolates the shaded string (also an optimizer reduces mismatch)", () => {
    const sh = { 0: [0.6, 0.6, 0.6], 1: [0.6, 0.6, 0.6] };
    const one = simulateArray(arr("string", { shading: sh }), 1);
    const two = simulateArray(arr("string", { shading: sh, mpptInputs: [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9]] }), 1);
    const opt = simulateArray(arr("optimizer", { shading: sh }), 1);
    expect(two.groups.map((g) => g.id)).toEqual(["mppt-1", "mppt-2"]);
    expect(two.dcW).toBeGreaterThanOrEqual(one.dcW);
    expect(opt.dcW).toBeGreaterThan(one.dcW);
    expect(opt.dcW).toBeLessThan(5000);
  });

  it("micro units may serve several modules and have their own AC limit", () => {
    const quad = simulateArray(arr("micro", { modules: 8, units: [[0, 1, 2, 3], [4, 5, 6, 7]], unitRatedW: 1800 }), 1);
    expect(quad.groups).toHaveLength(2);
    expect(quad.groups[0]!.modules).toEqual([0, 1, 2, 3]);
    expect(quad.groups[0]!.acW).toBe(1800);
    expect(quad.unitClippedW).toBeCloseTo(2 * (2000 * 0.97 - 1800), 0);
  });

  it("efficiency is one illustrative number per run, applied DC → AC", () => {
    expect(simulateArray(arr("string", { efficiency: 0.95 }), 1).acW).toBe(4750);
  });

  it("the rules engine uses the model's AC and still clips at the central inverter rating", () => {
    expect(deriveEnergyState(scen(arr("string"))).pvAvailableKw).toBe(4.85);
    const big = deriveEnergyState(scen(arr("string", { modules: 14 }), { householdLoadKw: 9 }));
    expect(big.pvUsedKw).toBeLessThanOrEqual(5);
    expect(big.flows["grid-to-house"].kw).toBeCloseTo(9 - big.pvUsedKw, 2);
  });
});

describe("shadow → shading", () => {
  it("is deterministic, only lists shaded modules and grows as the shadow moves in", () => {
    const path0 = { from: [-5, -1.5] as [number, number], to: [-2.5, -1.4] as [number, number], rx: 1.3, rz: 1.0 };
    const a = shadeFromEllipse(SOLAR_HOUSE_MODULES, shadowAt(path0, 1));
    expect(a).toEqual(shadeFromEllipse(SOLAR_HOUSE_MODULES, shadowAt(path0, 1)));
    expect(Object.keys(shadeFromEllipse(SOLAR_HOUSE_MODULES, shadowAt(path0, 0)))).toEqual([]);
    expect(Object.keys(a).length).toBeGreaterThan(1);
    expect(Object.keys(a)).not.toContain("4"); // far end of the array stays clear
    expect(shadeFromEllipse(SOLAR_HOUSE_MODULES, null)).toEqual({});
  });
});

// ------------------------------------------------------------------ episode
const raw = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "../src/episodes/ep008-inverter-comparison.episode.json"), "utf8")));
const timed = applyDialogueTiming({ ...raw, scenes: raw.scenes.map((s) => ({ ...s, dialogue: s.dialogue.map((d) => ({ ...d, durationInFrames: 200 })) })) });
const prepared = Object.fromEntries(timed.scenes.map((s) => [s.id, prepareScene(s, "9:16")])) as Record<string, Scene>;

describe("two independent systems under one environment", () => {
  it("every scene defines houses a (string) and b (micro) with the same modules, sun and load", () => {
    for (const s of raw.scenes) {
      expect(systemIdsOf(s.electrical as never)).toEqual(["a", "b"]);
      for (const k of s.electrical) {
        const a = k.systems!.a!.pvArray!;
        const b = k.systems!.b!.pvArray!;
        expect([a.architecture, b.architecture]).toEqual(["string", "micro"]);
        expect([a.modules, a.moduleRatedW]).toEqual([b.modules, b.moduleRatedW]);
        expect(a.shading ?? {}).toEqual(b.shading ?? {}); // same shade on both roofs
      }
    }
  });

  it("instances are independent: shading house a never changes house b", () => {
    const keys = [{ frame: 0, transitionFrames: 0, scenario: raw.scenes[0]!.electrical[0]!.scenario, systems: { a: { pvArray: arr("string", { shading: { 0: 1 } }) }, b: { pvArray: arr("micro") } } }];
    const a = sampleFlowLinks(systemKeys(keys as never, "a"), 0)!;
    const b = sampleFlowLinks(systemKeys(keys as never, "b"), 0)!;
    expect(b.state.pvAvailableKw).toBe(4.85);
    expect(a.state.pvAvailableKw).toBeLessThan(4.85);
  });

  it("power balance per house in every keyframe; clear sky = no import, shade = import covers the gap", () => {
    for (const s of raw.scenes)
      for (const id of ["a", "b"]) {
        for (const k of systemKeys(s.electrical as never, id)) {
          const st = deriveEnergyState(k.scenario);
          expect(st.pvUsedKw + st.flows["grid-to-house"].kw).toBeCloseTo(st.servedDemandKw, 2);
          expect(st.flows["inverter-to-grid"].kw).toBe(0); // export never assumed
        }
      }
    const clear = deriveEnergyState(systemKeys(raw.scenes[0]!.electrical as never, "a")[0]!.scenario);
    expect(clear.flows["grid-to-house"].active).toBe(false);
  });

  it("twin cutaway draws each house's own DC / AC flows on prefixed cables", () => {
    const env = ENVIRONMENTS["twin-cutaway-houses"]!;
    const s = raw.scenes.find((x) => x.id === "oC-cutaway")!;
    const cables = typeof env.cables === "function" ? env.cables(s.environment.options) : env.cables;
    for (const k of ["a", "b"]) {
      expect(cables[`${k}/pv-to-inverter`], k).toBeTruthy();
      expect(cables[`${k}/inverter-to-house`], k).toBeTruthy();
    }
    // house B's DC run stays on the roof (microinverters); house A's goes down to the central inverter
    const yMin = (id: string) => Math.min(...cables[id]!.map((p) => p[1]));
    expect(yMin("b/pv-to-inverter")).toBeGreaterThan(yMin("a/pv-to-inverter"));
    for (const id of ["a", "b"]) {
      const l = sampleFlowLinks(systemKeys(s.electrical as never, id), 0)!;
      expect(l.links["pv-inverter"].category).toBe("solarDC");
      expect(l.links["inverter-house"].category).toBe("inverterAC");
    }
  });

  it("monitoring values are the model's values; the example fault is highlighted only per module", () => {
    const s = prepared["s06-monitoring"]!;
    const a = arrayAt(s, "a", s.durationInFrames - 1)!;
    const b = arrayAt(s, "b", s.durationInFrames - 1)!;
    expect(a.acW).toBe(simulateArray(a.input, 1).acW);
    expect(b.modules.reduce((m, x) => (x.operatingW < m.operatingW ? x : m)).index).toBe(7);
    expect(a.groups).toHaveLength(1); // one String: system level cannot point at module 7
  });

  it("the moving shadow and the shading inputs come from the same path (S05)", () => {
    const s = prepared["s05-shading"]!;
    const p = s.environment.options.roofShadow as { from: [number, number]; to: [number, number]; rx: number; rz: number };
    expect(p).toBeTruthy();
    const keys = [...s.electrical].sort((x, y) => x.frame - y.frame);
    let last = 0;
    for (const k of keys) {
      const end = k.frame + k.transitionFrames;
      const t = sampleEnvironmentState(s, { shadow: 0 }, end).shadow!;
      expect(k.systems!.a!.pvArray!.shading ?? {}).toEqual(shadeFromEllipse(SOLAR_HOUSE_MODULES, shadowAt(p, t)));
      const st = simulateArray(k.systems!.a!.pvArray!, 1);
      const mi = simulateArray(k.systems!.b!.pvArray!, 1);
      expect(st.dcW).toBeLessThanOrEqual(mi.dcW + 1e-9); // string never beats micro here
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
    expect(last).toBe(1);
    // shaded modules produce less on BOTH houses at full shadow
    const fin = keys.at(-1)!;
    expect(simulateArray(fin.systems!.b!.pvArray!, 1).dcW).toBeLessThan(5000);
  });
});

describe("EP008 episode", () => {
  it("identity and the 24 approved lines in script order", () => {
    expect(raw.id).toBe("ep008-inverter-comparison");
    expect(episodeCode(raw.id).code).toBe("EP008");
    const ids = raw.scenes.flatMap((s) => s.dialogue.map((d) => d.id));
    expect(ids).toEqual([
      "narr-o1", "narr-o2", "narr-o3", "ton-o1", "sunny-o1", "narr-01", "sunny-01", "narr-02", "narr-03", "sunny-02", "ton-01", "sunny-03",
      "narr-04", "narr-05", "ton-02", "sunny-04", "narr-06", "narr-07", "sunny-05", "ton-03", "sunny-06", "ton-04", "sunny-07", "narr-08",
    ]);
  });

  it("house-first opening: both houses, no characters, narration at once; cutaway by C; characters by D", () => {
    const [a, c, d] = raw.scenes;
    expect(a!.environment.id).toBe("twin-solar-houses");
    expect(a!.camera.shots[0]!.preset).toBe("house-aerial");
    expect(a!.characters).toHaveLength(0);
    expect(a!.dialogue[0]!.from).toBeLessThanOrEqual(6);
    expect(c!.environment.id).toBe("twin-cutaway-houses");
    expect(d!.characters.length).toBe(2);
  });

  it("technical wording rules (brief): no absolute shading / safety / cost claims, no brands, no percentages", () => {
    const text = JSON.stringify(raw.scenes);
    expect(text).not.toMatch(/Enphase|Hoymiles|SMA|Fronius|Huawei|Tesla|บาท/);
    expect(text).not.toMatch(/\d+\s?%/);
    expect(text).not.toMatch(/ปลอดภัยกว่าเสมอ|หยุดทั้งชุด|ไม่มีผลกระทบ|ไม่เสียเลย/);
    // micro is never said to remove shading loss; one unit may serve several modules
    expect(text).toMatch(/หลายแผง/);
    expect(text).toMatch(/ยังผลิตได้น้อยกว่า/);
    // optimizers / multiple MPPT are mentioned as alternatives
    expect(text).toMatch(/Optimizer/);
  });

  it("no technician or temp-engineer appears (no approved model; D7 flagged)", () => {
    for (const s of raw.scenes) for (const c of s.characters) expect(["sunny", "ton"]).toContain(c.castId);
  });

  it("claims cite existing references and stay needs-human-review", () => {
    const refs = new Set(raw.references.map((r) => r.id));
    for (const c of raw.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      for (const r of c.referenceIds) expect(refs.has(r), `${c.id} → ${r}`).toBe(true);
    }
    const claimIds = new Set(raw.technicalClaims.map((c) => c.id));
    for (const s of raw.scenes) for (const id of s.claimIds) expect(claimIds.has(id), id).toBe(true);
  });
});

describe("EP008 16:9 recomposition (2026-12-16)", () => {
  const ep16 = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/episodes/ep008-inverter-comparison.episode.json"), "utf8"));
  it("lists 16:9 and every scene carries a landscape camera with the same line anchors", () => {
    expect(ep16.formats).toEqual(["16:9"]);
    for (const s of ep16.scenes) {
      if (s.id === "s04-micro" || s.id === "s02-dc-ac") continue; // single-house close framings work in both aspects
      const land = s.formats?.["16:9"]?.camera?.shots;
      expect(land?.length, s.id).toBe(s.camera.shots.length);
      land.forEach((sh: { onLine?: string; from: number }, i: number) => {
        expect(sh.onLine ?? null, s.id).toBe(s.camera.shots[i].onLine ?? null);
        expect(sh.from, s.id).toBe(s.camera.shots[i].from);
      });
    }
  });
  it("landscape: module grids sit above their own house; cards and monitors in the left column", () => {
    for (const s of ep16.scenes)
      for (const o of s.overlays) {
        const a = o.layouts?.["16:9"]?.anchor;
        if (o.kind === "module-grid" && s.id === "s05-shading") expect(a[0] < 0.5).toBe(o.system === "a");
        if (["summary-cards", "monitor-card"].includes(o.kind)) expect(a?.[0], `${s.id}/${o.id}`).toBeLessThanOrEqual(0.3);
      }
  });
});

describe("EP008 16:9 captions stay clear of the subtitles", () => {
  const ep16 = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/episodes/ep008-inverter-comparison.episode.json"), "utf8"));
  it("every label anchored low in 9:16 has a 16:9 position above the subtitle band", () => {
    for (const s of ep16.scenes)
      for (const o of s.overlays)
        if (o.kind === "label" && o.anchor[1] >= 0.75) expect(o.layouts?.["16:9"]?.anchor?.[1], `${s.id}/${o.id}`).toBeLessThan(0.75);
  });
});
