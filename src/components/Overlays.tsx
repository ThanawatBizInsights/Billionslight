/**
 * 2D overlay layer: titles, labels, legend, subtitles. Positioned inside the
 * social-media safe area; sizes scale with the render resolution.
 */
import { ModuleGrid, MonitorCard } from "./InverterOverlays";
import { BillCard, EnergyCounter, EqualEnergy, PowerMeter, PowerTimeGraph } from "./EnergyOverlays";
import { BatteryGauge, ClockBadge, SummaryCards } from "./BatteryOverlays";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SCENE_COLORS } from "../config/palette";
import { ENERGY_FLOW_COLORS, ENERGY_FLOW_LEGEND_TH, type EnergyFlowCategory } from "../config/energy-flow";
import { PulseSwatch } from "../engine/energy-flow/FlowLabels";
import { SAFE_AREA_9_16, layoutUnit } from "../config/formats";
import type { Scene } from "../schemas/episode";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import { EnergyBalance } from "./EnergyBalance";
import { BackupCapacity, BackupStatusBadge, GridStatus, LoadGroups, PowerCards, RuntimeCard } from "./BackupOverlays";
import { BatteryScenarios, CalcSteps, EnergyBreakdown } from "./SizingOverlays";
import { CompareCards, GridPoint, PriorityCard, PvCapacity } from "./ExportOverlays";
import { BillCompare, PaybackCompare, PaybackTimeline, SavingsCalc, UseBar } from "./FinanceOverlays";
import { DayProfile, SizingCompare } from "./SolarSizingOverlays";

/** Overlay style keys → energy-flow categories (old short keys still accepted). */
const OVERLAY_ENERGY_KEYS: Record<string, EnergyFlowCategory> = {
  solar: "solarDC",
  grid: "utilityGridAC",
  battery: "batteryDC",
  inverter: "inverterAC",
  load: "householdLoad",
  inactive: "inactive",
  fault: "fault",
  solarDC: "solarDC",
  utilityGridAC: "utilityGridAC",
  batteryDC: "batteryDC",
  inverterAC: "inverterAC",
  householdLoad: "householdLoad",
};
const energyKey = (k: string): EnergyFlowCategory | undefined => OVERLAY_ENERGY_KEYS[k.replace("energy-", "")];

type Overlay = Scene["overlays"][number];

function useUnit() {
  const { height, width } = useVideoConfig();
  return layoutUnit(width, height);
}

function fadeFor(frame: number, o: Overlay) {
  const local = frame - o.from;
  const inT = interpolate(local, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const outT = interpolate(local, [o.durationInFrames - 10, o.durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { opacity: Math.min(inT, outT), rise: (1 - inT) * 24 };
}

function Positioned({ o, children }: { o: Overlay; children: React.ReactNode }) {
  const { width, height } = useVideoConfig();
  // social safe area for vertical video; simple margins for landscape/square review sheets
  const sa = height > width * 1.2 ? SAFE_AREA_9_16 : { top: 0.06, bottom: 0.06, left: 0.04, right: 0.04 };
  const left = (sa.left + (1 - sa.left - sa.right) * o.anchor[0]) * width;
  const top = (sa.top + (1 - sa.top - sa.bottom) * o.anchor[1]) * height;
  return (
    <div style={{ position: "absolute", left, top, transform: "translate(-50%, -50%)", width: "max-content", maxWidth: width * (1 - sa.left - sa.right) }}>{children}</div>
  );
}

function Title({ text, u, compact = false }: { text: string; u: number; compact?: boolean }) {
  return (
    <div
      style={{
        fontFamily: THAI_FONT_STACK,
        fontWeight: 800,
        fontSize: (compact ? 46 : 76) * u,
        lineHeight: compact ? 1.35 : 1.45,
        color: "#FFFFFF",
        textAlign: "center",
        textShadow: `0 ${4 * u}px ${18 * u}px rgba(14,26,51,0.75)`,
        whiteSpace: "pre-line",
      }}
    >
      {text}
    </div>
  );
}

function Label({ text, u, color }: { text: string; u: number; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16 * u,
        padding: `${14 * u}px ${30 * u}px`,
        borderRadius: 999,
        background: "rgba(14,26,51,0.78)",
        border: `${3 * u}px solid ${color}`,
        fontFamily: THAI_FONT_STACK,
        fontWeight: 700,
        fontSize: 44 * u,
        lineHeight: 1.5,
        color: "#FFFFFF",
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 22 * u, height: 22 * u, borderRadius: 99, background: color, boxShadow: `0 0 ${16 * u}px ${color}` }} />
      {text}
    </div>
  );
}

function Legend({ keys, u }: { keys: EnergyFlowCategory[]; u: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10 * u,
        padding: `${20 * u}px ${28 * u}px`,
        borderRadius: 24 * u,
        background: "rgba(14,26,51,0.72)",
        fontFamily: THAI_FONT_STACK,
        fontWeight: 400,
        fontSize: 32 * u,
        lineHeight: 1.5,
        color: "#E8EDF8",
      }}
    >
      {keys.map((k) => (
        <div key={k} style={{ display: "flex", alignItems: "center", gap: 16 * u, whiteSpace: "nowrap" }}>
          <PulseSwatch color={ENERGY_FLOW_COLORS[k]} u={u} width={48} outline={k === "householdLoad"} />
          {ENERGY_FLOW_LEGEND_TH[k]}
        </div>
      ))}
    </div>
  );
}

