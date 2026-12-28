/**
 * EP010 Solar_Savings_Payback — episode data checks (Stage 2). The finance maths itself is covered by
 * tests/ep010-finance.test.ts.
 *  - every money overlay carries the same standard inputs (5 kWp × 4 = 20 kWh/day, 70 %, ฿4.50, ฿150,000, ฿1,500/yr)
 *    and its COMPUTED values match the captions (฿63 / ฿22,995 / ≈ ฿1,916 / ฿21,495 / ≈ 7 yr; ฿2,700 → ฿810).
 *  - S06 three houses: same system, cost, sun; 40 / 70 / 100 % → 12.9 / 7.0 / 4.8 yr, matching the spoken 13 / 7 / 5.
 *  - payback-timeline: crosses zero exactly at the payback; countdown in years.
 *  - wording: curtailment never "ไฟที่ทิ้ง"; ฿4.50 always labelled illustrative; no guaranteed savings; claims stay
 *    needs-human-review; no hard-coded energy colours in the new overlays.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode } from "../src/schemas/episode";
import { billCompareOf, financeOf, paybackCases, rate, savingsRows, thb, timelineOf, yr1 } from "../src/components/FinanceOverlays";
import { houseState } from "../src/engine/environments/registry";
import { episodeCode } from "../src/cloud/naming";

const root = path.join(__dirname, "..");
const raw = JSON.parse(fs.readFileSync(path.join(root, "src/episodes/ep010-solar-savings-payback.episode.json"), "utf8"));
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
const caption = (id: string) => ep.scenes.flatMap((s) => s.dialogue).find((d) => d.id === id)!.text;
const financeOverlays = ep.scenes.flatMap((s) => s.overlays.filter((o) => o.finance));

describe("EP010 identity and narration", () => {
  it("has the approved identity", () => {
    expect(ep.id).toBe("ep010-solar-savings-payback");
    expect(episodeCode("ep010-solar-savings-payback")).toMatchObject({ code: "EP010", tag: "Solar_Savings_Payback" });
  });
  it("carries the 21 Stage 1 lines in script order", () => {
    const ids = ep.scenes.flatMap((s) => s.dialogue.map((d) => d.id));
    expect(ids).toHaveLength(21);
    expect(new Set(ids).size).toBe(21);
    expect(ids.slice(0, 2)).toEqual(["narr-o1", "narr-o2"]);
    expect(ids.at(-1)).toBe("narr-09");
  });
  it("opens house-first on the whole house with 10 panels", () => {
    const s = ep.scenes[0]!;
    expect(s.environment.id).toBe("modern-thai-house");
    expect(s.environment.options).toMatchObject({ pvPanels: 10 });
    expect(s.camera.shots[0]!.preset).toBe("house-aerial");
    expect(s.dialogue[0]!.from).toBeLessThanOrEqual(6);
    expect(ep.scenes.map((x) => x.camera.shots[0]!.preset).slice(0, 3)).toEqual(["house-aerial", "cutaway-reveal", "house-to-characters"]);
  });
});

describe("EP010 money overlays (computed, Mode A)", () => {
  it("all use the same standard inputs", () => {
    expect(financeOverlays.length).toBeGreaterThanOrEqual(6);
    for (const o of financeOverlays) {
      expect(o.finance).toMatchObject({ solarKwhPerDay: 20, avoidedRate: 4.5, investment: 150000, maintenancePerYear: 1500 });
      if (!o.finance!.cases) expect(o.finance!.utilisation).toBe(0.7);
    }
  });
  it("S02 bar: 20 available, 14 used, 6 limited", () => {
    const r = financeOf(overlay("s02-available-used", "bar").finance!);
    expect(r.usedKwhPerDay).toBe(14);
    expect(r.unusedKwhPerDay).toBe(6);
    expect(caption("sunny-01")).toContain("14");
    expect(caption("narr-02")).toContain("6");
  });
  it("S03 calc: ฿63/day → ฿22,995/yr → ≈ ฿1,916/month, matching the captions", () => {
    const rows = savingsRows(overlay("s03-savings", "calc").finance!, ["daily", "annual", "monthly"]);
    expect(rows.map((r) => r.value)).toEqual(["63 บาท/วัน", "22,995 บาท/ปี", "≈ 1,916 บาท/เดือน"]);
    expect(caption("sunny-02")).toContain("63");
    expect(caption("narr-03")).toContain("22,995");
    expect(caption("narr-03")).toContain("1,916");
  });
  it("S04 bill: 600 kWh, 420 replaced, 180 bought; ฿2,700 → ฿810, saving ฿1,890 (energy charge only)", () => {
    const b = billCompareOf(overlay("s04-bill", "bill").finance!);
    expect(b).toMatchObject({ monthly: 600, offset: 420, remaining: 180, before: 2700, after: 810, saving: 1890 });
    for (const n of ["600", "420", "180"]) expect(caption("narr-04")).toContain(n);
    for (const n of ["2,700", "810", "1,890"]) expect(caption("sunny-03")).toContain(n);
  });
  it("S05: net ฿21,495/yr and payback ≈ 7 years", () => {
    const rows = savingsRows(overlay("s05-payback", "net").finance!, ["annual", "maintenance", "net"]);
    expect(rows[2]!.value).toBe("21,495 บาท/ปี");
    const p = savingsRows(overlay("s05-payback", "calc").finance!, ["payback"]);
    expect(p[0]!.value).toBe("≈ 7.0 ปี");
    expect(caption("narr-05")).toContain("21,495");
    expect(caption("sunny-04")).toContain("≈ 7");
  });
  it("payback-timeline crosses zero at the payback and sweeps 25 years", () => {
    const o = overlay("s05-payback", "timeline");
    const t = timelineOf(o.finance!);
    expect(t.cumulative[0]).toBe(-150000);
    expect(t.cumulative[6]!).toBeLessThan(0);
    expect(t.cumulative[7]!).toBeGreaterThan(0);
    expect(t.payback!).toBeCloseTo(6.978, 3);
    expect(o.countdown).toMatchObject({ hours: 25 });
  });
});

describe("EP010 S06 three houses", () => {
  const o = overlay("s06-three-houses", "cmp");
  const rows = paybackCases(o.finance!);
  it("same system, cost and sun at 40 / 70 / 100 %", () => {
    expect(rows.map((r) => r.utilisation)).toEqual([0.4, 0.7, 1]);
    expect(rows.map((r) => r.used)).toEqual([8, 14, 20]);
    expect(rows.map((r) => r.net)).toEqual([11640, 21495, 31350]);
    expect(scene("s06-three-houses").environment.options).toMatchObject({ a: { pvPanels: 10 }, b: { pvPanels: 10 }, c: { pvPanels: 10 } });
  });
  it("cards 12.9 / 7.0 / 4.8 match the spoken 13 / 7 / 5; C is labelled idealised", () => {
    expect(rows.map((r) => yr1(r.payback!))).toEqual(["12.9", "7.0", "4.8"]);
    expect(rows.map((r) => Math.round(r.payback!))).toEqual([13, 7, 5]);
    expect(caption("sunny-05")).toContain("13, 7 และ 5");
    expect(rows[2]!.note).toBe("กรณีอุดมคติ");
  });
  it("per-house window lights (house A evening-heavy)", () => {
    const st = scene("s06-three-houses").environment.states.at(-1)!.values;
    expect(houseState(st, "a").lights).toBeGreaterThan(houseState(st, "c").lights!);
    expect(houseState({ lights: 1 }, "b")).toEqual({ lights: 1 });
  });
});

describe("EP010 electrical + wording", () => {
  it("grid-tied without battery and Zero Export outside the battery discussion", () => {
    for (const s of ep.scenes.filter((x) => x.id !== "s07-battery-factors")) {
      for (const k of s.electrical) {
        expect(k.scenario.exportPermitted).toBe(false);
        expect(k.scenario.inverterType).toBe("grid-tied");
      }
    }
  });
  it("never calls curtailment wasted energy; ฿4.50 is labelled illustrative; no guarantees", () => {
    const text = JSON.stringify(raw);
    expect(text).not.toContain("ไฟที่ทิ้ง");
    expect(text).not.toMatch(/รับประกัน(ผล|การประหยัด)|การันตี/);
    expect(overlay("s03-savings", "calc").text).toContain("ตัวอย่างสมมติ");
    expect(caption("sunny-02")).toContain("สมมติ");
  });
  it("S07 battery stays qualitative (no battery figures on cards)", () => {
    const cards = scene("s07-battery-factors").overlays.flatMap((o) => o.cards ?? []);
    for (const c of cards) expect(`${c.title}${c.text}`).not.toMatch(/\d/);
  });
  it("claims stay needs-human-review with references", () => {
    expect(ep.technicalClaims.length).toBeGreaterThan(10);
    for (const c of ep.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      expect(c.referenceIds.length).toBeGreaterThan(0);
    }
    const used = new Set(ep.scenes.flatMap((s) => s.claimIds ?? []));
    for (const id of used) expect(ep.technicalClaims.some((c) => c.id === id)).toBe(true);
  });
  it("thb formats deterministically", () => {
    expect(thb(22995)).toBe("22,995");
    expect(thb(1916.25, 0)).toBe("1,916");
    expect(thb(-11178.4, 0)).toBe("−11,178");
    expect(thb(4.5)).toBe("4.5");
    expect(rate(4.5)).toBe("4.50");
    expect(rate(3)).toBe("3");
  });
  it("new overlays take energy colours only from the tokens", () => {
    const src = fs.readFileSync(path.join(root, "src/components/FinanceOverlays.tsx"), "utf8");
    for (const hex of ["#FBBF24", "#3B82F6", "#22C55E", "#22D3EE", "#64748B", "#EF4444"]) expect(src.toUpperCase()).not.toContain(hex);
  });
});
