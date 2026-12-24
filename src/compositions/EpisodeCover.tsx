/**
 * Reusable episode cover / thumbnail (owner D8, 2026-12-01): built from REAL rendered 3D frames of the
 * episode (never AI art), with Thai typography and the official logo PNG (unmodified).
 *
 * Layout: a day frame and a night frame split on a diagonal (top/bottom for 4:5 and 9:16,
 * left/right for 16:9), a framed character portrait across the split, the headline on a navy band,
 * an episode chip and the official horizontal logo on a white card. Colours: board 01 navy and solar
 * yellow; the logo keeps its own colours. Deterministic still (frame 0).
 *
 * Images live under public/ (git-ignored thumbnails folder). Sizes: EpisodeCover4x5 (1080×1350),
 * EpisodeCover9x16 (1080×1920), EpisodeCover16x9 (1920×1080).
 */
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { THAI_FONT_STACK, ensureFonts } from "../engine/subtitles/fonts";

const NAVY = "#0F2747";
const SUN = "#FBBF24";

export type EpisodeCoverProps = {
  day: string;
  night: string;
  portrait: string;
  /** Equipment close-up card (e.g. the battery) with its label. */
  detail?: string;
  detailLabel?: string;
  /** Headline lines; a line starting with "*" is highlighted in solar yellow. */
  headline: string[];
  episode: string;
  dayLabel: string;
  nightLabel: string;
  /** CSS object-position of the day frame (to keep the roof panels below the headline). */
  dayPosition?: string;
};

function Chip({ text, night, s }: { text: string; night?: boolean; s: number }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 14 * s, background: "rgba(15,39,71,0.88)", color: "#F8FAFC", borderRadius: 999, padding: `${10 * s}px ${26 * s}px`, fontFamily: THAI_FONT_STACK, fontWeight: 800, fontSize: 40 * s, boxShadow: `0 ${6 * s}px ${18 * s}px rgba(0,0,0,0.3)` }}>
      <span style={{ width: 30 * s, height: 30 * s, borderRadius: 15 * s, background: night ? "transparent" : SUN, boxShadow: night ? `inset ${-9 * s}px ${-3 * s}px 0 0 #E2E8F0` : `0 0 ${16 * s}px ${SUN}` }} />
      {text}
    </div>
  );
}

