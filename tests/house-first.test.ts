/**
 * House-first storytelling (2026-12-08): reusable camera moves + world-anchored value tags.
 *  - moves start at the start framing, end at the end framing, are deterministic, smooth and overridable.
 *  - world-tag values come from the simulation inputs (never typed in) and format consistently.
 *  - the schema accepts the new overlay kind and shot params.
 */
import { describe, expect, it } from "vitest";
import { SHOTS, type ShotContext } from "../src/engine/cameras/shots";
import { formatWorldValue, worldTagText, worldValue } from "../src/engine/energy-flow/WorldTags";
import { Scene } from "../src/schemas/episode";

const MOVES = ["house-aerial", "aerial-to-roof", "roof-orbit", "front-exterior", "cutaway-reveal", "house-zoom-out", "house-to-characters"];
const ctx = (frame: number, params = {}): ShotContext => ({
  frame, durationInFrames: 101, aspect: 9 / 16, subject: () => [0, 2, 0], subject2: () => [-1, 5, -1], params,
});
const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe("house-first camera moves", () => {
  it("every move is registered, deterministic and finite", () => {
    for (const id of MOVES) {
      expect(SHOTS[id], id).toBeDefined();
      for (const f of [0, 25, 50, 100]) {
        const a = SHOTS[id]!(ctx(f));
        expect(SHOTS[id]!(ctx(f))).toEqual(a);
        expect([...a.position, ...a.target, a.fov].every(Number.isFinite)).toBe(true);
      }
    }
  });
  it("moves are smooth: no jump between consecutive frames", () => {
    for (const id of MOVES) {
      for (let f = 1; f <= 100; f++) {
        expect(dist(SHOTS[id]!(ctx(f)).position, SHOTS[id]!(ctx(f - 1)).position), `${id} @${f}`).toBeLessThan(1.2);
      }
    }
  });
  it("aerial-to-roof travels from the house (subject) to the array (subject2)", () => {
    const s = SHOTS["aerial-to-roof"]!(ctx(0));
    const e = SHOTS["aerial-to-roof"]!(ctx(100));
    expect(dist(s.target, [0, 0.8, 0])).toBeLessThan(1e-9);
    expect(dist(e.target, [-1, 5, -1])).toBeLessThan(1e-9);
    expect(dist(e.position, [-1, 5, -1])).toBeLessThan(dist(s.position, [0, 2, 0]));
  });
  it("params.start / params.end / lookLift override the preset framing", () => {
    const base = SHOTS["roof-orbit"]!(ctx(0));
    const o = SHOTS["roof-orbit"]!(ctx(0, { start: { height: 9 }, lookLift: 1 }));
    expect(o.position[1]).toBeCloseTo(2 + 9, 9);
    expect(o.target[1]).toBeCloseTo(base.target[1] + 1, 9);
    const e = SHOTS["roof-orbit"]!(ctx(100, { end: { fov: 50 } }));
    expect(e.fov).toBeCloseTo(50, 9);
  });
});

describe("world-tag values (from the simulation)", () => {
  const links = { household: { kw: 1.25 }, links: { "inverter-house": { kw: 1 }, "inverter-backup": { kw: 0.5 }, grid: { kw: 0.25 }, battery: { kw: 2 } } } as never;
  it("reads PV, house, inverter, grid, battery and SOC", () => {
    expect(worldValue("pvKw", { pvGeneration: 0.7, pvRatedKw: 5 })).toBeCloseTo(3.5, 12);
    expect(worldValue("pvRatedKw", { pvRatedKw: 5 })).toBe(5);
    expect(worldValue("houseKw", { links })).toBe(1.25);
    expect(worldValue("inverterKw", { links })).toBe(1.5);
    expect(worldValue("gridKw", { links })).toBe(0.25);
    expect(worldValue("batteryKw", { links })).toBe(2);
    expect(worldValue("batterySoc", { batterySoc: 0.6 })).toBe(0.6);
  });
  it("returns null without simulation data (tag shows its text only)", () => {
    expect(worldValue("pvKw", {})).toBeNull();
    expect(worldValue("houseKw", {})).toBeNull();
    expect(worldTagText({ text: "แผงโซลาร์", value: "pvKw" }, {})).toBe("แผงโซลาร์");
  });
  it("formats kWp, kW and SOC; {v} placeholder or appended", () => {
    expect(formatWorldValue("pvRatedKw", 5)).toBe("5 kWp");
    expect(formatWorldValue("pvKw", 3.456)).toBe("3.5 kW");
    expect(formatWorldValue("batterySoc", 0.604)).toBe("60%");
    expect(worldTagText({ text: "ผลิตได้ขณะนี้ {v}", value: "pvKw" }, { pvGeneration: 0.5, pvRatedKw: 5 })).toBe("ผลิตได้ขณะนี้ 2.5 kW");
    expect(worldTagText({ text: "กำลังพิกัด", value: "pvRatedKw" }, { pvRatedKw: 5 })).toBe("กำลังพิกัด 5 kWp");
  });
});

describe("schema", () => {
  it("accepts world-tag overlays and move params", () => {
    const r = Scene.safeParse({
      id: "t", durationInFrames: 90,
      environment: { id: "modern-thai-house" }, lighting: { preset: "golden-hour" },
      camera: { shots: [{ from: 0, preset: "aerial-to-roof", subject: "frontDoor", subject2: "arrayCenter", params: { start: { distance: 30 }, end: { fov: 34 }, lookLift: 0.5 } }] },
      overlays: [{ id: "pv", kind: "world-tag", world: "arrayCenter", value: "pvRatedKw", text: "{v}", lift: 80, from: 0, durationInFrames: 90 }],
    });
    expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  });
});
