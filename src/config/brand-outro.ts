/**
 * The owner's branded outro, appended after the episode by scripts/edit/append-outro.mjs
 * (render-job `--outro=brand`). Lumi and Nutty appear here only (owner-approved end card).
 * 9:16 = the owner's original outro, unchanged (owner, 2026-11-30: a replacement comes later).
 * 16:9 = the native recomposition (BrandOutroLandscape, rendered silent).
 * The Sunny voice line replaces the outro's own audio; the settings match the approved EP001 final.
 * Files are private (git-ignored) and reach cloud runners through the encrypted asset vault.
 */
export type BrandOutro = {
  video: string;
  voice: string;
  voiceTrim: string;
  speechStart: number;
  voiceSpeechOnset: number;
  voiceGainDb: number;
};

const voice = {
  voice: "public/assets/brand/outro-sunny-voice.wav",
  voiceTrim: "1.60-1.95",
  speechStart: 0.25,
  voiceSpeechOnset: 0.1,
  voiceGainDb: -1.6,
};

export const BRAND_OUTROS: Record<"9:16" | "16:9", BrandOutro> = {
  "9:16": { video: "public/assets/brand/billionslight-outro-9x16.mp4", ...voice },
  "16:9": { video: "public/assets/brand/billionslight-outro-16x9.mp4", ...voice },
};

export function outroArgs(o: BrandOutro): string[] {
  return [`--outro=${o.video}`, `--voice=${o.voice}`, `--voice-trim=${o.voiceTrim}`, `--speech-start=${o.speechStart}`, `--voice-speech-onset=${o.voiceSpeechOnset}`, `--voice-gain-db=${o.voiceGainDb}`];
}
