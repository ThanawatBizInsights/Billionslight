/**
 * World tags (house-first storytelling, 2026-12-08): short Thai labels pinned to a 3D point of the scene —
 * the rooftop array, the inverter, the battery, the meter, an appliance — and projected with the scene camera
 * every frame, so the information lives IN the environment instead of in a text panel.
 *
 * Values are never typed in: `value` reads the electrical simulation of the scene at that frame
 * (PV output, rated PV, household demand, inverter output, grid, battery power, battery SOC).
 * Progressive disclosure comes from the overlay timing (from / onLine / untilLine).
 */
import { interpolate, useVideoConfig } from "remotion";
import { ENERGY_FLOW_COLORS, type EnergyFlowCategory } from "../../config/energy-flow";
import { SAFE_AREA_9_16, layoutUnit } from "../../config/formats";
import { THAI_FONT_STACK } from "../subtitles/fonts";
import type { CameraShot } from "../cameras/CameraRig";
import type { Scene, Vec3 } from "../../schemas/episode";
import { projectToScreen } from "./FlowLabels";
import type { FlowLinkSample } from "./timeline";

type Overlay = Scene["overlays"][number];
export type WorldValue = NonNullable<Overlay["value"]>;

export interface WorldValueInputs {
  /** Interpolated PV generation 0–1 of the rating (smooth across electrical transitions). */
  pvGeneration?: number;
  pvRatedKw?: number;
  links?: FlowLinkSample | null;
  batterySoc?: number;
}

const VALUE_COLOR: Record<WorldValue, EnergyFlowCategory> = {
  pvKw: "solarDC",
  pvRatedKw: "solarDC",
  pvAvailableKw: "solarDC",
  pvActualKw: "solarDC",
  pvCurtailedKw: "inactive",
  houseKw: "householdLoad",
  inverterKw: "inverterAC",
  gridKw: "utilityGridAC",
  gridPointKw: "utilityGridAC",
  batteryKw: "batteryDC",
  batterySoc: "batteryDC",
};

/** The simulated number for a tag (null when the scene has no electrical data for it). */
export function worldValue(v: WorldValue, i: WorldValueInputs): number | null {
  const l = i.links?.links;
  switch (v) {
    case "pvKw":
      return i.pvGeneration !== undefined && i.pvRatedKw !== undefined ? i.pvGeneration * i.pvRatedKw : null;
    case "pvActualKw":
      return i.pvGeneration !== undefined && i.pvRatedKw !== undefined ? i.pvGeneration * i.pvRatedKw : null;
    case "pvRatedKw":
      return i.pvRatedKw ?? null;
    case "pvAvailableKw":
      return i.links ? i.links.pv.availableKw : null;
    case "pvCurtailedKw":
      return i.links ? i.links.pv.curtailedKw : null;
    case "gridPointKw":
      return l ? (l.grid.active ? l.grid.kw * l.grid.direction : 0) : null;
    case "houseKw":
      return i.links ? i.links.household.kw : null;
    case "inverterKw":
      return l ? l["inverter-house"].kw + l["inverter-backup"].kw : null;
    case "gridKw":
      return l ? l.grid.kw : null;
    case "batteryKw":
      return l ? l.battery.kw : null;
    case "batterySoc":
      return i.batterySoc ?? null;
  }
}

export function formatWorldValue(v: WorldValue, n: number): string {
  if (v === "batterySoc") return `${Math.round(n * 100)}%`;
  if (v === "pvRatedKw") return `${Number.isInteger(n) ? n : n.toFixed(1)} kWp`;
  if (v === "gridPointKw") {
    // + import / − export / 0 balanced (the CT reading at the grid connection point); never "-0.0"
    const r = Math.round(n * 10) / 10;
    return r === 0 ? "0.0 kW" : `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(1)} kW`;
  }
  return `${n.toFixed(1)} kW`;
}

/** Text of a tag: "{v}" in `text` is replaced by the value; otherwise the value follows the text. */
export function worldTagText(o: Pick<Overlay, "text" | "value">, inputs: WorldValueInputs): string {
  const base = o.text ?? "";
  if (!o.value) return base;
  const n = worldValue(o.value, inputs);
  if (n === null) return base;
  const v = formatWorldValue(o.value, n);
  return base.includes("{v}") ? base.replace("{v}", v) : base ? `${base} ${v}` : v;
}

export function WorldTags({ tags, frame, shot, resolve, inputs }: { tags: Overlay[]; frame: number; shot: CameraShot; resolve: (p: Vec3 | string) => Vec3 | null; inputs: WorldValueInputs | ((system?: string) => WorldValueInputs) }) {
  const { width, height } = useVideoConfig();
  const u = layoutUnit(width, height);
  const vertical = height > width * 1.2;
  const sa = vertical ? SAFE_AREA_9_16 : { top: 0.06, bottom: 0.06, left: 0.04, right: 0.04 };
  const items = tags
    .filter((o) => o.world !== undefined && frame >= o.from && frame <= o.from + o.durationInFrames)
    .map((o) => {
      const p = resolve(o.world!);
      if (!p) return null;
      const s = projectToScreen(shot, width / height, p);
      if (!s.visible || s.x < -0.02 || s.x > 1.02 || s.y < -0.02 || s.y > 1.02) return null;
      const local = frame - o.from;
      const opacity = Math.min(
        interpolate(local, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        interpolate(local, [o.durationInFrames - 10, o.durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
      );
      const color = ENERGY_FLOW_COLORS[o.value ? VALUE_COLOR[o.value] : ((o.color as EnergyFlowCategory | undefined) ?? "solarDC")];
      const lift = (o.lift ?? 70) * u;
      const px = s.x * width;
      const py = s.y * height;
      const lx = Math.min(Math.max(px, (sa.left + 0.14) * width), (1 - sa.right - 0.14) * width);
      const ly = Math.min(Math.max(py - lift, (sa.top + 0.03) * height), (1 - sa.bottom - 0.05) * height);
      return { o, opacity, color, px, py, lx, ly, text: worldTagText(o, typeof inputs === "function" ? inputs(o.system) : inputs) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  if (items.length === 0) return null;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        {items.map((it) => (
          <g key={it.o.id} opacity={it.opacity}>
            <line x1={it.lx} y1={it.ly} x2={it.px} y2={it.py} stroke="rgba(15,23,42,0.85)" strokeWidth={5 * u} />
            <line x1={it.lx} y1={it.ly} x2={it.px} y2={it.py} stroke={it.color} strokeWidth={2.4 * u} />
            <circle cx={it.px} cy={it.py} r={7 * u} fill={it.color} stroke="rgba(15,23,42,0.9)" strokeWidth={2.4 * u} />
          </g>
        ))}
      </svg>
      {items.map((it) => (
        <div
          key={it.o.id}
          style={{
            position: "absolute",
            left: it.lx,
            top: it.ly,
            transform: "translate(-50%, -100%)",
            opacity: it.opacity,
            fontFamily: THAI_FONT_STACK,
            background: "rgba(15,39,71,0.92)",
            border: `${3 * u}px solid ${it.color}`,
            borderRadius: 18 * u,
            padding: `${8 * u}px ${18 * u}px`,
            color: "#F8FAFC",
            fontSize: (it.o.style === "large" ? 40 : 32) * u,
            fontWeight: 800,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            boxShadow: `0 ${4 * u}px ${14 * u}px rgba(0,0,0,0.35)`,
          }}
        >
          {it.text}
        </div>
      ))}
    </div>
  );
}
