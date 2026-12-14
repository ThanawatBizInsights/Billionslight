/**
 * EP006 Power_vs_Energy — energy helpers, new overlays and episode data.
 *  - pure maths: W→kW, kWh = kW × h, variable load Σ P × Δt, equal energy, zero power, consumption, cost.
 *  - overlays take every number from the helpers: meter = active items, counter = graph area at the same
 *    simulated time, equal-energy rows finish together, bill = 1 kW × 8 h × 30 d × 4.50 = 1,080 baht.
 *  - consistency with the rules engine: S02 meter total = electrical household load; S07 graph = PV output.
 *  - the episode: identity, 19 lines in script order (house-first opening), illustrative system, claims cite references.
 *  - house-first: opens on the whole house (no characters, no living room) and returns to the house regularly.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode, type Scene } from "../src/schemas/episode";
import { prepareScene } from "../src/engine/scene/anchors";
import { applyDialogueTiming } from "../src/engine/audio/timing";
import {
  averageKw, constantProfile, consumption, energyAt, energyKwh, fmt, formatPower, illustrativeCost, kwToW,
  minutesToHours, powerAt, profileEnergyKwh, profileHours, secondsToHours, segmentEnergies, wToKw,
} from "../src/engine/energy-flow/energy";
import { billAt, energyStateAt, equalEnergyAt, meterKwAt, simClockText, simHoursAt } from "../src/components/EnergyOverlays";
import { episodeCode } from "../src/cloud/naming";

const SOLAR = [0.75, 2.5, 3.5, 2.5, 0.75].map((kw) => ({ kw, hours: 2 }));

describe("energy helpers (pure)", () => {
  it("unit conversion: W ↔ kW, seconds/minutes → hours", () => {
    expect(wToKw(3500)).toBe(3.5);
    expect(wToKw(10)).toBeCloseTo(0.01, 12);
    expect(kwToW(4.56)).toBeCloseTo(4560, 9);
    expect(secondsToHours(1800)).toBe(0.5);
    expect(minutesToHours(30)).toBe(0.5);
  });
  it("kWh = kW × h; zero power or zero time gives zero energy", () => {
    expect(energyKwh(1, 3)).toBe(3);
    expect(energyKwh(0, 10)).toBe(0);
    expect(energyKwh(5, 0)).toBe(0);
    expect(() => energyKwh(-1, 1)).toThrow();
    expect(() => energyKwh(1, Number.NaN)).toThrow();
  });
  it("constant load accumulates linearly with elapsed time and clamps at the end", () => {
    const p = constantProfile(1, 3);
    expect(energyAt(p, 0)).toBe(0);
    expect(energyAt(p, 1.5)).toBeCloseTo(1.5, 12);
    expect(energyAt(p, 3)).toBeCloseTo(3, 12);
    expect(energyAt(p, 9)).toBeCloseTo(3, 12);
    expect(powerAt(p, 2.9)).toBe(1);
    expect(powerAt(p, 3)).toBe(0);
    expect(powerAt(p, -1)).toBe(0);
  });
  it("variable load: Σ P × Δt, monotonic", () => {
    const p = [{ kw: 2, hours: 1 }, { kw: 0, hours: 1 }, { kw: 0.5, hours: 2 }];
    expect(profileHours(p)).toBe(4);
    expect(profileEnergyKwh(p)).toBe(3);
    expect(energyAt(p, 1.5)).toBe(2);
    expect(energyAt(p, 3)).toBe(2.5);
    let prev = -1;
    for (let t = 0; t <= 4.5; t += 0.05) {
      const e = energyAt(p, t);
      expect(e).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = e;
    }
    expect(averageKw(p)).toBe(0.75);
  });
  it("equal energy: 1 kW × 1 h = 0.5 kW × 2 h = 0.1 kW × 10 h = 1 kWh", () => {
    for (const [kw, h] of [[1, 1], [0.5, 2], [0.1, 10]] as const) expect(energyKwh(kw, h)).toBeCloseTo(1, 12);
  });
  it("illustrative solar day: 0.75 / 2.5 / 3.5 / 2.5 / 0.75 kW × 2 h = 20 kWh (peak 3.5 kW < 5 kWp)", () => {
    expect(segmentEnergies(SOLAR)).toEqual([1.5, 5, 7, 5, 1.5]);
    expect(profileEnergyKwh(SOLAR)).toBe(20);
    expect(Math.max(...SOLAR.map((s) => s.kw))).toBeLessThan(5);
    expect(energyAt(SOLAR, 5)).toBeCloseTo(1.5 + 5 + 3.5, 12);
  });
  it("consumption and illustrative cost: 1 kW × 8 h = 8 kWh/day, × 30 = 240 kWh, × 4.50 = 1,080 baht", () => {
    expect(consumption(1, 8, 30)).toEqual({ dailyKwh: 8, monthlyKwh: 240 });
    expect(illustrativeCost(240, 4.5)).toBe(1080);
    expect(() => consumption(1, 25, 30)).toThrow();
  });
  it("number and power text", () => {
    expect(fmt(1080, 0)).toBe("1,080");
    expect(fmt(4.56)).toBe("4.56");
    expect(fmt(0.5)).toBe("0.5");
    expect(formatPower(0.05)).toBe("50 W");
    expect(formatPower(3.5)).toBe("3.5 kW");
  });
});

const raw = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src/episodes/ep006-power-vs-energy.episode.json"), "utf8")));
const timed = applyDialogueTiming({ ...raw, scenes: raw.scenes.map((s) => ({ ...s, dialogue: s.dialogue.map((d) => ({ ...d, durationInFrames: 210 })) })) });
const prepared = Object.fromEntries(timed.scenes.map((s) => [s.id, prepareScene(s, "9:16")])) as Record<string, Scene>;
const S = (id: string) => prepared[id]!;
const ov = (s: Scene, id: string) => s.overlays.find((o) => o.id === id)!;
const lineFrom = (s: Scene, id: string) => s.dialogue.find((d) => d.id === id)!.from;
const keyAt = (s: Scene, f: number) => [...s.electrical].reverse().find((k) => k.frame <= f) ?? s.electrical[0]!;

describe("EP006 overlays use the engine", () => {
  it("S02: meter = sum of switched-on appliances = the electrical household load (4.56 kW = 4,560 W)", () => {
    const s = S("s02-kw");
    const m = ov(s, "meter");
    const cards = ov(s, "cards");
    expect(meterKwAt(m, m.from)).toBe(0);
    const end = s.durationInFrames - 1;
    expect(meterKwAt(m, end)).toBeCloseTo(4.56, 9);
    expect(cards.items!.reduce((a, c) => a + c.kw, 0)).toBeCloseTo(4.56, 9);
    expect(keyAt(s, end).scenario.householdLoadKw).toBeCloseTo(4.56, 9);
    // each appliance switches on at the same frame on the meter and in the electrical scenario
    for (const it of m.items!) {
      const f = m.from + it.from;
      expect(keyAt(s, f).scenario.householdLoadKw).toBeCloseTo(meterKwAt(m, f), 9);
    }
  });
  it("S03: 1 kW for 3 h — counter and graph area agree at every frame; clock 13:00 → 16:00", () => {
    const s = S("s03-kwh");
    const g = ov(s, "graph");
    expect(g.from + g.countdown!.from).toBeGreaterThanOrEqual(lineFrom(s, "sunny-03"));
    const start = g.from + g.countdown!.from;
    for (let f = start; f <= start + g.countdown!.frames + 10; f += 7) {
      const st = energyStateAt(g, f);
      expect(st.kwh).toBeCloseTo(energyAt(constantProfile(1, 3), simHoursAt(g, f)), 9);
      expect(st.kwh).toBeCloseTo(st.hours * 1, 9);
    }
    const done = energyStateAt(g, start + g.countdown!.frames);
    expect(done).toMatchObject({ hours: 3, kwh: 3, totalKwh: 3 });
    expect(simClockText(g, 0)).toBe("13:00");
    expect(simClockText(g, 3)).toBe("16:00");
  });
  it("S04: A/B/C reach 1 kWh together; at half time each has 0.5 kWh", () => {
    const s = S("s04-same-energy");
    const o = ov(s, "equal");
    const start = o.from + o.countdown!.from;
    const half = equalEnergyAt(o, start + o.countdown!.frames / 2);
    for (const r of half) expect(r.kwh).toBeCloseTo(0.5, 9);
    const end = equalEnergyAt(o, start + o.countdown!.frames);
    expect(end.map((r) => r.totalHours)).toEqual([1, 2, 10]);
    for (const r of end) expect(r.kwh).toBeCloseTo(1, 9);
    expect(equalEnergyAt(o, o.from).every((r) => r.kwh === 0)).toBe(true);
  });
  it("S05: bill card computed = 8 kWh/day, 240 kWh, 1,080 baht; steps follow narr-03", () => {
    const s = S("s05-bill");
    const o = ov(s, "bill");
    expect(billAt(o)).toMatchObject({ dailyKwh: 8, monthlyKwh: 240, cost: 1080, rate: 4.5 });
    const f = o.steps!.map((st) => o.from + st.from);
    expect(f[0]).toBe(lineFrom(s, "narr-03"));
    f.forEach((v, i) => i > 0 && expect(v).toBeGreaterThan(f[i - 1]!));
    expect(o.footnote).toBeUndefined(); // default disclaimer in BillCard (assumed rate; real bills add tiers, Ft, service fee, VAT)
  });
  it("S07: graph power = PV output of the rules scenario in each interval; total 20 kWh", () => {
    const s = S("s07-solar-day");
    const g = ov(s, "solar");
    const start = g.from + g.countdown!.from;
    const perHour = g.countdown!.frames / g.countdown!.hours;
    for (let i = 0; i < 5; i++) {
      const f = Math.round(start + (i * 2 + 1) * perHour);
      const k = keyAt(s, f).scenario;
      expect(powerAt(SOLAR, simHoursAt(g, f))).toBeCloseTo(SOLAR[i]!.kw, 9);
      expect(k.solarIrradiance * k.pvRatedKw).toBeCloseTo(SOLAR[i]!.kw, 6);
    }
    expect(energyStateAt(g, start + g.countdown!.frames).kwh).toBeCloseTo(20, 9);
    expect(simClockText(g, 10)).toBe("17:00");
  });
});

describe("EP006 episode data", () => {
  it("identity EP006 · Power_vs_Energy; 9:16 first; draft; claims need review and cite references", () => {
    expect(episodeCode("ep006-power-vs-energy")).toMatchObject({ code: "EP006", tag: "Power_vs_Energy" });
    expect(raw.aspectRatio).toBe("9:16");
    expect(raw.approval.status).toBe("draft");
    const refs = new Set(raw.references.map((r) => r.id));
    for (const c of raw.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      expect(c.referenceIds.length).toBeGreaterThan(0);
      for (const r of c.referenceIds) expect(refs.has(r)).toBe(true);
    }
    const claims = new Set(raw.technicalClaims.map((c) => c.id));
    for (const s of raw.scenes) for (const id of s.claimIds ?? []) expect(claims.has(id)).toBe(true);
  });
  it("19 lines: house-first opening (owner-approved 2026-12-08) + the approved narrative, in script order", () => {
    const lines = raw.scenes.flatMap((s) => s.dialogue);
    expect(lines.map((l) => l.id)).toEqual(["narr-o1", "narr-o2", "narr-o3", "sunny-o1", "narr-01", "sunny-02", "narr-02", "sunny-03", "ton-02", "sunny-04", "ton-03", "sunny-05", "narr-03", "narr-04", "sunny-06", "narr-05", "sunny-07", "ton-04", "sunny-08"]);
    for (const s of raw.scenes) s.dialogue.forEach((d, i, a) => i > 0 && expect(d.from).toBeGreaterThan(a[i - 1]!.from));
    const chars = lines.reduce((n, l) => n + (l.speak ?? l.text).length, 0);
    expect(chars).toBeGreaterThan(1400);
    expect(chars).toBeLessThan(1800);
  });
  it("house-first: opens on the house exterior, cutaway by 10 s, characters only from beat D; regular house returns", () => {
    const [a, c, d] = raw.scenes;
    expect(a!.environment.id).toBe("modern-thai-house");
    expect(a!.characters ?? []).toHaveLength(0);
    expect(a!.camera.shots![0]!.preset).toBe("house-aerial");
    expect(c!.environment.id).toBe("energy-cutaway-house");
    expect(c!.camera.shots![0]!.preset).toBe("cutaway-reveal");
    expect(d!.camera.shots![0]!.preset).toBe("house-to-characters");
    const houseScenes = raw.scenes.filter((s) => ["modern-thai-house", "energy-cutaway-house"].includes(s.environment.id));
    expect(houseScenes.length).toBeGreaterThanOrEqual(raw.scenes.length - 1);
    expect(raw.scenes.filter((s) => s.environment.id === "living-room").map((s) => s.id)).toEqual(["s04-same-energy"]);
    // world tags only read simulated values; rated / now on the roof come from the scenario
    const tags = raw.scenes.flatMap((s) => s.overlays.filter((o) => o.kind === "world-tag"));
    expect(tags.length).toBeGreaterThan(8);
    for (const t of tags) expect(t.world).toBeDefined();
  });
  it("16:9 is recomposed, not cropped: wider character framings, panels in a side column", () => {
    expect(raw.formats).toContain("16:9");
    const byId = Object.fromEntries(raw.scenes.map((s) => [s.id, s]));
    for (const id of ["oD-characters", "s02-kw", "s03-kwh", "s05-bill", "s07-solar-day", "s08-summary"])
      expect(byId[id]!.formats?.["16:9"]?.camera?.shots?.length, id).toBeGreaterThan(0);
    for (const [id, ov] of [["s02-kw", "cards"], ["s03-kwh", "graph"], ["s05-bill", "bill"], ["s07-solar-day", "solar"], ["s08-summary", "summary"]] as const) {
      const anchor = byId[id]!.overlays.find((o) => o.id === ov)!.layouts?.["16:9"]?.anchor;
      expect(anchor?.[0], `${id}/${ov}`).toBeLessThan(0.3);
    }
  });
  it("illustrative system everywhere: hybrid 5 kW, 5 kWp, 10 kWh battery, export disabled; grid normal", () => {
    for (const s of raw.scenes)
      for (const k of s.electrical) {
        expect(k.scenario).toMatchObject({ inverterType: "hybrid", exportPermitted: false, pvRatedKw: 5, inverterRatedKw: 5 });
        expect(k.scenario.battery).toMatchObject({ capacityKwh: 10 });
        expect(k.scenario.gridStatus).not.toBe("outage");
      }
  });
});
