/**
 * EP007 Zero_Export — engine extensions, new overlays and episode data.
 *  - rules engine: export limit at the grid connection point, signed grid-point power, curtailment = available − actual,
 *    never simultaneous import + export, zero export ≠ anti-islanding (separate branches).
 *  - the Stage 1 power-balance table (S02–S07) reproduced exactly from the scenarios.
 *  - overlays: CT reading text/sign, priority order, compare-card values derived per scenario.
 *  - world values: available / actual / curtailed / grid point.
 *  - the episode: identity, 21 approved lines in script order, house-first opening, battery fills in S07, claims cite refs.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode, type Scene } from "../src/schemas/episode";
import { deriveEnergyState } from "../src/engine/energy-flow/scenario";
import { prepareScene } from "../src/engine/scene/anchors";
import { applyDialogueTiming } from "../src/engine/audio/timing";
import { caseValues, gridPointState, gridPointText, priorityOf } from "../src/components/ExportOverlays";
import { energyBalanceAt } from "../src/components/EnergyBalance";
import { formatWorldValue, worldValue } from "../src/engine/energy-flow/WorldTags";
import { sampleFlowLinks } from "../src/engine/energy-flow/timeline";
import { episodeCode } from "../src/cloud/naming";

const BATTERY = { present: true, capacityKwh: 10, maxPowerKw: 5, maxChargeKw: 5, maxDischargeKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" as const };
const base = { gridStatus: "connected" as const, pvRatedKw: 5, inverterRatedKw: 5, backupLoadKw: 0.8, inverterFault: false, backup: { backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false } };
const ongrid = (irr: number, houseKw: number, exportPermitted: boolean, extra = {}) =>
  ({ ...base, inverterType: "grid-tied" as const, solarIrradiance: irr, householdLoadKw: houseKw, exportPermitted, battery: { present: false }, ...extra }) as never;
const hybrid = (irr: number, houseKw: number, soc: number) =>
  ({ ...base, inverterType: "hybrid" as const, solarIrradiance: irr, householdLoadKw: houseKw, exportPermitted: false, battery: { ...BATTERY, stateOfCharge: soc } }) as never;

const bal = (s: never) => {
  const st = deriveEnergyState(s);
  return {
    available: st.pvAvailableKw, actual: st.pvUsedKw, house: st.servedDemandKw, imp: st.flows["grid-to-house"].kw,
    exp: st.flows["inverter-to-grid"].kw, charge: st.flows["inverter-to-battery"].kw, unused: st.pvCurtailedKw, point: st.gridPointKw, warnings: st.warnings,
  };
};

describe("rules engine: zero export, export limit, grid point", () => {
  it("reproduces the Stage 1 power-balance table", () => {
    const rows: [string, never, number[]][] = [
      // available, actual, house, import, export, charge, unused
      ["S02", ongrid(0.4, 2, true), [2, 2, 2, 0, 0, 0, 0]],
      ["S03", ongrid(1, 2, true), [5, 5, 2, 0, 3, 0, 0]],
      ["S04", ongrid(1, 2, false), [5, 2, 2, 0, 0, 0, 3]],
      ["S05-A", ongrid(1, 2, false), [5, 2, 2, 0, 0, 0, 3]],
      ["S05-B", ongrid(1, 4, false), [5, 4, 4, 0, 0, 0, 1]],
      ["S05-C", ongrid(1, 6, false), [5, 5, 6, 1, 0, 0, 0]],
      ["S06", hybrid(1, 2, 0.6), [5, 5, 2, 0, 0, 3, 0]],
      ["S07", hybrid(1, 2, 1), [5, 2, 2, 0, 0, 0, 3]],
    ];
    for (const [name, s, want] of rows) {
      const b = bal(s);
      expect([b.available, b.actual, b.house, b.imp, b.exp, b.charge, b.unused], name).toEqual(want);
      // balance: actual + import = house + charge + export; available = actual + unused
      expect(b.actual + b.imp, name).toBeCloseTo(b.house + b.charge + b.exp, 6);
      expect(b.available, name).toBeCloseTo(b.actual + b.unused, 6);
      expect(b.imp > 0 && b.exp > 0, name).toBe(false);
    }
  });

  it("grid point: + import, − export, 0 under zero export", () => {
    expect(bal(ongrid(1, 2, true)).point).toBe(-3);
    expect(bal(ongrid(1, 6, false)).point).toBe(1);
    expect(bal(ongrid(1, 2, false)).point).toBe(0);
    expect(bal(hybrid(1, 2, 0.6)).point).toBe(0);
  });

  it("export limit caps export at the connection point; the rest is reduced output", () => {
    const b = bal(ongrid(1, 2, true, { exportLimitKw: 1 }));
    expect([b.actual, b.exp, b.unused, b.point]).toEqual([3, 1, 2, -1]);
    expect(b.warnings).toContain("export-limited");
    expect(bal(ongrid(1, 2, true, { exportLimitKw: 0 })).exp).toBe(0);
    // no limit set → unchanged earlier behaviour (EP001–EP006 never set exportLimitKw)
    expect(bal(ongrid(1, 2, true)).warnings).not.toContain("export-limited");
  });

  it("zero export is not anti-islanding: during an outage the grid-tied inverter stops regardless of the export setting", () => {
    for (const exportPermitted of [true, false]) {
      const st = deriveEnergyState({ ...(ongrid(1, 2, exportPermitted) as object), gridStatus: "outage" } as never);
      expect(st.warnings).toContain("anti-islanding-shutdown");
      expect(st.pvUsedKw).toBe(0);
      expect(st.gridPointKw).toBe(0);
    }
    expect(bal(ongrid(1, 2, false)).warnings).toContain("pv-curtailed-no-export");
    expect(bal(ongrid(1, 2, false)).warnings).not.toContain("anti-islanding-shutdown");
  });
});

describe("overlays and world values", () => {
  it("CT reading text and state", () => {
    expect(gridPointText(-3)).toBe("−3.0 kW");
    expect(gridPointText(1)).toBe("+1.0 kW");
    expect(gridPointText(-0.01)).toBe("0.0 kW");
    expect(gridPointState(0).text).toBe("ไม่มีไฟไหลเข้า-ออก");
    expect(gridPointState(-3).text).toBe("ส่งไฟออกสู่ระบบการไฟฟ้า");
    expect(formatWorldValue("gridPointKw", -3)).toBe("−3.0 kW");
    expect(formatWorldValue("gridPointKw", 0.02)).toBe("0.0 kW");
  });

  it("priority card: house → battery → reduced output (zero export); battery full is noted", () => {
    const sc = (s: never) => ({ electrical: [{ frame: 0, transitionFrames: 0, scenario: s }] }) as unknown as Scene;
    const charging = priorityOf(energyBalanceAt(sc(hybrid(1, 2, 0.6)), 0)!, hybrid(1, 2, 0.6));
    expect(charging.map((p) => [p.key, p.kw, p.active])).toEqual([["house", 2, true], ["battery", 3, true], ["reduce", 0, false]]);
    const full = priorityOf(energyBalanceAt(sc(hybrid(1, 2, 1)), 0)!, hybrid(1, 2, 1));
    expect(full.map((p) => [p.key, p.kw, p.active])).toEqual([["house", 2, true], ["battery", 0, false], ["reduce", 3, true]]);
    expect(full[1]!.note).toBe("แบตเตอรี่เต็ม");
    const exp = priorityOf(energyBalanceAt(sc(ongrid(1, 2, true)), 0)!, ongrid(1, 2, true));
    expect(exp.map((p) => p.key)).toEqual(["house", "export", "reduce"]);
    expect(exp[1]!.kw).toBe(3);
  });

  it("compare cards derive every number from their scenario", () => {
    expect(caseValues(ongrid(1, 2, true))).toMatchObject({ actual: 5, house: 2, exportKw: 3, unused: 0 });
    expect(caseValues(ongrid(1, 2, false))).toMatchObject({ actual: 2, house: 2, exportKw: 0, unused: 3 });
    expect(caseValues(hybrid(1, 2, 0.6))).toMatchObject({ actual: 5, house: 2, charge: 3, unused: 0 });
  });

  it("world values: available vs actual vs unused, signed grid point (cross-faded)", () => {
    const keys = [
      { frame: 0, transitionFrames: 0, scenario: ongrid(1, 2, true) },
      { frame: 10, transitionFrames: 20, scenario: ongrid(1, 2, false) },
    ] as never;
    const at = (f: number) => {
      const links = sampleFlowLinks(keys, f);
      const st = links!.state;
      const inputs = { links, pvRatedKw: 5, pvGeneration: st.pvUsedKw / 5 };
      return { avail: worldValue("pvAvailableKw", inputs), unused: worldValue("pvCurtailedKw", inputs), point: worldValue("gridPointKw", inputs) };
    };
    expect(at(0)).toEqual({ avail: 5, unused: 0, point: -3 });
    expect(at(40)).toEqual({ avail: 5, unused: 3, point: 0 });
    const mid = at(20);
    expect(mid.unused!).toBeGreaterThan(0);
    expect(mid.unused!).toBeLessThan(3);
  });
});

// ------------------------------------------------------------------ episode
const raw = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "../src/episodes/ep007-zero-export.episode.json"), "utf8")));
const timed = applyDialogueTiming({ ...raw, scenes: raw.scenes.map((s) => ({ ...s, dialogue: s.dialogue.map((d) => ({ ...d, durationInFrames: 210 })) })) });
const prepared = Object.fromEntries(timed.scenes.map((s) => [s.id, prepareScene(s, "9:16")])) as Record<string, Scene>;

describe("EP007 episode", () => {
  it("identity and the 21 approved lines in script order", () => {
    expect(raw.id).toBe("ep007-zero-export");
    expect(episodeCode(raw.id).code).toBe("EP007");
    const ids = raw.scenes.flatMap((s) => s.dialogue.map((d) => d.id));
    expect(ids).toEqual(["narr-o1", "narr-o2", "ton-o1", "sunny-o1", "narr-01", "narr-02", "sunny-02", "ton-02", "sunny-03", "narr-03", "sunny-04", "ton-03", "sunny-05", "narr-04", "ton-04", "sunny-06", "narr-05", "sunny-07", "narr-06", "ton-05", "sunny-08"]);
    for (const s of raw.scenes) for (let i = 1; i < s.dialogue.length; i++) expect(s.dialogue[i]!.from).toBeGreaterThan(s.dialogue[i - 1]!.from);
  });

  it("house-first opening: whole house, no characters, narration at once; then the cutaway; characters by D", () => {
    const [a, c, d] = raw.scenes;
    expect(a!.environment.id).toBe("modern-thai-house");
    expect(a!.camera.shots[0]!.preset).toBe("house-aerial");
    expect(a!.characters).toHaveLength(0);
    expect(a!.dialogue[0]!.from).toBeLessThanOrEqual(6);
    expect(c!.environment.id).toBe("energy-cutaway-house");
    expect(d!.characters.length).toBe(2);
    // D5: the opening never shows export or charging before the question is answered
    for (const s of [a!, c!, d!]) for (const k of s.electrical) expect(deriveEnergyState(k.scenario).flows["inverter-to-grid"].active).toBe(false);
  });

  it("no thresholds, rates or brands on screen; unused solar is never called wasted", () => {
    const text = JSON.stringify(raw.scenes);
    expect(text).not.toMatch(/บาท|baht|15\s?%|Huawei|Sungrow|Tesla/i);
    expect(text).not.toMatch(/สูญเปล่า|ทิ้งไปเปล่า/);
    // the only mention of "thrown away" is the negation in sunny-04
    expect(text.match(/ทิ้ง/g)?.length).toBe(2);
  });

  it("S04 switches from export to zero export: grid point −3 → 0, actual 5 → 2", () => {
    const s = prepared["s04-zero-export"]!;
    const first = energyBalanceAt(s, 0)!;
    const last = energyBalanceAt(s, s.durationInFrames - 1)!;
    expect(first.gridExport - first.gridImport).toBe(3);
    expect(last.gridExport + last.gridImport).toBe(0);
    expect([last.solarActual, last.curtailed]).toEqual([2, 3]);
  });

  it("S07: the simulated battery reaches 100 % and the inverter then reduces output (midday light, D7)", () => {
    const s = prepared["s07-battery-full"]!;
    expect(s.lighting.preset).toBe("midday-sun");
    expect(s.socTrack![0]).toBeCloseTo(0.6, 3);
    expect(s.socTrack!.at(-1)).toBe(1);
    const end = energyBalanceAt(s, s.durationInFrames - 1)!;
    expect([end.batteryCharge, end.solarActual, end.curtailed]).toEqual([0, 2, 3]);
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

describe("EP007 16:9 recomposition (2026-12-15)", () => {
  it("every cutaway scene and both character scenes carry a landscape camera; the 9:16 shots are untouched", () => {
    for (const s of raw.scenes) {
      if (s.environment.id !== "energy-cutaway-house" && s.id !== "oD-characters" && s.id !== "s08-summary") continue;
      const land = s.formats?.["16:9"]?.camera?.shots;
      expect(land?.length, s.id).toBe(s.camera?.shots?.length);
      // same line anchors (timing), different aim
      land!.forEach((sh, i) => expect(sh.onLine ?? null).toBe(s.camera!.shots![i]!.onLine ?? null));
      expect(JSON.stringify(land)).not.toBe(JSON.stringify(s.camera?.shots));
    }
  });
  it("landscape panels stay in the left column", () => {
    for (const s of raw.scenes)
      for (const o of s.overlays)
        if (["grid-point", "pv-capacity", "priority-card", "compare-cards"].includes(o.kind)) expect(o.layouts?.["16:9"]?.anchor?.[0], `${s.id}/${o.id}`).toBeLessThanOrEqual(0.3);
  });
});
