/**
 * Production file naming (owner-approved, 2026-11-29):
 *   BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT_v01.mp4
 *   BL_EP001_RenderReport_v01.json · BL_EP001_Storyboard_v01.png
 * Draft main-video exports without the built-in closing add _MAIN; scene tests add _SCN-<id>.
 * Versions only ever go up; nothing is overwritten.
 */
import codes from "../episodes/episode-codes.json";

export type RenderQuality = "draft" | "preview" | "final";
export interface EpisodeCode {
  code: string;
  tag: string;
  category: string;
  topic: string;
  language: string;
  titleTh: string;
  titleEn: string;
}

export const SERIES = codes.series;

export function episodeCode(internalId: string): EpisodeCode {
  const c = (codes.episodes as Record<string, EpisodeCode>)[internalId];
  if (!c) throw new Error(`episode "${internalId}" has no production code in src/episodes/episode-codes.json`);
  if (!/^EP\d{3}$/.test(c.code)) throw new Error(`bad episode code "${c.code}" (expected EP###)`);
  return c;
}

/** Test/benchmark renders of an episode without a code use the internal id. */
export function episodeCodeOrTest(internalId: string): EpisodeCode {
  try {
    return episodeCode(internalId);
  } catch {
    return { code: "TEST", tag: internalId.replace(/[^A-Za-z0-9]+/g, "_"), category: "Test", topic: "", language: "TH", titleTh: "", titleEn: "" };
  }
}

export const aspectTag = (aspect: string) => aspect.replace(":", "x");
export const QUALITY_TAG: Record<RenderQuality, string> = { draft: "DRAFT", preview: "PREVIEW", final: "FINAL" };
/** Drive sub-folder of an episode per quality. */
export const QUALITY_FOLDER: Record<RenderQuality, string> = { draft: "Draft_480p", preview: "Preview_720p", final: "Final_1080p" };

const pad = (v: number) => `v${String(v).padStart(2, "0")}`;

/** Video base name without version, e.g. BL_EP001_OnGrid_Blackout_TH_9x16_DRAFT (scene tests add _SCN-<id>). */
export function videoBase(c: EpisodeCode, aspect: string, quality: RenderQuality, scope = "full"): string {
  const scn = scope === "full" ? "" : scope === "main" ? "_MAIN" : `_SCN-${scope.replace(/[^A-Za-z0-9-]+/g, "-")}`;
  return `BL_${c.code}_${c.tag}_${c.language}_${aspectTag(aspect)}_${QUALITY_TAG[quality]}${scn}`;
}

export const withVersion = (base: string, version: number, ext: string, suffix = "") => `${base}_${pad(version)}${suffix}${ext}`;

/** Next free version for `base` among existing file names (any extension / suffix). */
export function nextVersion(base: string, existing: string[]): number {
  const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}_v(\\d{2,})(?:[_.]|$)`);
  let max = 0;
  for (const n of existing) {
    const m = re.exec(n);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

export const NAME_PATTERN = /^BL_(EP\d{3}|TEST)_[A-Za-z0-9_]+_[A-Z]{2}_(9x16|16x9|4x5|1x1)_(DRAFT|PREVIEW|FINAL)(_SCN-[A-Za-z0-9-]+|_MAIN)?(_v\d{2,})?(_-14LUFS)?\.(mp4|th\.srt|jpg)$/;