export function EpisodeCover({ day, night, portrait, detail, detailLabel, headline, episode, dayLabel, nightLabel, dayPosition = "50% 55%" }: EpisodeCoverProps) {
  const [handle] = useState(() => delayRender("Loading Thai fonts"));
  useEffect(() => {
    ensureFonts().then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
  const { width, height } = useVideoConfig();
  const landscape = width > height;
  const s = Math.min(width, height) / 1080;
  // diagonal split: top/bottom (portrait formats) or left/right (landscape)
  const nightClip = landscape ? "polygon(56% 0, 100% 0, 100% 100%, 44% 100%)" : "polygon(0 60%, 100% 50%, 100% 100%, 0 100%)";
  const seam = landscape ? "polygon(55.6% 0, 56.4% 0, 44.4% 100%, 43.6% 100%)" : "polygon(0 59.6%, 100% 49.6%, 100% 50.4%, 0 60.4%)";
  const tall = height / width > 1.5;
  const portraitBox = landscape
    ? { left: width * 0.36, top: height * 0.3, w: 560 * s, h: 640 * s }
    : { left: width * 0.05, top: height * (tall ? 0.44 : 0.4), w: 470 * s, h: (tall ? 620 : 520) * s };
  return (
    <AbsoluteFill style={{ background: NAVY, fontFamily: THAI_FONT_STACK }}>
      {/* day and night each fill their own region (centred crop), split on a diagonal */}
      <div style={{ position: "absolute", left: 0, top: 0, width: landscape ? "60%" : "100%", height: landscape ? "100%" : "62%", overflow: "hidden" }}>
        <Img src={staticFile(day)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: dayPosition }} />
      </div>
      <div style={{ position: "absolute", inset: 0, clipPath: nightClip, overflow: "hidden" }}>
        <div style={{ position: "absolute", ...(landscape ? { left: "42%", top: 0, width: "58%", height: "100%" } : { left: 0, top: "48%", width: "100%", height: "52%" }) }}>
          <Img src={staticFile(night)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 40%" }} />
        </div>
      </div>
      <div style={{ position: "absolute", inset: 0, background: SUN, clipPath: seam }} />

      {/* headline band */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, padding: `${(landscape ? 34 : 56) * s}px ${48 * s}px ${36 * s}px`, background: `linear-gradient(180deg, rgba(15,39,71,0.94) 0%, rgba(15,39,71,0.86) 70%, rgba(15,39,71,0) 100%)`, width: landscape ? "60%" : "100%", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 * s, marginBottom: 18 * s }}>
          <div style={{ background: "#FFFFFF", borderRadius: 16 * s, padding: `${10 * s}px ${18 * s}px` }}>
            <Img src={staticFile("assets/branding/billionslight-logo-horizontal.png")} style={{ height: 70 * s, width: "auto", display: "block" }} />
          </div>
          <div style={{ color: NAVY, background: SUN, fontWeight: 800, fontSize: 34 * s, borderRadius: 12 * s, padding: `${6 * s}px ${18 * s}px` }}>{episode}</div>
        </div>
        {headline.map((l, i) => {
          const hi = l.startsWith("*");
          return (
            <div key={i} style={{ color: hi ? SUN : "#FFFFFF", fontWeight: 800, fontSize: (landscape ? 86 : tall ? 104 : 96) * s, lineHeight: 1.18, textShadow: `0 ${4 * s}px ${14 * s}px rgba(0,0,0,0.35)` }}>
              {hi ? l.slice(1) : l}
            </div>
          );
        })}
      </div>

      {/* day / night chips */}
      <div style={{ position: "absolute", ...(landscape ? { left: 48 * s, bottom: 56 * s } : { right: 44 * s, top: height * (tall ? 0.36 : 0.34) }) }}>
        <Chip text={dayLabel} s={s} />
      </div>
      <div style={{ position: "absolute", ...(landscape ? { right: 60 * s, bottom: 56 * s } : { left: width * 0.07, bottom: 70 * s }) }}>
        <Chip text={nightLabel} night s={s} />
      </div>

      {/* equipment close-up on the night side */}
      {detail ? (
        <div style={{ position: "absolute", ...(landscape ? { right: 60 * s, top: height * 0.2, width: 420 * s, height: 470 * s } : { right: width * 0.05, top: height * (tall ? 0.6 : 0.6), width: 380 * s, height: (tall ? 470 : 400) * s }), borderRadius: 36 * s, overflow: "hidden", border: `${8 * s}px solid #FFFFFF`, boxShadow: `0 0 0 ${6 * s}px #22C55E, 0 ${16 * s}px ${40 * s}px rgba(0,0,0,0.45)` }}>
          <Img src={staticFile(detail)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "60% 62%" }} />
          {detailLabel ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, textAlign: "center", background: "rgba(15,39,71,0.9)", color: "#F8FAFC", fontWeight: 800, fontSize: 40 * s, padding: `${8 * s}px 0` }}>{detailLabel}</div> : null}
        </div>
      ) : null}

      {/* character portrait across the split */}
      <div style={{ position: "absolute", left: portraitBox.left, top: portraitBox.top, width: portraitBox.w, height: portraitBox.h, borderRadius: 40 * s, overflow: "hidden", border: `${10 * s}px solid #FFFFFF`, boxShadow: `0 0 0 ${8 * s}px ${SUN}, 0 ${18 * s}px ${44 * s}px rgba(0,0,0,0.45)` }}>
        <Img src={staticFile(portrait)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "45% 35%" }} />
      </div>
    </AbsoluteFill>
  );
}

export const EP003_COVER: EpisodeCoverProps = {
  day: "assets/thumbnails/src/ep003-day-9x16.png",
  night: "assets/thumbnails/src/ep003-night-9x16.png",
  portrait: "assets/thumbnails/src/ep003-sunny.png",
  detail: "assets/thumbnails/src/ep003-battery.png",
  detailLabel: "แบตเตอรี่",
  headline: ["เก็บไฟจากแดด", "*ไว้ใช้ตอนกลางคืน", "ได้จริงไหม?"],
  episode: "EP003 · ระบบ Hybrid",
  dayLabel: "กลางวัน",
  nightLabel: "กลางคืน",
};
/** 4:5: the day area is shorter, so the crop moves down to keep the roof panels below the headline. */
export const EP003_COVER_4x5: EpisodeCoverProps = { ...EP003_COVER, dayPosition: "50% 39%" };
export const EP003_COVER_16x9: EpisodeCoverProps = { ...EP003_COVER, day: "assets/thumbnails/src/ep003-day-16x9.png", night: "assets/thumbnails/src/ep003-night-16x9.png" };
