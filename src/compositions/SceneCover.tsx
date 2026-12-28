/**
 * Reusable single-scene cover (EP004, owner D10): ONE full-bleed real 3D frame (e.g. a night street), the
 * headline over the scene's empty sky, the official horizontal logo PNG (unmodified) on a white card, an
 * episode chip, and an optional framed equipment close-up. Visually distinct from EpisodeCover (day/night
 * split). Deterministic still. Images live under public/ (git-ignored thumbnails folder).
 * Sizes: SceneCover4x5 (1080×1350), SceneCover9x16 (1080×1920), SceneCover16x9 (1920×1080).
 */
import { AbsoluteFill, Img, staticFile, useVideoConfig, continueRender, delayRender } from "remotion";
import { useEffect, useState } from "react";
import { THAI_FONT_STACK, ensureFonts } from "../engine/subtitles/fonts";

const NAVY = "#0F2747";
const SUN = "#FBBF24";
const CYAN = "#22D3EE";

export type SceneCoverProps = {
  /** Full-bleed scene per aspect key ("9x16" | "4x5" | "16x9"). */
  scenes: Record<string, string>;
  headline: string[];
  episode: string;
  detail?: string;
  detailLabel?: string;
  /** Small label pinned to the scene (e.g. the lit backup room). */
  callout?: string;
};

