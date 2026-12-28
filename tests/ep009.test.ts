/**
 * EP009 Solar_Sizing — episode data checks (Stage 2). The sizing maths itself is covered by tests/ep009-sizing.test.ts.
 *  - sizing chain 15 ÷ 4 = 3.75 kWp → 8 × 500 Wp = 4 kWp → 16 kWh/day; 3/5/10 kWp = 6/10/20 panels.
 *  - S03 time-lapse: one clock (24 frames per simulated hour) shared by the clock badge, the day-profile countdown and
 *    the hourly electrical keyframes; per-house loads come from the same hourly profiles as the graphs.
 *  - overlays: day-profile totals (direct use A ≫ B with the same 4 kWp), sizing-compare rows (zero export).
 *  - houseState: per-house keys override shared keys only for that house (twin layouts; EP008 unaffected).
 *  - wording: illustrative label, no DIY, claims stay needs-human-review, no hard-coded colours in the new overlays.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode } from "../src/schemas/episode";
import { LOAD_SHAPES, loadFromShape, pvPowerPerKwp, roundedArrayKwp, sizeArray } from "../src/engine/energy-flow/sizing";
import { compareRows, dayCursorAt, sizingDay, totalsUpTo } from "../src/components/SolarSizingOverlays";
import { houseState } from "../src/engine/environments/registry";
import { episodeCode } from "../src/cloud/naming";

const root = path.join(__dirname, "..");
const raw = JSON.parse(fs.readFileSync(path.join(root, "src/episodes/ep009-solar-sizing.episode.json"), "utf8"));
const ep = Episode.parse(raw);
const scene = (id: string) => {
  const s = ep.scenes.find((x) => x.id === id);
  if (!s) throw new Error(`missing scene ${id}`);
  return s;
};
const overlay = (sceneId: string, id: string) => {
  const o = scene(sceneId).overlays.find((x) => x.id === id);
  if (!o) throw new Error(`missing overlay ${sceneId}/${id}`);
  return o;
};
const Y = { method: "net-yield", kwhPerKwpDay: 4 } as const;

describe("EP009 identity and narration", () => {
  it("has the approved identity", () => {
    expect(ep.id).toBe("ep009-solar-sizing");
    expect(episodeCode("ep009-solar-sizing")).toMatchObject({ code: "EP009", tag: "Solar_Sizing" });
  });
  it("carries the 23 Stage 1 lines in script order", () => {
    const ids = ep.scenes.flatMap((s) => s.dialogue.map((d) => d.id));
    expect(ids).toHaveLength(23);
    expect(new Set(ids).size).toBe(23);
    expect(ids.slice(0, 2)).toEqual(["narr-o1", "narr-o2"]);
    expect(ids.at(-1)).toBe("narr-09");
  });
  it("opens house-first on the whole street", () => {
    expect(ep.scenes[0]!.id).toBe("oA-houses");
    expect(ep.scenes[0]!.environment.id).toBe("triple-solar-houses");
  });
});

describe("EP009 sizing chain (Method A only)", () => {
  it("15 kWh ÷ 4 = 3.75 kWp → 8 panels = 4 kWp → 16 kWh/day", () => {
    const r = sizeArray(15, Y, 500);
    expect(r.preliminaryKwp).toBeCloseTo(3.75, 10);
    expect(r.panels).toBe(8);
    expect(r.arrayKwp).toBe(4);
    expect(r.estimatedDailyKwh).toBe(16);
  });
  it("3 / 5 / 10 kWp are 6 / 10 / 20 panels of 500 Wp", () => {
    expect([6, 10, 20].map((n) => roundedArrayKwp(n, 500))).toEqual([3, 5, 10]);
  });
  it("16 kWh/day does not replace all 15 kWh of daytime use (time-resolved direct use)", () => {
    const o = overlay("s05-sizing", "day");
    const T = sizingDay(o.sizing!).totals;
    expect(T.pvAvailableKwh).toBeCloseTo(16, 6);
    expect(T.directKwh).toBeLessThan(15);
    expect(T.directKwh).toBeCloseTo(12.3, 1);
  });
});

describe("EP009 S03 day vs night (same 4 kWp)", () => {
  const s = scene("s03-day-night");
  const A = overlay("s03-day-night", "ga");
  const B = overlay("s03-day-night", "gb");

  it("both houses get the same array and sun; only the load timing differs", () => {
    expect(A.sizing).toMatchObject({ arrayKwp: 4, netYield: 4, dayKwh: 15, nightKwh: 5, shape: "dayHeavy" });
    expect(B.sizing).toMatchObject({ arrayKwp: 4, netYield: 4, dayKwh: 5, nightKwh: 15, shape: "nightHeavy" });
  });
  it("whole-day totals: A uses far more solar directly than B", () => {
    const a = sizingDay(A.sizing!).totals;
    const b = sizingDay(B.sizing!).totals;
    expect(a.loadKwh).toBeCloseTo(20, 6);
    expect(b.loadKwh).toBeCloseTo(20, 6);
    expect(a.directKwh).toBeCloseTo(12.3, 1);
    expect(b.directKwh).toBeCloseTo(3.7, 1);
  });
  it("one clock: badge, countdown and keyframes run at 24 frames per simulated hour from narr-02 + 24", () => {
    for (const o of [A, B]) expect(o.countdown).toMatchObject({ hours: 18, frames: 432, onLine: "narr-02", offset: 24 });
    expect(A.clockStart).toBe("06:00");
    const clock = (s.clock ?? []).filter((c) => c.onLine === "narr-02");
    expect(clock.map((c) => [c.offset, c.time])).toEqual([[24, "06:00"], [456, "23:59"]]);
    const keyed = s.electrical.filter((k) => k.onLine === "narr-02");
    expect(keyed).toHaveLength(18);
    keyed.forEach((k, i) => expect(k.offset).toBe(24 + i * 24));
  });
  it("keyframe irradiance and per-house loads are the graph profiles at that hour", () => {
    const loadA = loadFromShape([...LOAD_SHAPES.dayHeavy], 15, 5);
    const loadB = loadFromShape([...LOAD_SHAPES.nightHeavy], 5, 15);
    for (const k of s.electrical.filter((x) => x.onLine === "narr-02")) {
      const h = 6 + (k.offset! - 24) / 24 + 0.5; // keyframe at the start of each hour carries that hour's mid-point
      expect(k.scenario.solarIrradiance).toBeCloseTo(pvPowerPerKwp(h, 4), 9);
      expect(k.systems?.a?.householdLoadKw).toBeCloseTo(loadA[Math.floor(h)]!, 9);
      expect(k.systems?.b?.householdLoadKw).toBeCloseTo(loadB[Math.floor(h)]!, 9);
    }
  });
  it("the graph cursor follows the same clock and partial totals grow monotonically", () => {
    const o = { from: 0, countdown: { from: 0, hours: 18, frames: 432 }, clockStart: "06:00" } as never;
    expect(dayCursorAt(o, 0)).toBe(6);
    expect(dayCursorAt(o, 216)).toBeCloseTo(15, 6);
    expect(dayCursorAt(o, 432)).toBe(24);
    const r = sizingDay(A.sizing!);
    const d = [6, 12, 18, 24].map((h) => totalsUpTo(r, h).direct);
    for (let i = 1; i < d.length; i++) expect(d[i]!).toBeGreaterThanOrEqual(d[i - 1]!);
    expect(totalsUpTo(r, null).direct).toBeCloseTo(r.totals.directKwh, 6);
  });
  it("lighting goes day → evening → night inside the sweep window", () => {
    const t = s.lighting.transitions ?? [];
    expect(t.map((x) => x.preset)).toEqual(["midday-sun", "golden-hour", "evening", "night"]);
    for (const x of t) expect(x.offset!).toBeGreaterThanOrEqual(24), expect(x.offset!).toBeLessThanOrEqual(456);
  });
});

describe("EP009 S06 comparison (zero export, same load)", () => {
  const o = overlay("s06-compare", "cmp");
  const rows = compareRows(o.sizing!);
  it("compares 3 / 5 / 10 kWp with export limited to 0 kW", () => {
    expect(o.sizing?.exportLimitKw).toBe(0);
    expect(rows.map((r) => r.arrayKwp)).toEqual([3, 5, 10]);
  });
  it("curtailment is tracked separately; generation = actual + curtailed", () => {
    for (const r of rows) {
      expect(r.available).toBeCloseTo(r.actual + r.curtailed, 6);
      expect(r.actual).toBeCloseTo(r.direct, 6); // zero export: everything used is used directly (no battery)
    }
    expect(rows.map((r) => +r.import.toFixed(2))).toEqual([8.86, 7.09, 6.07]);
    expect(rows.map((r) => +r.curtailed.toFixed(2))).toEqual([0.86, 7.09, 26.07]);
  });
  it("the biggest array is not automatically the best: 10 kWp curtails most and still imports", () => {
    const big = rows[2]!;
    expect(big.curtailed).toBeGreaterThan(big.actual);
    expect(big.import).toBeGreaterThan(0);
  });
});

describe("houseState (twin layouts)", () => {
  it("per-house keys override shared keys for that house only", () => {
    const st = { power: 1, tv: 1, "a:tv": 0, "b:fan": 1 };
    expect(houseState(st, "a")).toEqual({ power: 1, tv: 0 });
    expect(houseState(st, "b")).toEqual({ power: 1, tv: 1, fan: 1 });
  });
  it("unprefixed states stay shared (EP008 behaviour unchanged)", () => {
    const st = { power: 1, shadow: 0.4 };
    expect(houseState(st, "a")).toEqual(st);
    expect(houseState(st, "b")).toEqual(st);
  });
});

describe("EP009 wording and claims", () => {
  const text = JSON.stringify(raw);
  // audience-facing text only (claims carry internal English notes such as "Never DIY.")
  const shown = JSON.stringify(ep.scenes.map((s) => [s.dialogue.map((d) => [d.text, d.speak]), s.overlays.map((o) => [o.text, o.items, o.steps])]));
  it("labels the illustrative figures", () => {
    expect(text).toContain("ตัวอย่างสมมติ");
  });
  it("routes design and approval to qualified professionals; no DIY wording", () => {
    expect(shown).toContain("ผู้เชี่ยวชาญ");
    expect(shown).not.toMatch(/ติดตั้งเอง|ต่อสายเอง|DIY/);
  });
  it("every claim has references and stays needs-human-review", () => {
    expect(ep.technicalClaims.length).toBeGreaterThan(0);
    for (const c of ep.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      expect(c.referenceIds.length).toBeGreaterThan(0);
    }
    expect(ep.approval.status).toBe("draft");
  });
  it("new overlays take colours from tokens only", () => {
    const src = fs.readFileSync(path.join(root, "src/components/SolarSizingOverlays.tsx"), "utf8");
    // #F8FAFC is the shared UI text ink (as in ExportOverlays / InverterOverlays); energy colours come from ENERGY_FLOW_COLORS
    for (const hex of ["#FBBF24", "#3B82F6", "#22C55E", "#22D3EE", "#64748B", "#EF4444"]) expect(src.toUpperCase()).not.toContain(hex);
    expect(src).toContain("ENERGY_FLOW_COLORS");
  });
  it("EP001–EP008 episodes still validate", () => {
    const dir = path.join(root, "src/episodes");
    for (const f of fs.readdirSync(dir).filter((x) => /^ep00[2-8].*\.episode\.json$/.test(x) || x.startsWith("phase5-"))) {
      expect(() => Episode.parse(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))).not.toThrow();
    }
  });
});
