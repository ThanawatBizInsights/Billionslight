/**
 * EP005 Battery_Sizing — runtime helper, new overlays and episode data.
 *  - estimateRuntime(): every figure in the brief (A/B/C, 5/10/15 kWh, 6 kW overload) and the edge cases
 *    (no load, empty battery, over the output limit).
 *  - consistency: the constant-load estimate equals the SOC engine (simulateBattery) reaching the reserve.
 *  - overlays: battery-scenarios / energy-breakdown take their numbers from the engine; power-card totals
 *    equal the rules engine's requested demand; line anchors resolve for steps and the countdown.
 *  - the episode: identity, 16 lines in script order, the illustrative battery, claims cite references.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode, type Scene } from "../src/schemas/episode";
import { prepareScene } from "../src/engine/scene/anchors";
import { applyDialogueTiming } from "../src/engine/audio/timing";
import { estimateRuntime, formatDurationTh, runtimeProgress, splitHours } from "../src/engine/energy-flow/runtime";
import { simulateBattery } from "../src/engine/energy-flow/soc";
import { backupStateAt, powerCardsAt, watts } from "../src/components/BackupOverlays";
import { batteryScenariosAt, countdownHoursAt, energyBreakdownAt } from "../src/components/SizingOverlays";
import { episodeCode } from "../src/cloud/naming";

const BASE = { capacityKwh: 10, startSoc: 1, reserveSoc: 0.2, dischargeEfficiency: 0.95, maxOutputKw: 5 };
const hm = (h: number | null) => (h === null ? null : splitHours(h));

describe("estimateRuntime (pure)", () => {
  it("10 kWh, reserve 20 %, 95 %: 8 kWh stored, 2 kWh reserve kept, 0.4 kWh losses, 7.6 kWh delivered", () => {
    const e = estimateRuntime({ ...BASE, loadKw: 1 });
    expect(e.storedKwh).toBeCloseTo(8, 9);
    expect(e.reserveKwh).toBeCloseTo(2, 9);
    expect(e.lossesKwh).toBeCloseTo(0.4, 9);
    expect(e.deliverableKwh).toBeCloseTo(7.6, 9);
  });
  it("scenarios A / B / C: 15 h 12 min, 7 h 36 min, 3 h 48 min", () => {
    expect(hm(estimateRuntime({ ...BASE, loadKw: 0.5 }).hours)).toEqual({ h: 15, m: 12 });
    expect(hm(estimateRuntime({ ...BASE, loadKw: 1 }).hours)).toEqual({ h: 7, m: 36 });
    expect(hm(estimateRuntime({ ...BASE, loadKw: 2 }).hours)).toEqual({ h: 3, m: 48 });
  });
  it("capacity comparison at 1 kW: 5 / 10 / 15 kWh → 3 h 48 min, 7 h 36 min, 11 h 24 min", () => {
    expect(hm(estimateRuntime({ ...BASE, capacityKwh: 5, loadKw: 1 }).hours)).toEqual({ h: 3, m: 48 });
    expect(hm(estimateRuntime({ ...BASE, capacityKwh: 15, loadKw: 1 }).hours)).toEqual({ h: 11, m: 24 });
  });
  it("6 kW requested above the 5 kW limit has no valid runtime; 5 kW exactly is allowed", () => {
    expect(estimateRuntime({ ...BASE, loadKw: 6 })).toMatchObject({ status: "over-limit", hours: null });
    expect(estimateRuntime({ ...BASE, loadKw: 5 }).status).toBe("ok");
  });
  it("edge cases: zero load, battery at/below the reserve, no limit given", () => {
    expect(estimateRuntime({ ...BASE, loadKw: 0 })).toMatchObject({ status: "no-load", hours: null });
    expect(estimateRuntime({ ...BASE, startSoc: 0.2, loadKw: 1 })).toMatchObject({ status: "empty", hours: 0, storedKwh: 0 });
    expect(estimateRuntime({ ...BASE, startSoc: 0.1, loadKw: 1 })).toMatchObject({ status: "empty", reserveKwh: 1 });
    const { maxOutputKw: _drop, ...noLimit } = BASE;
    expect(estimateRuntime({ ...noLimit, loadKw: 20 }).status).toBe("ok");
  });
  it("progress: SOC falls linearly to the reserve and stops there", () => {
    const p = { ...BASE, loadKw: 2 };
    expect(runtimeProgress(p, 0)).toMatchObject({ soc: 1, reachedReserve: false });
    expect(runtimeProgress(p, 1.9).soc).toBeCloseTo(1 - (2 * 1.9) / 0.95 / 10, 9);
    expect(runtimeProgress(p, 3.8)).toMatchObject({ soc: 0.2, remainingHours: 0, reachedReserve: true });
    expect(runtimeProgress(p, 10).soc).toBe(0.2);
  });
  it("Thai duration text", () => {
    expect(formatDurationTh(15.2)).toBe("15 ชั่วโมง 12 นาที");
    expect(formatDurationTh(3.8, true)).toBe("3 ชม. 48 นาที");
    expect(formatDurationTh(2)).toBe("2 ชั่วโมง");
    expect(formatDurationTh(0.25)).toBe("15 นาที");
    expect(watts(0.2)).toBe("200 W");
    expect(watts(2)).toBe("2,000 W");
  });
  it("agrees with the SOC engine: a clocked 1 kW outage from 100 % reaches the 20 % reserve after 7.6 story hours", () => {
    const battery = { present: true, capacityKwh: 10, maxPowerKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, stateOfCharge: 1 };
    const scenario = { inverterType: "hybrid", gridStatus: "outage", solarIrradiance: 0, pvRatedKw: 5, inverterRatedKw: 5, householdLoadKw: 1, backupLoadKw: 1, exportPermitted: false, battery, backup: { backupOutputConfigured: true, gridIsolationDevice: true, loadsOnBackupCircuit: true, maxOutputKw: 5, reserveSoc: 0.2 } };
    // 10 story hours over 1000 frames → 100 frames per hour
    const scene = Episode.parse({ schemaVersion: 1, id: "t", title: "t", aspectRatio: "9:16", fps: 30, cast: [], scenes: [{ id: "s", durationInFrames: 1000, environment: { id: "garage-service-area" }, lighting: { preset: "night" }, camera: { keyframes: [{ frame: 0, position: [0, 1, 5], target: [0, 1, 0] }] }, electrical: [{ frame: 0, scenario }], clock: [{ frame: 0, time: "18:00" }, { frame: 1000, time: "04:00" }] }] }).scenes[0]!;
    const steps = simulateBattery(scene)!;
    const reached = steps.findIndex((s) => s.soc <= 0.2 + 1e-9);
    expect(reached).toBeGreaterThanOrEqual(759);
    expect(reached).toBeLessThanOrEqual(761);
    expect(estimateRuntime({ ...BASE, loadKw: 1 }).hours! * 100).toBeCloseTo(760, 6);
  });
});

const raw = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src/episodes/ep005-battery-sizing.episode.json"), "utf8")));
const timed = applyDialogueTiming({ ...raw, scenes: raw.scenes.map((s) => ({ ...s, dialogue: s.dialogue.map((d) => ({ ...d, durationInFrames: 210 })) })) });
const prepared = Object.fromEntries(timed.scenes.map((s) => [s.id, prepareScene(s, "9:16")])) as Record<string, Scene>;
const S = (id: string) => prepared[id]!;
const ov = (s: Scene, id: string) => s.overlays.find((o) => o.id === id)!;
const lineFrom = (s: Scene, id: string) => s.dialogue.find((d) => d.id === id)!.from;

describe("EP005 episode data", () => {
  it("identity EP005 · Battery_Sizing; 9:16 first; draft; claims need review and cite references", () => {
    expect(episodeCode("ep005-battery-sizing")).toMatchObject({ code: "EP005", tag: "Battery_Sizing" });
    expect(raw.aspectRatio).toBe("9:16");
    expect(raw.approval.status).toBe("draft");
    const refs = new Set(raw.references.map((r) => r.id));
    for (const c of raw.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      for (const r of c.referenceIds) expect(refs.has(r)).toBe(true);
    }
    const claims = new Set(raw.technicalClaims.map((c) => c.id));
    for (const s of raw.scenes) for (const id of s.claimIds ?? []) expect(claims.has(id)).toBe(true);
  });
  it("16 lines of the approved narrative, in script order", () => {
    const lines = raw.scenes.flatMap((s) => s.dialogue);
    expect(lines.map((l) => l.id)).toEqual(["ton-01", "sunny-01", "narr-01", "sunny-02", "narr-02", "sunny-03", "narr-03", "sunny-04", "ton-02", "sunny-05", "ton-03", "sunny-06", "narr-04", "sunny-07", "ton-04", "sunny-08"]);
    for (const s of raw.scenes) s.dialogue.forEach((d, i, a) => i > 0 && expect(d.from).toBeGreaterThan(a[i - 1]!.from));
    const chars = lines.reduce((n, l) => n + (l.speak ?? l.text).length, 0);
    expect(chars).toBeGreaterThan(1300);
    expect(chars).toBeLessThan(1800);
  });
  it("same illustrative battery as EP003/EP004 everywhere; export disabled; 5 kW limit, reserve 20 %", () => {
    for (const s of raw.scenes)
      for (const k of s.electrical) {
        expect(k.scenario).toMatchObject({ inverterType: "hybrid", exportPermitted: false });
        expect(k.scenario.battery).toMatchObject({ capacityKwh: 10, minSoc: 0.2, maxDischargeKw: 5, dischargeEfficiency: 0.95 });
        expect(k.scenario.backup).toMatchObject({ maxOutputKw: 5, reserveSoc: 0.2 });
      }
  });
  it("S03 breakdown is computed from the scene battery and reveals in order on the lines", () => {
    const s = S("s03-usable-energy");
    const o = ov(s, "breakdown");
    expect(energyBreakdownAt(o, s)).toMatchObject({ input: { capacityKwh: 10, startSoc: 1, reserveSoc: 0.2, dischargeEfficiency: 0.95 } });
    expect(energyBreakdownAt(o, s).deliverableKwh).toBeCloseTo(7.6, 9);
    const f = o.steps!.map((st) => o.from + st.from);
    expect(f[0]).toBe(lineFrom(s, "narr-02"));
    expect(f[2]).toBe(lineFrom(s, "sunny-03"));
    f.forEach((v, i) => i > 0 && expect(v).toBeGreaterThan(f[i - 1]!));
  });
  it("S04: three independent scenarios from 100 % (A 15 h 12 min · B 7 h 36 min · C 3 h 48 min); synchronized clock", () => {
    const s = S("s04-scenarios");
    const o = ov(s, "scenarios");
    expect(o.from).toBe(lineFrom(s, "sunny-04"));
    const end = o.from + o.countdown!.from + o.countdown!.frames;
    const rows = batteryScenariosAt(o, s, end);
    expect(rows.map((r) => hm(r.estimate.hours))).toEqual([{ h: 15, m: 12 }, { h: 7, m: 36 }, { h: 3, m: 48 }]);
    for (const r of rows) expect(r.input).toMatchObject({ capacityKwh: 10, startSoc: 1, reserveSoc: 0.2, maxOutputKw: 5 });
    expect(rows.every((r) => r.progress.reachedReserve)).toBe(true);
    // halfway through the clock C has reached its reserve, A has not
    const mid = batteryScenariosAt(o, s, o.from + o.countdown!.from + o.countdown!.frames / 2);
    expect(mid[0]!.elapsedHours).toBeCloseTo(7.6, 6);
    expect(mid.map((r) => r.progress.reachedReserve)).toEqual([false, true, true]);
    expect(countdownHoursAt(o, o.from)).toBe(0);
  });
  it("S04 / S06 power cards add up to the rules engine's requested demand at every frame", () => {
    for (const id of ["s04-scenarios", "s06-output-limit"]) {
      const s = S(id);
      const cards = ov(s, "cards");
      for (let f = cards.from + 20; f < s.durationInFrames; f += 5) {
        const sum = powerCardsAt(cards, f).filter((c) => c.on).reduce((a, c) => a + c.kw, 0);
        const st = backupStateAt(s, f)!.st;
        // transitions blend over a few frames; only compare settled states
        if (Math.abs(st.requestedDemandKw - Math.round(st.requestedDemandKw * 10) / 10) < 1e-6) expect(sum).toBeCloseTo(st.requestedDemandKw, 6);
      }
    }
  });
  it("S06: 6 kW requested exceeds the 5 kW output (overload, as EP004); before that 2.5 kW is served", () => {
    const s = S("s06-output-limit");
    const tripF = s.electrical[2]!.frame;
    expect(backupStateAt(s, tripF - 5)!.st.backupStatus).toBe("backup-active");
    expect(backupStateAt(s, tripF + 10)!.st.backupStatus).toBe("overload");
    expect(backupStateAt(s, tripF + 10)!.st.requestedDemandKw).toBeCloseTo(6, 6);
  });
  it("S07: capacity comparison at 1 kW (3 h 48 min · 7 h 36 min · 11 h 24 min)", () => {
    const s = S("s07-choose-size");
    const o = ov(s, "sizes");
    const rows = batteryScenariosAt(o, s, o.from + 200);
    expect(rows.map((r) => r.input.capacityKwh)).toEqual([5, 10, 15]);
    expect(rows.map((r) => hm(r.estimate.hours))).toEqual([{ h: 3, m: 48 }, { h: 7, m: 36 }, { h: 11, m: 24 }]);
  });
});
