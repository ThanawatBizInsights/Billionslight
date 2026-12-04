/**
 * Energy-balance panel (reusable overlay kind "energy-balance"). Every value is
 * derived from the scene's electrical scenario by the rules engine
 * (deriveEnergyState) at the current frame — nothing is typed by hand. Between
 * electrical keyframes the numbers blend over the keyframe's transitionFrames.
 * Instantaneous power in kW (simplified, lossless illustration).
 */
import { useCurrentFrame } from "remotion";
import { ENERGY_BALANCE_LABELS_TH, ENERGY_FLOW_COLORS, ENERGY_FLOW_OUTLINE } from "../config/energy-flow";
import { deriveEnergyState } from "../engine/energy-flow/scenario";
import { THAI_FONT_STACK } from "../engine/subtitles/fonts";
import type { Scene } from "../schemas/episode";

export type BalanceRow = "solar" | "solarAvailable" | "solarActual" | "house" | "grid" | "gridImport" | "gridExport" | "curtailed" | "battery" | "batteryCharge" | "batteryDischarge" | "requested" | "served" | "unserved";

export interface BalanceValues {
  solarAvailable: number;
  solarActual: number;
  house: number;
  gridImport: number;
  gridExport: number;
  curtailed: number;
  batteryCharge: number;
  batteryDischarge: number;
  requested: number;
  served: number;
  unserved: number;
}

function valuesOf(k: Scene["electrical"][number]): BalanceValues {
  const st = deriveEnergyState(k.scenario);
  const imp = st.flows["grid-to-house"].kw;
  const exp = st.flows["inverter-to-grid"].kw;
  const served = st.houseLoadsPowered ? k.scenario.householdLoadKw : 0;
  return {
    solarAvailable: st.pvAvailableKw,
    solarActual: st.pvUsedKw,
    house: served,
    gridImport: imp,
    gridExport: exp,
    curtailed: Math.max(0, Math.round((st.pvAvailableKw - st.pvUsedKw) * 100) / 100),
    batteryCharge: st.flows["inverter-to-battery"].kw,
    batteryDischarge: st.flows["battery-to-inverter"].kw,
    requested: st.requestedDemandKw,
    served: st.servedDemandKw,
    unserved: Math.round((st.unservedEssentialKw + st.unservedNonEssentialKw) * 100) / 100,
  };
}

/** Balance at a frame (pure; used by the panel and by tests). */
export function energyBalanceAt(scene: Pick<Scene, "electrical">, frame: number): BalanceValues | null {
  const keys = scene.electrical;
  if (!keys.length) return null;
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]!.frame <= frame) i++;
  const cur = valuesOf(keys[i]!);
  const prev = i > 0 ? valuesOf(keys[i - 1]!) : null;
  const tf = keys[i]!.transitionFrames;
  if (!prev || tf <= 0 || frame >= keys[i]!.frame + tf) return cur;
  const t = Math.min(1, Math.max(0, (frame - keys[i]!.frame) / tf));
  const e = t * t * (3 - 2 * t);
  const mix = (a: number, b: number) => a + (b - a) * e;
  return {
    solarAvailable: mix(prev.solarAvailable, cur.solarAvailable),
    solarActual: mix(prev.solarActual, cur.solarActual),
    house: mix(prev.house, cur.house),
    gridImport: mix(prev.gridImport, cur.gridImport),
    gridExport: mix(prev.gridExport, cur.gridExport),
    curtailed: mix(prev.curtailed, cur.curtailed),
    batteryCharge: mix(prev.batteryCharge, cur.batteryCharge),
    batteryDischarge: mix(prev.batteryDischarge, cur.batteryDischarge),
    requested: mix(prev.requested, cur.requested),
    served: mix(prev.served, cur.served),
    unserved: mix(prev.unserved, cur.unserved),
  };
}

