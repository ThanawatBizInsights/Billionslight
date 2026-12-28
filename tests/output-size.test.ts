import { describe, expect, it } from "vitest";
import { outputSize } from "../src/config/formats";

describe("outputSize (shared by EpisodeComposition and the quality check)", () => {
  it("matches the approved presets", () => {
    expect(outputSize("9:16", "draft")).toEqual({ width: 480, height: 854 });
    expect(outputSize("9:16", "preview")).toEqual({ width: 720, height: 1280 });
    expect(outputSize("9:16", "final")).toEqual({ width: 1080, height: 1920 });
    expect(outputSize("16:9", "draft")).toEqual({ width: 854, height: 480 });
    expect(outputSize("16:9", "preview")).toEqual({ width: 1280, height: 720 });
    expect(outputSize("16:9", "final")).toEqual({ width: 1920, height: 1080 });
    expect(outputSize("9:16", "preview", "540x960")).toEqual({ width: 540, height: 960 });
  });
});
