/** Output formats and render-quality presets. */
import type { AspectRatio } from "../schemas/episode";

export const FORMATS: Record<AspectRatio, { width: number; height: number; label: string }> = {
  "9:16": { width: 1080, height: 1920, label: "Vertical (Reels / TikTok / Shorts)" },
  "16:9": { width: 1920, height: 1080, label: "Landscape (YouTube)" },
  "4:5": { width: 1080, height: 1350, label: "Portrait (Feed)" },
  "1:1": { width: 1080, height: 1080, label: "Square" },
};

export type QualityName = "draft" | "preview" | "final";

export interface QualityPreset {
  /** Multiplier applied to the format's full resolution. */
  scale: number;
  shadowMapSize: number;
  /** Canvas device-pixel-ratio-like supersampling for the WebGL canvas. */
  antialias: boolean;
  particleMultiplier: number;
  jpegQuality: number;
  crf: number;
}

/**
 * draft 480×854, preview 720×1280, final 1080×1920 for 9:16
 * (16:9: 854×480, 1280×720, 1920×1080). Same frames and timing in every preset.
 */
export const QUALITY: Record<QualityName, QualityPreset> = {
  draft: { scale: 4 / 9, shadowMapSize: 512, antialias: false, particleMultiplier: 0.5, jpegQuality: 70, crf: 28 },
  preview: { scale: 2 / 3, shadowMapSize: 1024, antialias: true, particleMultiplier: 0.75, jpegQuality: 80, crf: 23 },
  final: { scale: 1, shadowMapSize: 2048, antialias: true, particleMultiplier: 1, jpegQuality: 92, crf: 18 },
};

export const FPS = 30;

/**
 * Social-media safe area (fraction of frame) for 9:16. Keeps text clear of
 * platform UI (captions, buttons, profile strip).
 */
export const SAFE_AREA_9_16 = { top: 0.12, bottom: 0.2, left: 0.06, right: 0.12 };

/**
 * Size unit for text and overlays (1 = the approved 9:16 design at 1080×1920).
 * Vertical frames keep the original scale exactly. Landscape frames scale with the frame HEIGHT
 * (0.9 × height / 1080) so subtitles, labels and panels stay readable on a phone in 16:9; the old
 * min(h/1920, w/1080) made landscape text only 56 % of its vertical size.
 */
export function layoutUnit(width: number, height: number): number {
  return height > width * 1.2 ? Math.min(height / 1920, width / 1080) : (height / 1080) * 0.9;
}

/**
 * Output size of an episode render — the same rule as EpisodeComposition (preset scale, rounded to even
 * numbers for H.264, or an explicit WxH). Used by the quality check when the assembling machine rendered
 * no video itself (parallel renders).
 */
export function outputSize(aspect: AspectRatio, quality: QualityName, resolution?: string): { width: number; height: number } {
  if (resolution && resolution !== "auto") {
    const m = /^(\d+)x(\d+)$/.exec(resolution);
    if (m) return { width: Number(m[1]), height: Number(m[2]) };
  }
  const fmt = FORMATS[aspect];
  const even = (n: number) => Math.max(2, Math.round((n * QUALITY[quality].scale) / 2) * 2);
  return { width: even(fmt.width), height: even(fmt.height) };
}
