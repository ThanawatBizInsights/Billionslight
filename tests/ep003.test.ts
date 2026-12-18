import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode } from "../src/schemas/episode";
import { prepareScene } from "../src/engine/scene/anchors";
import { deriveEnergyState } from "../src/engine/energy-flow/scenario";
import { deriveFlowLinks } from "../src/engine/energy-flow/links";
import { clockHoursAt } from "../src/engine/energy-flow/soc";
import { episodeCode } from "../src/cloud/naming";

const ep = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src/episodes/ep003-hybrid-basics.episode.json"), "utf8")));
const prepared = ep.scenes.map((s) => prepareScene(s, "9:16"));

describe("EP003 episode data", () => {
  it("identity: EP003 · Hybrid_Basics; 9:16 with a 16:9 layout; draft with claims awaiting review", () => {
    expect(episodeCode("ep003-hybrid-basics")).toMatchObject({ code: "EP003", tag: "Hybrid_Basics" });
    expect(ep.aspectRatio).toBe("9:16");
    expect(ep.formats).toContain("16:9");
    expect(ep.approval.status).toBe("draft");
    expect(ep.technicalClaims.every((c) => c.status === "needs-human-review")).toBe(true);
  });
  it("every claim cites existing references; every scene claimId exists", () => {
    const refs = new Set(ep.references.map((r) => r.id));
    for (const c of ep.technicalClaims) for (const r of c.referenceIds) expect(refs.has(r)).toBe(true);
    const claims = new Set(ep.technicalClaims.map((c) => c.id));
    for (const s of ep.scenes) for (const id of s.claimIds ?? []) expect(claims.has(id)).toBe(true);
  });
  it("dialogue: 15 lines, cast only Sunny/Ton/narrator, `from` increases in script order, D1 line present", () => {
    const lines = ep.scenes.flatMap((s) => s.dialogue);
    expect(lines).toHaveLength(15);
    for (const s of ep.scenes) s.dialogue.forEach((d, i, a) => i > 0 && expect(d.from).toBeGreaterThan(a[i - 1]!.from));
    expect(new Set(lines.map((l) => l.castId ?? "narrator"))).toEqual(new Set(["sunny", "ton", "narrator"]));
    expect(lines.find((l) => l.id === "sunny-03")!.text).toContain("kWh คือปริมาณพลังงานไฟฟ้า");
  });
  it("D2 battery on every hybrid keyframe: 10 kWh, 20–100 %, 5 kW/5 kW, 95 %/95 %, self-use, export disabled", () => {
    for (const s of ep.scenes) for (const k of s.electrical) {
      expect(k.scenario).toMatchObject({ inverterType: "hybrid", gridStatus: "connected", exportPermitted: false });
      expect(k.scenario.battery).toMatchObject({ present: true, capacityKwh: 10, minSoc: 0.2, maxSoc: 1, maxChargeKw: 5, maxDischargeKw: 5, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" });
    }
  });
  it("SOC is continuous between clocked scenes and stays within 20–100 %", () => {
    const clocked = prepared.filter((s) => s.socTrack);
    expect(clocked.map((s) => s.id)).toEqual(["s03a-day-equipment", "s03b-day-cutaway", "s04-cloud", "s05a-night-question", "s05b-night-battery", "s06-reserve"]);
    for (let i = 1; i < clocked.length; i++) expect(clocked[i]!.socTrack![0]).toBeCloseTo(clocked[i - 1]!.socTrack!.at(-1)!, 3);
    for (const s of clocked) for (const v of s.socTrack!) expect(v).toBeGreaterThanOrEqual(0.2 - 1e-9), expect(v).toBeLessThanOrEqual(1);
    expect(clocked[0]!.socTrack![0]).toBeCloseTo(0.3);
    expect(clocked[1]!.socTrack!.at(-1)).toBeCloseTo(0.87, 3);
    expect(clocked.at(-1)!.socTrack!.at(-1)).toBeCloseTo(0.2, 6);
  });
  it("story clock never runs backwards and the day/night order is kept", () => {
    const hours = prepared.filter((s) => s.clock.length).map((s) => [clockHoursAt(s.clock, 0)!, clockHoursAt(s.clock, s.durationInFrames)!]);
    for (const [a, b] of hours) expect(b).toBeGreaterThanOrEqual(a!);
    for (let i = 1; i < hours.length; i++) expect(hours[i]![0]).toBeGreaterThanOrEqual(hours[i - 1]![1]!);
  });
  it("scene states from the rules engine match the approved table (balance holds, no charge+discharge)", () => {
    const at = (id: string, which: "first" | "last") => {
      const s = prepared.find((x) => x.id === id)!;
      const k = which === "first" ? s.electrical[0]! : s.electrical.at(-1)!;
      return deriveEnergyState(k.scenario).flows;
    };
    expect(at("s03b-day-cutaway", "first")).toMatchObject({ "pv-to-inverter": { kw: 5 }, "inverter-to-battery": { kw: 2 }, "grid-to-house": { kw: 0 } });
    expect(at("s04-cloud", "last")).toMatchObject({ "pv-to-inverter": { kw: 1 }, "battery-to-inverter": { kw: 2 }, "grid-to-house": { kw: 0 } });
    expect(at("s05b-night-battery", "first")).toMatchObject({ "battery-to-inverter": { kw: 2 }, "grid-to-house": { kw: 0 } });
    expect(at("s06-reserve", "first")).toMatchObject({ "battery-to-inverter": { kw: 2 } });
    expect(at("s06-reserve", "last")).toMatchObject({ "battery-to-inverter": { kw: 0 }, "grid-to-house": { kw: 2 } });
    for (const s of prepared) for (const k of s.electrical) {
      const f = deriveEnergyState(k.scenario).flows;
      expect(f["inverter-to-battery"].active && f["battery-to-inverter"].active).toBe(false);
      expect(f["pv-to-inverter"].kw + f["battery-to-inverter"].kw + f["grid-to-house"].kw).toBeCloseTo(k.scenario.householdLoadKw + f["inverter-to-battery"].kw + f["inverter-to-grid"].kw, 6);
      expect(f["inverter-to-grid"].kw).toBe(0);
      const l = deriveFlowLinks(deriveEnergyState(k.scenario), k.scenario);
      expect(Object.values(l).some((x) => x.warning)).toBe(false);
    }
  });
});
