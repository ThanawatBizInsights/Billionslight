/**
 * Native 16:9 recomposition of the owner's branded outro (9:16 source video).
 *
 * Landscape layout (not a crop or stretch):
 *  - left:  the original 9:16 outro (Sunny with Lumi and Nutty in front of the company
 *           building) in a portrait card, so the characters and Sunny's mouth timing stay intact;
 *  - right: the OFFICIAL logo PNG (unmodified), the Thai call to action and the contact details
 *           in large readable type;
 *  - end:   a full-frame landscape end card (official logo + contact) replaces the 9:16 AI end
 *           card, so the logo is never shown twice.
 * Deterministic (frame-based). Audio is added by scripts/edit/append-outro.mjs (voice + music bed).
 */
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { ensureFonts } from "../engine/subtitles/fonts";

export type BrandOutroLandscapeProps = {
  /** 9:16 outro video under public/. */
  video: string;
  /** Call-to-action lines (Thai). */
  cta: string[];
  /** Contact lines (e.g. phone). Owner-confirmed values only. */
  contact: string[];
  /** Owner-supplied real photo under public/ (licence plates censored), or empty to omit. */
  photo?: string;
  /** Frame where the 9:16 source switches to its end card (replaced by the landscape end card). */
  endCardFrom: number;
};

export const BRAND = { orange: "#FF5E1F", blue: "#1B28CE", navy: "#21409A", cream: "#F7F2E8" };

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export function BrandOutroLandscape({ video, cta, contact, endCardFrom, photo }: BrandOutroLandscapeProps) {
  const [handle] = useState(() => delayRender("Loading Thai fonts"));
  useEffect(() => {
    ensureFonts().then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
  const f = useCurrentFrame();
  const appear = (start: number, len = 14) => interpolate(f, [start, start + len], [0, 1], clamp);
  const endT = interpolate(f, [endCardFrom - 6, endCardFrom + 10], [0, 1], clamp);
  const rise = (start: number) => (1 - appear(start)) * 24;

  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, ${BRAND.cream} 0%, #FFFFFF 55%, #EEF1FB 100%)`, fontFamily: THAI_FONT_STACK }}>
      {/* brand accent bar */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 14, background: `linear-gradient(90deg, ${BRAND.orange}, ${BRAND.blue})` }} />

      {/* part 1: characters (left) + logo, CTA and contact (right) */}
      <AbsoluteFill style={{ opacity: 1 - endT }}>
        {/* the card shows the lower 80 % of the 9:16 outro: the AI-generated sign at the top shows an incorrect phone number */}
        <div style={{ position: "absolute", left: 140, top: 140, width: 556, height: 790, borderRadius: 36, overflow: "hidden", boxShadow: "0 18px 50px rgba(14,26,51,0.28)", background: "#000" }}>
          <OffthreadVideo src={staticFile(video)} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center bottom" }} />
        </div>
        <div style={{ position: "absolute", left: 780, top: 70, width: 1060, display: "flex", flexDirection: "column", gap: 34 }}>
          <div style={{ opacity: appear(4), transform: `translateY(${rise(4)}px)` }}>
            <Img src={staticFile("assets/branding/billionslight-logo-horizontal.png")} style={{ width: 640, height: "auto", display: "block" }} />
          </div>
          <div style={{ opacity: appear(14), transform: `translateY(${rise(14)}px)` }}>
            {cta.map((l, i) => (
              <div key={i} style={{ fontSize: i === 0 ? 58 : 46, fontWeight: 800, color: i === 0 ? BRAND.orange : BRAND.navy, lineHeight: 1.32 }}>{l}</div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 30, alignItems: "center", opacity: appear(26), transform: `translateY(${rise(26)}px)` }}>
            {photo ? <Img src={staticFile(photo)} style={{ width: 430, height: 298, objectFit: "cover", borderRadius: 22, boxShadow: "0 10px 30px rgba(14,26,51,0.25)" }} /> : null}
            <div style={{ display: "inline-flex", flexDirection: "column", gap: 8, background: BRAND.navy, color: "#FFFFFF", borderRadius: 22, padding: "24px 32px" }}>
              {contact.map((l, i) => (
                <div key={i} style={{ fontSize: i === contact.length - 1 ? 54 : 36, fontWeight: i === contact.length - 1 ? 800 : 600, letterSpacing: i === contact.length - 1 ? 1 : 0, whiteSpace: "nowrap" }}>{l}</div>
              ))}
            </div>
          </div>
        </div>
      </AbsoluteFill>

      {/* part 2: landscape end card */}
      <AbsoluteFill style={{ opacity: endT, alignItems: "center", justifyContent: "center", gap: 46 }}>
        <Img src={staticFile("assets/branding/billionslight-logo-stacked.png")} style={{ width: 560 * (0.94 + 0.06 * endT), height: "auto", display: "block" }} />
        <div style={{ display: "flex", gap: 28, alignItems: "center", color: BRAND.navy }}>
          {contact.map((l, i) => (
            <div key={i} style={{ fontSize: i === contact.length - 1 ? 58 : 40, fontWeight: i === contact.length - 1 ? 800 : 600 }}>{l}</div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export const OUTRO_LANDSCAPE_DEFAULTS: BrandOutroLandscapeProps = {
  video: "assets/brand/billionslight-outro-9x16.mp4",
  cta: ["ฝากกดติดตามด้วยนะครับ", "สนใจโซลาร์หรืออุปกรณ์ไฟฟ้า", "ทักหาแสงพันล้านได้เลยครับ!"],
  // phone confirmed from the owner's photo of the real sign (2026-11-30); the AI outro's sign shows a wrong number
  contact: ["โทร 062-156-6632"],
  photo: "assets/brand/building-sign-crop.jpg",
  endCardFrom: 172,
};
