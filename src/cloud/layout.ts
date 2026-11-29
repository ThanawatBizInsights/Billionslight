/** Owner-approved Google Drive folder structure (2026-11-29). Created only if missing; never renamed or deleted. */
import type { RenderQuality } from "./naming";
import { QUALITY_FOLDER } from "./naming";

export const DRIVE_TREE: Record<string, string[]> = {
  "01_Brand_Assets": ["Official_Logo", "Sunny", "Lumi", "Nutty", "Company_Building", "Visual_Standards"],
  "02_Reusable_Assets": ["Voiceovers", "Background_Music", "Sound_Effects", "Intro_Outro", "3D_Models"],
  "03_Episodes": [],
  "04_Final_Videos": ["Vertical_9x16", "Landscape_16x9"],
  "05_Render_Reports": ["Benchmarks", "Quality_Checks"],
  "06_Archive": [],
};

export const EPISODE_SUBFOLDERS = ["Script", "Storyboard", "Audio", "Draft_480p", "Preview_720p", "Final_1080p", "Thumbnails", "Reports"];

export const episodeFolder = (code: string, sub: string) => ["03_Episodes", code, sub];
export const qualityFolder = (code: string, q: RenderQuality) => episodeFolder(code, QUALITY_FOLDER[q]);
export const finalVideosFolder = (aspect: string) => ["04_Final_Videos", aspect === "16:9" ? "Landscape_16x9" : "Vertical_9x16"];
export const VOICE_FOLDER = ["02_Reusable_Assets", "Voiceovers"];
export const LOGO_FOLDER = ["01_Brand_Assets", "Official_Logo"];

/**
 * Voices whose audio is private (owner's cloned voice). Their WAVs, and any
 * render that contains them, are never uploaded while the Drive root is
 * shared by link, and never become plain GitHub artifacts.
 */
export const PRIVATE_VOICE_KEYS = ["narrator"];
