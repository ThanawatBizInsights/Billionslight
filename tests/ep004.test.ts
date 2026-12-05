/**
 * EP004 episode data + story timeline validation (owner D3): SOC continuity across scenes with elapsed simulated
 * time and EP003's efficiencies, the reserve, the clock and electrical states in sync, the separate whole-house
 * example (D2), the transfer gap (D6) and the reconnection check (D7). Lines get a fixed 7 s duration so the
 * line anchors (onLine / afterLine) resolve the way they will with real audio.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Episode, type Scene } from "../src/schemas/episode";
import { prepareScene } from "../src/engine/scene/anchors";
import { applyDialogueTiming } from "../src/engine/audio/timing";
import { deriveEnergyState } from "../src/engine/energy-flow/scenario";
import { deriveFlowLinks } from "../src/engine/energy-flow/links";
import { clockHoursAt, socAt } from "../src/engine/energy-flow/soc";
import { transferGain } from "../src/engine/energy-flow/timeline";
import { backupStateAt, powerCardsAt, runtimeAt } from "../src/components/BackupOverlays";
import { episodeCode } from "../src/cloud/naming";

const raw = Episode.parse(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src/episodes/ep004-hybrid-blackout.episode.json"), "utf8")));
const timed = applyDialogueTiming({ ...raw, scenes: raw.scenes.map((s) => ({ ...s, dialogue: s.dialogue.map((d) => ({ ...d, durationInFrames: 210 })) })) });
const prepared = Object.fromEntries(timed.scenes.map((s) => [s.id, prepareScene(s, "9:16")])) as Record<string, Scene>;
const S = (id: string) => prepared[id]!;
const stateAt = (id: string, f: number) => backupStateAt(S(id), f)!.st;
const frameAtClock = (s: Scene, hours: number) => {
  for (let f = 0; f <= s.durationInFrames; f++) if (clockHoursAt(s.clock, f)! >= hours - 1e-9) return f;
  return -1;
};
const H = (t: string, nextDay = false) => {
  const [h, m] = t.split(":").map(Number);
  return h! + m! / 60 + (nextDay ? 24 : 0);
};

describe("EP004 episode data", () => {
  it("identity EP004 · Hybrid_Blackout; 9:16 + 16:9; draft; every claim needs human review and cites references", () => {
    expect(episodeCode("ep004-hybrid-blackout")).toMatchObject({ code: "EP004", tag: "Hybrid_Blackout" });
    expect(raw.formats).toContain("16:9");
    expect(raw.approval.status).toBe("draft");
    const refs = new Set(raw.references.map((r) => r.id));
    for (const c of raw.technicalClaims) {
      expect(c.status).toBe("needs-human-review");
      for (const r of c.referenceIds) expect(refs.has(r)).toBe(true);
    }
    const claims = new Set(raw.technicalClaims.map((c) => c.id));
    for (const s of raw.scenes) for (const id of s.claimIds ?? []) expect(claims.has(id)).toBe(true);
  });
  it("18 lines (D1 full version), owner's D4 opening line, script order kept", () => {
    const lines = raw.scenes.flatMap((s) => s.dialogue);
    expect(lines).toHaveLength(18);
    expect(lines[0]).toMatchObject({ id: "ton-01", text: "เอ๊ะ! ทำไมไฟบางจุดยังดับ ทั้งที่บ้านเรามีแบตเตอรี่?" });
    for (const s of raw.scenes) s.dialogue.forEach((d, i, a) => i > 0 && expect(d.from).toBeGreaterThan(a[i - 1]!.from));
  });
  it("same illustrative battery as EP003 on every keyframe; export disabled; backup limit 5 kW, reserve 20 %", () => {
    for (const s of raw.scenes)
      for (const k of s.electrical) {
        expect(k.scenario).toMatchObject({ inverterType: "hybrid", exportPermitted: false });
        expect(k.scenario.battery).toMatchObject({ capacityKwh: 10, minSoc: 0.2, maxSoc: 1, maxChargeKw: 5, maxDischargeKw: 5, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" });
        expect(k.scenario.backup).toMatchObject({ maxOutputKw: 5, reserveSoc: 0.2 });
      }
  });
});

describe("EP004 story timeline (D3)", () => {
  const clocked = ["s02-normal", "s03a-outage", "s03b-backup", "s04-essential", "s06-runtime", "s07-grid-returns"];
  it("clocked scenes in order; story time never runs backwards", () => {
    expect(Object.values(prepared).filter((s) => s.socTrack).map((s) => s.id)).toEqual(clocked);
    let last = -Infinity;
    for (const id of clocked) {
      const s = S(id);
      const a = clockHoursAt(s.clock, 0)!;
      const b = clockHoursAt(s.clock, s.durationInFrames)!;
      expect(b).toBeGreaterThanOrEqual(a);
      expect(a + (a < 12 ? 24 : 0)).toBeGreaterThanOrEqual(last - 1e-9);
      last = b + (b < 12 ? 24 : 0);
    }
  });
  it("12:55 → 13:00: 50.9 % → 50 % (discharging 1 kW); outage at 13:00 with SOC 50 %", () => {
    expect(S("s02-normal").socTrack![0]).toBeCloseTo(0.50877, 4);
    expect(S("s02-normal").socTrack!.at(-1)).toBeCloseTo(0.5, 4);
    const s = S("s03a-outage");
    const out = s.electrical.find((k) => k.scenario.gridStatus === "outage")!;
    expect(clockHoursAt(s.clock, out.frame)).toBeCloseTo(13, 6);
    expect(socAt(s, out.frame)).toBeCloseTo(0.5, 6);
  });
  it("SOC continuous across 13:00 → 16:30 (no reset): S03a → S03b → S04", () => {
    for (const [a, b] of [["s03a-outage", "s03b-backup"], ["s03b-backup", "s04-essential"]] as const) expect(S(b).socTrack![0]).toBeCloseTo(S(a).socTrack!.at(-1)!, 4);
  });
  it("15:00 → 88 %; battery full at 16:16; then PV curtailed 1 kW while essential loads are still served", () => {
    const s = S("s04-essential");
    expect(socAt(s, frameAtClock(s, 15))!).toBeCloseTo(0.88, 3);
    const full = s.socTrack!.findIndex((v) => v >= 1 - 1e-9);
    expect(clockHoursAt(s.clock, full)!).toBeCloseTo(H("16:16"), 1);
    const end = stateAt("s04-essential", s.durationInFrames - 1);
    expect(end).toMatchObject({ pvCurtailedKw: 1, backupLoadsPowered: true, houseLoadsPowered: false, gridConnected: false });
    expect(end.flows["pv-to-inverter"].kw).toBe(1);
    expect(end.flows["inverter-to-battery"].kw).toBe(0);
  });
  it("18:00 starts at 100 % (documented hold 16:30–18:00); reserve 20 % reached at 01:36; backup then stops", () => {
    const s = S("s06-runtime");
    expect(s.socTrack![0]).toBe(1);
    const res = s.socTrack!.findIndex((v) => v <= 0.2 + 1e-9);
    expect(clockHoursAt(s.clock, res)!).toBeCloseTo(H("01:36", true), 1);
    const before = stateAt("s06-runtime", res - 5);
    expect(before).toMatchObject({ backupStatus: "backup-active", backupLoadsPowered: true });
    expect(before.flows["battery-to-inverter"].kw).toBe(1);
    const after = stateAt("s06-runtime", res + 5);
    expect(after).toMatchObject({ backupStatus: "reserve-reached", backupLoadsPowered: false });
    expect(after.flows["battery-to-inverter"].kw).toBe(0);
    expect(s.socTrack!.at(-1)).toBeCloseTo(0.2, 6);
    expect(S("s07-grid-returns").socTrack![0]).toBeCloseTo(0.2, 6);
  });
  it("runtime card: 10 kWh × (100 − 20) % × 0.95 ÷ 1 kW = 7.6 h", () => {
    const o = S("s06-runtime").overlays.find((x) => x.kind === "runtime-card")!;
    expect(runtimeAt(S("s06-runtime"), o)).toMatchObject({ startSoc: 1, reserve: 0.2, loadKw: 1 });
    expect(runtimeAt(S("s06-runtime"), o)!.hours).toBeCloseTo(7.6, 6);
  });
  it("03:00 grid back → checking (still isolated, nothing flows to or from the grid) → 03:05 reconnected", () => {
    const s = S("s07-grid-returns");
    const back = frameAtClock(s, 3);
    const recon = s.electrical.find((k) => k.scenario.gridStatus === "connected")!;
    expect(clockHoursAt(s.clock, recon.frame)!).toBeCloseTo(H("03:05"), 1);
    const checking = stateAt("s07-grid-returns", Math.round((back + recon.frame) / 2));
    expect(checking).toMatchObject({ gridAvailable: true, gridConnected: false, gridIsolated: true, backupStatus: "grid-checking" });
    expect(checking.flows["grid-to-house"].kw + checking.flows["inverter-to-grid"].kw).toBe(0);
    const normal = stateAt("s07-grid-returns", recon.frame + 2);
    expect(normal).toMatchObject({ gridConnected: true, backupStatus: "grid-normal" });
    expect(normal.flows["grid-to-house"].kw).toBe(1.5);
    expect(normal.flows["inverter-to-battery"].kw).toBe(0); // no grid charging in this example
  });
});

describe("EP004 electrical rules", () => {
  it("during every outage: no import, no export, red only on the grid connection (or the overloaded output)", () => {
    for (const s of Object.values(prepared))
      for (const k of s.electrical) {
        const st = deriveEnergyState(k.scenario);
        const f = st.flows;
        expect(f["inverter-to-grid"].kw).toBe(0);
        if (!st.gridConnected) expect(f["grid-to-house"].kw).toBe(0);
        expect(f["inverter-to-battery"].active && f["battery-to-inverter"].active).toBe(false);
        // power balance: PV actually produced + battery discharge + import = served + charge
        expect(f["pv-to-inverter"].kw + f["battery-to-inverter"].kw + f["grid-to-house"].kw).toBeCloseTo(st.servedDemandKw + f["inverter-to-battery"].kw, 6);
        const l = deriveFlowLinks(st, k.scenario);
        if (st.backupStatus !== "overload" && st.backupStatus !== "overload-recovering") expect(l["inverter-backup"].warning || l["inverter-house"].warning).toBe(false);
      }
  });
  it("S01 transfer (D6): isolation first, a short gap with one flicker, then the essential circuit only", () => {
    const s = S("s01-hook");
    const out = s.electrical[1]!;
    expect(out.transferFrames).toBeGreaterThan(0);
    expect(transferGain(s.electrical, out.frame)).toBe(0);
    expect(transferGain(s.electrical, out.frame + out.transferFrames!)).toBe(1);
    const st = deriveEnergyState(out.scenario);
    expect(st).toMatchObject({ gridConnected: false, gridIsolated: true, backupLoadsPowered: true, houseLoadsPowered: false, servedDemandKw: 1 });
    expect(st.unservedNonEssentialKw).toBe(3);
  });
  it("S05 whole-house EXAMPLE (D2): 1 → 2.5 → 6 kW > 5 kW stops the output; heater off → 2.5 kW restores after the delay", () => {
    const s = S("s05-whole-house-example");
    expect(s.electrical.every((k) => k.scenario.backup?.wiring === "whole-house")).toBe(true);
    const label = s.overlays.find((o) => o.id === "example")!;
    expect(label.text).toBe("ตัวอย่างระบบสำรองไฟทั้งบ้าน\nกำลังจ่ายสูงสุด 5 kW");
    expect(s.overlays.find((o) => o.id === "separate")!.text).toContain("ไม่ใช่วงจรของบ้านในเรื่อง");
    expect(label.durationInFrames).toBeGreaterThanOrEqual(s.durationInFrames);
    const cards = s.overlays.find((o) => o.kind === "power-cards")!;
    const keys = s.electrical;
    const seq = keys.map((k) => deriveEnergyState(k.scenario));
    const over = keys.findIndex((_, i) => seq[i]!.backupStatus === "overload");
    expect(seq[over]).toMatchObject({ requestedDemandKw: 6, servedDemandKw: 0, houseLoadsPowered: false });
    expect(seq.some((x) => x.backupStatus === "overload-recovering")).toBe(true);
    expect(seq.at(-1)).toMatchObject({ backupStatus: "backup-active", requestedDemandKw: 2.5, servedDemandKw: 2.5 });
    expect(seq.at(-1)!.flows["battery-to-inverter"].kw).toBe(0.5);
    // the power cards add up to the engine's requested demand at every frame
    for (let f = 0; f < s.durationInFrames; f += 3) {
      const sum = powerCardsAt(cards, f).filter((c) => c.on).reduce((a, c) => a + c.kw, 0);
      if (f >= cards.from) expect(sum).toBeCloseTo(backupStateAt(s, f)!.st.requestedDemandKw, 6);
    }
    // the recovery waits for the configured delay after the heater goes off
    const off = keys.findIndex((_, i) => i > over && seq[i]!.requestedDemandKw === 2.5);
    const restore = keys.findIndex((_, i) => i > off && seq[i]!.backupStatus === "backup-active");
    expect(keys[restore]!.frame - keys[off]!.frame).toBe(45);
    expect(S("s05-whole-house-example").socTrack).toBeUndefined(); // not on the story clock
  });
  it("S04 / S06 / S07 essential wiring; the story house wiring never changes", () => {
    for (const id of ["s01-hook", "s02-normal", "s03a-outage", "s03b-backup", "s04-essential", "s06-runtime", "s07-grid-returns", "s08-summary"])
      for (const k of S(id).electrical) expect(k.scenario.backup?.wiring).toBe("essential");
  });
});