/**
 * Official Billionslight logo, shown exactly as supplied (never redrawn,
 * recoloured, cropped or re-proportioned). Files live in public/assets/branding/
 * (git-ignored — owner-supplied). A plain white card gives contrast and clear space.
 * style: "stacked" (default) | "horizontal"; text = optional caption under the card.
 */
function Logo({ variant, caption, u }: { variant: string; caption?: string; u: number }) {
  const horizontal = variant === "horizontal";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 * u }}>
      <div style={{ background: "#FFFFFF", borderRadius: 36 * u, padding: `${(horizontal ? 36 : 48) * u}px ${(horizontal ? 44 : 56) * u}px`, boxShadow: `0 ${10 * u}px ${40 * u}px rgba(14,26,51,0.35)` }}>
        <Img src={staticFile(`assets/branding/billionslight-logo-${horizontal ? "horizontal" : "stacked"}.png`)} style={{ width: (horizontal ? 760 : 520) * u, height: "auto", display: "block" }} />
      </div>
      {caption && <div style={{ fontFamily: THAI_FONT_STACK, fontWeight: 700, fontSize: 44 * u, color: "#FFFFFF", textAlign: "center", textShadow: `0 ${3 * u}px ${12 * u}px rgba(14,26,51,0.8)`, whiteSpace: "pre-line" }}>{caption}</div>}
    </div>
  );
}

/**
 * Large, phone-readable tag (style "tag-large"): bold Thai label on a navy panel, key numbers with
 * units (kW, kWh, %) highlighted in solar yellow; "\n" starts a new line. Reusable; the small "tag"
 * style is unchanged.
 */
