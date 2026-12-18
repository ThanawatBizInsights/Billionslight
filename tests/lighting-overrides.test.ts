import { describe, expect, it } from "vitest";
import { applyLightingOverrides } from "../src/engine/scene/SceneView";
import { getLightingPreset } from "../src/engine/lighting/presets";

describe("lighting.overrides", () => {
  const night = getLightingPreset("night");
  it("empty overrides return the preset unchanged (existing episodes)", () => {
    expect(applyLightingOverrides(night, {})).toBe(night);
    expect(applyLightingOverrides(night, undefined)).toBe(night);
  });
  it("numbers replace, objects merge one level, unknown/wrong types ignored", () => {
    const o = applyLightingOverrides(night, { exposure: 1.45, ambient: { intensity: 0.32, bogus: 1 }, nope: 3, interiorGlow: "x" });
    expect(o.exposure).toBe(1.45);
    expect(o.ambient).toEqual({ color: night.ambient.color, intensity: 0.32 });
    expect(o.interiorGlow).toBe(night.interiorGlow);
    expect((o as unknown as Record<string, unknown>).nope).toBeUndefined();
    expect(night.exposure).toBe(1.1); // preset not mutated
  });
});