export function SceneCover({ scenes, headline, episode, detail, detailLabel, callout }: SceneCoverProps) {
  const [handle] = useState(() => delayRender("Loading Thai fonts"));
  useEffect(() => {
    ensureFonts().then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
  const { width, height } = useVideoConfig();
  const landscape = width > height;
  const tall = height / width > 1.5;
  const key = landscape ? "16x9" : tall ? "9x16" : "4x5";
  const s = Math.min(width, height) / 1080;
  const fs = (landscape ? 100 : tall ? 118 : 104) * s;
  return (
    <AbsoluteFill style={{ background: NAVY, fontFamily: THAI_FONT_STACK }}>
      <Img src={staticFile(scenes[key]!)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      {/* darken the sky behind the headline only; the scene keeps its own contrast */}
      <div style={{ position: "absolute", inset: 0, background: landscape ? "linear-gradient(90deg, rgba(10,24,46,0.85) 0%, rgba(10,24,46,0.55) 40%, rgba(10,24,46,0) 60%)" : "linear-gradient(180deg, rgba(10,24,46,0.8) 0%, rgba(10,24,46,0.45) 30%, rgba(10,24,46,0) 45%)" }} />

      <div style={{ position: "absolute", left: 56 * s, top: (landscape ? 52 : 64) * s, right: landscape ? width * 0.44 : 56 * s }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 * s, marginBottom: 26 * s }}>
          <div style={{ background: "#FFFFFF", borderRadius: 16 * s, padding: `${10 * s}px ${18 * s}px` }}>
            <Img src={staticFile("assets/branding/billionslight-logo-horizontal.png")} style={{ height: 70 * s, width: "auto", display: "block" }} />
          </div>
          <div style={{ color: NAVY, background: SUN, fontWeight: 800, fontSize: 34 * s, borderRadius: 12 * s, padding: `${6 * s}px ${18 * s}px` }}>{episode}</div>
        </div>
        {headline.map((l, i) => {
          const hi = l.startsWith("*");
          return (
            <div key={i} style={{ color: hi ? SUN : "#FFFFFF", fontWeight: 800, fontSize: fs, lineHeight: 1.16, textShadow: `0 ${4 * s}px ${18 * s}px rgba(0,0,0,0.55)` }}>
              {hi ? l.slice(1) : l}
            </div>
          );
        })}
        {callout ? (
          <div style={{ marginTop: 26 * s, display: "inline-flex", alignItems: "center", gap: 14 * s, background: "rgba(15,39,71,0.9)", color: "#F8FAFC", borderRadius: 999, padding: `${10 * s}px ${26 * s}px`, fontWeight: 800, fontSize: 38 * s, border: `${3 * s}px solid ${CYAN}` }}>
            <span style={{ width: 24 * s, height: 24 * s, borderRadius: 12 * s, background: CYAN, boxShadow: `0 0 ${14 * s}px ${CYAN}` }} />
            {callout}
          </div>
        ) : null}
      </div>

      {detail ? (
        <div
          style={{
            position: "absolute",
            ...(landscape ? { left: 56 * s, bottom: 56 * s, width: 400 * s, height: 360 * s } : { right: 48 * s, bottom: (tall ? 300 : 120) * s, width: (tall ? 380 : 340) * s, height: (tall ? 440 : 360) * s }),
            borderRadius: 36 * s,
            overflow: "hidden",
            border: `${8 * s}px solid #FFFFFF`,
            boxShadow: `0 0 0 ${6 * s}px #22C55E, 0 ${16 * s}px ${40 * s}px rgba(0,0,0,0.5)`,
          }}
        >
          <Img src={staticFile(detail)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "55% 40%" }} />
          {detailLabel ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, textAlign: "center", background: "rgba(15,39,71,0.92)", color: "#F8FAFC", fontWeight: 800, fontSize: 36 * s, padding: `${8 * s}px 0` }}>{detailLabel}</div> : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

export const EP004_COVER: SceneCoverProps = {
  scenes: { "9x16": "assets/thumbnails/src/ep004-street-9x16.png", "4x5": "assets/thumbnails/src/ep004-street-4x5.png", "16x9": "assets/thumbnails/src/ep004-street-16x9.png" },
  headline: ["ไฟดับทั้งซอย", "*ทำไมบ้านนี้", "*ยังมีไฟใช้?"],
  episode: "EP004 · ระบบ Hybrid",
  detail: "assets/thumbnails/src/ep004-battery.png",
  detailLabel: "แบตเตอรี่ · ไฟสำรอง",
  callout: "ไฟสำรองเฉพาะวงจรที่จำเป็น",
};

// EP005 (battery sizing): Sunny and Ton beside the 10 kWh battery in the garage at night (grid outage, battery
// supplying the backup circuit), inset = night cutaway house on battery. Figures are the episode's own example.
export const EP005_COVER: SceneCoverProps = {
  scenes: { "9x16": "assets/thumbnails/src/ep005-garage-9x16.png", "4x5": "assets/thumbnails/src/ep005-garage-4x5.png", "16x9": "assets/thumbnails/src/ep005-garage-16x9.png" },
  headline: ["แบตเตอรี่ 10 kWh", "*ใช้ไฟได้นาน", "*กี่ชั่วโมง?"],
  episode: "EP005 · ขนาดแบตเตอรี่",
  detail: "assets/thumbnails/src/ep005-cutaway.png",
  detailLabel: "ใช้ไฟมาก หมดเร็ว",
  callout: "500 W ≈ 15 ชม. · 2,000 W ไม่ถึง 4 ชม.",
};

// EP006 (kW vs kWh), house-first cover 2 chosen by the owner 2026-12-08: the cutaway house in morning light with
// live V3 flows (panels → inverter → battery → home); no characters in front of the house; no inset.
export const EP006_COVER: SceneCoverProps = {
  scenes: { "9x16": "assets/thumbnails/src/ep006hf-cutaway-9x16.png", "4x5": "assets/thumbnails/src/ep006hf-cutaway-4x5.png", "16x9": "assets/thumbnails/src/ep006hf-cutaway-16x9.png" },
  headline: ["kW กับ kWh", "*ต่างกัน", "*ยังไง?"],
  episode: "EP006 · kW กับ kWh",
  callout: "กำลังไฟฟ้า กับ พลังงานไฟฟ้า",
};

// EP009 (solar sizing), cover B chosen by the owner 2026-12-17: the twin solar houses from one camera per aspect,
// midday on the left and night on the right, joined on a yellow diagonal (scripts/episodes/build-ep009-cover-scenes.mjs
// + scripts/review/day-night-split.py); no characters, no inset.
export const EP009_COVER: SceneCoverProps = {
  scenes: { "9x16": "assets/thumbnails/src/ep009cB-9x16.png", "4x5": "assets/thumbnails/src/ep009cB-4x5.png", "16x9": "assets/thumbnails/src/ep009cB-16x9.png" },
  headline: ["ค่าไฟเท่ากัน", "*ทำไมติดโซลาร์", "*ไม่เท่ากัน?"],
  episode: "EP009 · ขนาดระบบโซลาร์",
  callout: "ใช้ไฟกลางวัน ☀ · ใช้ไฟกลางคืน ☾",
};

// EP010 cover C (owner choice, 2026-12-22): three identical 5 kWp houses at midday, a use-% tag over each array;
// payback callout from finance.ts S06 (12.89 / 6.98 / 4.78 yr, rounded, labelled as an example). No characters, no inset
// (scripts/episodes/build-ep010-cover-scenes.mjs).
export const EP010_COVER: SceneCoverProps = {
  scenes: { "9x16": "assets/thumbnails/src/ep010cC-9x16.png", "4x5": "assets/thumbnails/src/ep010cC-4x5.png", "16x9": "assets/thumbnails/src/ep010cC-16x9.png" },
  headline: ["โซลาร์เหมือนกัน", "*ทำไมคืนทุน", "*ไม่เท่ากัน?"],
  episode: "EP010 · ความคุ้มค่าโซลาร์",
  callout: "คืนทุน ≈ 13 · 7 · 5 ปี (ตัวอย่าง)",
};
