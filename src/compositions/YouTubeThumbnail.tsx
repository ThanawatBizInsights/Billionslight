/**
 * Reusable 16:9 YouTube thumbnail (1920×1080) built from a REAL rendered 3D frame of the episode
 * (approved Sunny/Ton models and environments), a bold Thai headline, an episode chip and the
 * official horizontal logo PNG on a white card (unmodified). Optional equipment close-up card.
 *
 * theme "warm-night": warm sunlight against deep navy shadows (navy gradient behind the headline).
 * theme "bright-day": sky blue / cream / warm yellow (cream headline card, bottom-left, so the
 * rooftop PV stays clear; the equipment close-up card sits top-left).
 * Headline lines starting with "*" are highlighted. Deterministic still (frame 0).
 */
import { AbsoluteFill, Img, continueRender, delayRender, staticFile } from "remotion";
import { useEffect, useState } from "react";
import { THAI_FONT_STACK, ensureFonts } from "../engine/subtitles/fonts";

const NAVY = "#0F2747";
const SUN = "#FBBF24";
const CREAM = "#FFF8EC";

export type YouTubeThumbnailProps = {
  image: string;
  /** CSS object-position of the scene frame. */
  imagePosition?: string;
  theme: "warm-night" | "bright-day";
  headline: string[];
  episode: string;
  detail?: string;
  detailLabel?: string;
  detailPosition?: string;
};

export function YouTubeThumbnail({ image, imagePosition = "50% 50%", theme, headline, episode, detail, detailLabel, detailPosition = "50% 45%" }: YouTubeThumbnailProps) {
  const [handle] = useState(() => delayRender("Loading Thai fonts"));
  useEffect(() => {
    ensureFonts().then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
  const night = theme === "warm-night";
  const text = night ? "#FFFFFF" : NAVY;
  const hi = night ? SUN : "#E08A00";
  return (
    <AbsoluteFill style={{ background: NAVY, fontFamily: THAI_FONT_STACK }}>
      <Img src={staticFile(image)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: imagePosition }} />
      {night ? (
        <>
          {/* warm key from the window side, deep navy in the shadows and behind the headline */}
          <AbsoluteFill style={{ background: "radial-gradient(ellipse 55% 60% at 52% 40%, rgba(255,190,90,0.28) 0%, rgba(255,190,90,0) 70%)", mixBlendMode: "screen" }} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse 62% 62% at 8% 12%, rgba(15,39,71,0.96) 0%, rgba(15,39,71,0.82) 45%, rgba(15,39,71,0) 100%), linear-gradient(0deg, rgba(15,39,71,0.35) 0%, rgba(15,39,71,0) 22%)" }} />
          <AbsoluteFill style={{ boxShadow: "inset 0 0 200px 30px rgba(8,20,40,0.6)" }} />
        </>
      ) : (
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(186,224,248,0.35) 0%, rgba(186,224,248,0) 40%), linear-gradient(0deg, rgba(251,191,36,0.10) 0%, rgba(251,191,36,0) 35%)" }} />
      )}

      {/* headline */}
      <div style={{ position: "absolute", left: 56, ...(night ? { top: 48 } : { bottom: 44 }), maxWidth: night ? 840 : 900, padding: night ? 0 : "26px 40px 30px", background: night ? "none" : CREAM, borderRadius: 34, borderBottom: night ? "none" : `12px solid ${SUN}`, boxShadow: night ? "none" : "0 16px 40px rgba(15,39,71,0.28)" }}>
        <div style={{ display: "inline-block", color: NAVY, background: SUN, fontWeight: 800, fontSize: 44, borderRadius: 14, padding: "4px 22px", marginBottom: 14 }}>{episode}</div>
        {headline.map((l, i) => {
          const h = l.startsWith("*");
          return (
            <div key={i} style={{ color: h ? hi : text, fontWeight: 800, fontSize: night ? 118 : 100, lineHeight: 1.16, letterSpacing: -1, textShadow: night ? "0 6px 22px rgba(0,0,0,0.55), 0 0 2px rgba(0,0,0,0.6)" : "none", WebkitTextStroke: night ? "0" : undefined, whiteSpace: "nowrap" }}>
              {h ? l.slice(1) : l}
            </div>
          );
        })}
      </div>

      {/* official logo, unmodified, on a white card */}
      <div style={{ position: "absolute", right: 48, top: 44, background: "#FFFFFF", borderRadius: 22, padding: "16px 26px", boxShadow: "0 10px 30px rgba(15,39,71,0.35)" }}>
        <Img src={staticFile("assets/branding/billionslight-logo-horizontal.png")} style={{ height: 92, width: "auto", display: "block" }} />
      </div>

      {detail ? (
        <div style={{ position: "absolute", left: 60, top: 48, width: 360, height: 360, borderRadius: 34, overflow: "hidden", border: "8px solid #FFFFFF", boxShadow: `0 0 0 6px ${SUN}, 0 16px 40px rgba(15,39,71,0.45)` }}>
          <Img src={staticFile(detail)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: detailPosition }} />
          {detailLabel ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, textAlign: "center", background: "rgba(15,39,71,0.92)", color: "#FFFFFF", fontWeight: 800, fontSize: 46, padding: "6px 0 10px" }}>{detailLabel}</div> : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

export const EP001_YT_THUMBNAIL: YouTubeThumbnailProps = {
  image: "assets/thumbnails/src/ep001-yt-interior.png",
  theme: "warm-night",
  headline: ["ไฟดับตอนแดดแรง", "*โซลาร์ยัง", "*ใช้ได้ไหม?"],
  episode: "EP001",
};

export const EP002_YT_THUMBNAIL: YouTubeThumbnailProps = {
  image: "assets/thumbnails/src/ep002-yt-house.png",
  theme: "bright-day",
  headline: ["โซลาร์ออนกริด", "*ทำงานอย่างไร?"],
  episode: "EP002",
  detail: "assets/thumbnails/src/ep002-yt-inverter.png",
  detailLabel: "อินเวอร์เตอร์",
};