const kw = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} kW`;

export function EnergyBalance({ scene, rows, title, u }: { scene: Scene; rows?: BalanceRow[]; title?: string; u: number }) {
  const frame = useCurrentFrame();
  const b = energyBalanceAt(scene, frame);
  if (!b) return null;
  const L = ENERGY_BALANCE_LABELS_TH;
  const C = ENERGY_FLOW_COLORS;
  const items = (rows ?? ["solar", "house", "grid"]).map((r) => {
    switch (r) {
      case "solar":
      case "solarActual":
        return { key: r, label: r === "solar" ? L.solar : L.solarActual, value: b.solarActual, color: C.solarDC, dim: false };
      case "solarAvailable":
        return { key: r, label: L.solarAvailable, value: b.solarAvailable, color: C.solarDC, dim: true };
      case "house":
        return { key: r, label: L.house, value: b.house, color: C.householdLoad, dim: false };
      case "gridImport":
        return { key: r, label: L.gridImport, value: b.gridImport, color: b.gridImport > 0.05 ? C.utilityGridAC : C.inactive, dim: false };
      case "gridExport":
        return { key: r, label: L.gridExport, value: b.gridExport, color: b.gridExport > 0.05 ? C.utilityGridAC : C.inactive, dim: false };
      case "curtailed":
        return { key: r, label: L.curtailed, value: b.curtailed, color: C.inactive, dim: false };
      case "batteryCharge":
        return { key: r, label: L.batteryCharge, value: b.batteryCharge, color: b.batteryCharge > 0.05 ? C.batteryDC : C.inactive, dim: false };
      case "batteryDischarge":
        return { key: r, label: L.batteryDischarge, value: b.batteryDischarge, color: b.batteryDischarge > 0.05 ? C.batteryDC : C.inactive, dim: false };
      case "requested":
        return { key: r, label: L.requested, value: b.requested, color: C.householdLoad, dim: false };
      case "served":
        return { key: r, label: L.served, value: b.served, color: b.served > 0.05 ? C.householdLoad : C.inactive, dim: false };
      case "unserved":
        return { key: r, label: L.unserved, value: b.unserved, color: C.inactive, dim: false };
      case "battery": {
        const dis = b.batteryDischarge > 0.05;
        const v = dis ? b.batteryDischarge : b.batteryCharge;
        return { key: r, label: dis ? L.batteryDischarge : v > 0.05 ? L.batteryCharge : L.batteryIdle, value: v, color: v > 0.05 ? C.batteryDC : C.inactive, dim: false };
      }
      case "grid":
      default: {
        const exporting = b.gridExport > 0.05;
        const v = exporting ? b.gridExport : b.gridImport;
        return { key: r, label: exporting ? L.gridExport : v > 0.05 ? L.gridImport : L.gridIdle, value: v, color: v > 0.05 ? C.utilityGridAC : C.inactive, dim: false };
      }
    }
  });
  return (
    <div style={{ fontFamily: THAI_FONT_STACK, background: "rgba(14,26,51,0.86)", borderRadius: 22 * u, padding: `${18 * u}px ${26 * u}px`, minWidth: 560 * u, boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.25)` }}>
      {title ? <div style={{ color: "#CBD5E1", fontSize: 24 * u, fontWeight: 600, marginBottom: 10 * u }}>{title}</div> : null}
      {items.map((it) => (
        <div key={it.key} style={{ display: "flex", alignItems: "center", gap: 16 * u, padding: `${7 * u}px 0`, opacity: it.dim ? 0.82 : 1 }}>
          <span style={{ width: 22 * u, height: 22 * u, borderRadius: 11 * u, background: it.color, border: `${2 * u}px solid ${ENERGY_FLOW_OUTLINE}`, flex: "none" }} />
          <span style={{ color: "#F1F5F9", fontSize: 34 * u, fontWeight: 600, flex: 1 }}>{it.label}</span>
          <span style={{ color: it.color === C.inactive ? "#94A3B8" : it.color, fontSize: 40 * u, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{kw(it.value)}</span>
        </div>
      ))}
    </div>
  );
}