function TagLarge({ text, u }: { text: string; u: number }) {
  const parts = text.split(/(\d+(?:[.,]\d+)?\s?(?:kWh|kW|%))/g);
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, fontWeight: 800, fontSize: 46 * u, lineHeight: 1.25, color: "#F8FAFC", background: "rgba(15,39,71,0.92)", padding: `${14 * u}px ${30 * u}px`, borderRadius: 18 * u, borderBottom: `${5 * u}px solid ${SCENE_COLORS.sunGold}`, textAlign: "center", whiteSpace: "pre-line", boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.3)` }}>
      {parts.map((p, i) => (i % 2 ? <span key={i} style={{ color: SCENE_COLORS.sunGold }}>{p}</span> : <span key={i}>{p}</span>))}
    </div>
  );
}

function Tag({ text, u }: { text: string; u: number }) {
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, fontWeight: 700, fontSize: 26 * u, letterSpacing: 2 * u, color: SCENE_COLORS.sunGold, background: "rgba(14,26,51,0.6)", padding: `${8 * u}px ${18 * u}px`, borderRadius: 10 * u, whiteSpace: "nowrap" }}>
      {text}
    </div>
  );
}

export function SceneOverlays({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame();
  const u = useUnit();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {scene.overlays
        .filter((o) => o.kind !== "world-tag" && frame >= o.from && frame <= o.from + o.durationInFrames)
        .map((o) => {
          const { opacity, rise } = fadeFor(frame, o);
          let el: React.ReactNode = null;
          if (o.kind === "title") el = <Title text={o.text ?? ""} u={u} compact={o.style === "compact"} />;
          else if (o.kind === "label" && o.style === "tag") el = <Tag text={o.text ?? ""} u={u} />;
          else if (o.kind === "label" && o.style === "tag-large") el = <TagLarge text={o.text ?? ""} u={u} />;
          else if (o.kind === "label") {
            el = <Label text={o.text ?? ""} u={u} color={ENERGY_FLOW_COLORS[energyKey(o.style ?? "solar") ?? "solarDC"]} />;
          } else if (o.kind === "legend") {
            const keys = (o.text ?? "solar,grid,battery,inverter,load").split(",").map((k) => energyKey(k.trim()));
            el = <Legend keys={keys.filter((k): k is EnergyFlowCategory => k !== undefined)} u={u} />;
          } else if (o.kind === "logo") el = <Logo variant={o.style ?? "stacked"} caption={o.text} u={u} />;
          else if (o.kind === "energy-balance") el = <EnergyBalance scene={scene} rows={o.rows} title={o.text} u={u} />;
          else if (o.kind === "battery-gauge") el = <BatteryGauge scene={scene} title={o.text} u={u} compact={o.style === "compact"} />;
          else if (o.kind === "clock-badge") el = <ClockBadge scene={scene} text={o.text} u={u} />;
          else if (o.kind === "summary-cards") el = <SummaryCards cards={o.cards ?? []} from={o.from} u={u} />;
          else if (o.kind === "grid-status") el = <GridStatus scene={scene} u={u} text={o.text} />;
          else if (o.kind === "backup-status") el = <BackupStatusBadge scene={scene} u={u} text={o.text} />;
          else if (o.kind === "backup-capacity") el = <BackupCapacity scene={scene} u={u} text={o.text} />;
          else if (o.kind === "power-cards") el = <PowerCards o={o} scene={scene} u={u} />;
          else if (o.kind === "load-groups") el = <LoadGroups o={o} scene={scene} u={u} />;
          else if (o.kind === "runtime-card") el = <RuntimeCard o={o} scene={scene} u={u} />;
          else if (o.kind === "battery-scenarios") el = <BatteryScenarios o={o} scene={scene} u={u} />;
          else if (o.kind === "energy-breakdown") el = <EnergyBreakdown o={o} scene={scene} u={u} />;
          else if (o.kind === "calc-steps") el = <CalcSteps o={o} u={u} />;
          else if (o.kind === "power-meter") el = <PowerMeter o={o} u={u} />;
          else if (o.kind === "energy-counter") el = <EnergyCounter o={o} u={u} />;
          else if (o.kind === "power-time-graph") el = <PowerTimeGraph o={o} u={u} />;
          else if (o.kind === "equal-energy") el = <EqualEnergy o={o} u={u} />;
          else if (o.kind === "bill-card") el = <BillCard o={o} u={u} />;
          else if (o.kind === "pv-capacity") el = <PvCapacity o={o} scene={scene} u={u} />;
          else if (o.kind === "grid-point") el = <GridPoint o={o} scene={scene} u={u} />;
          else if (o.kind === "priority-card") el = <PriorityCard o={o} scene={scene} u={u} />;
          else if (o.kind === "compare-cards") el = <CompareCards o={o} u={u} />;
          else if (o.kind === "module-grid") el = <ModuleGrid o={o} scene={scene} u={u} />;
          else if (o.kind === "monitor-card") el = <MonitorCard o={o} scene={scene} u={u} />;
          else if (o.kind === "day-profile") el = <DayProfile o={o} u={u} />;
          else if (o.kind === "sizing-compare") el = <SizingCompare o={o} u={u} />;
          else if (o.kind === "use-bar") el = <UseBar o={o} u={u} />;
          else if (o.kind === "savings-calc") el = <SavingsCalc o={o} u={u} />;
          else if (o.kind === "bill-compare") el = <BillCompare o={o} u={u} />;
          else if (o.kind === "payback-timeline") el = <PaybackTimeline o={o} u={u} />;
          else if (o.kind === "payback-compare") el = <PaybackCompare o={o} u={u} />;
          else el = <Tag text={o.text ?? ""} u={u} />;
          return (
            <div key={o.id} style={{ opacity, transform: `translateY(${rise * u}px)` }}>
              <Positioned o={o}>{el}</Positioned>
            </div>
          );
        })}
    </AbsoluteFill>
  );
}
