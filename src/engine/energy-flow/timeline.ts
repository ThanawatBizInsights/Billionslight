/**
 * Electrical state over time. Each keyframe holds a full scenario; the state
 * is derived (deriveEnergyState) and visual intensities cross-fade between
 * consecutive states. The DISCRETE state switches at the keyframe frame so
 * equipment logic (e.g. anti-islanding shutdown) is never "half applied".
 */
import type { ElectricalScenario } from "../../schemas/episode";
import { lerp, progress } from "../animation/core";
import { deriveEnergyState, type EnergyState, type FlowId } from "./scenario";

export interface ElectricalKey {
  frame: number;
  scenario: ElectricalScenario;
  transitionFrames: number;
  transferFrames?: number;
  /** Named sub-systems (scenario patches), e.g. the two houses of a side-by-side comparison. */
  systems?: Record<string, Partial<ElectricalScenario>>;
}

/** Names of the sub-systems used by any keyframe (sorted, stable). */
export function systemIdsOf(keys: ElectricalKey[]): string[] {
  return [...new Set(keys.flatMap((k) => Object.keys(k.systems ?? {})))].sort();
}

/** The keyframes of one sub-system: each scenario with that system's patch applied (nested objects replaced). */
export function systemKeys(keys: ElectricalKey[], id: string): ElectricalKey[] {
  return keys.map((k) => {
    const patch = k.systems?.[id];
    const scenario = patch ? ({ ...k.scenario, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as ElectricalScenario) : k.scenario;
    return { frame: k.frame, scenario, transitionFrames: k.transitionFrames, transferFrames: k.transferFrames };
  });
}

/**
 * Transfer gap (grid → backup): 0–1 multiplier on the backup supply during `transferFrames` after a keyframe that
 * isolates the system from the grid. The grid connection has already opened (the key's state is isolated), the
 * backup output energises only after the gap: dark, one brief flicker, then up. Deterministic; 1 = no gap.
 */
export function transferGain(keys: ElectricalKey[], frame: number): number {
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  let idx = -1;
  for (let i = 0; i < sorted.length; i++) if (sorted[i]!.frame <= frame) idx = i;
  if (idx <= 0) return 1;
  const cur = sorted[idx]!;
  const n = cur.transferFrames ?? 0;
  if (n <= 0 || frame >= cur.frame + n) return 1;
  const prev = deriveEnergyState(sorted[idx - 1]!.scenario);
  const now = deriveEnergyState(cur.scenario);
  if (!prev.gridConnected || now.gridConnected || !now.backupLoadsPowered) return 1;
  const t = (frame - cur.frame) / n;
  if (t < 0.45) return 0;
  if (t < 0.55) return 0.7; // brief flicker
  if (t < 0.7) return 0.05;
  return Math.min(1, (t - 0.7) / 0.3);
}

export interface EnergyVisual {
  state: EnergyState;
  /** 0–1 visual intensity per flow. */
  intensity: Record<FlowId, number>;
  /** 0–1: house circuits powered (drives interior lights, appliance LEDs). */
  housePower: number;
  backupPower: number;
  /** 0–1 PV generation relative to rating (panel sheen, sun glints). */
  pvGeneration: number;
}

const REFERENCE_KW = 5;

function visualOf(state: EnergyState, s: ElectricalScenario): Omit<EnergyVisual, "state"> {
  const intensity = {} as Record<FlowId, number>;
  for (const f of Object.values(state.flows)) {
    intensity[f.id] = f.active ? 0.35 + 0.65 * Math.min(1, f.kw / REFERENCE_KW) : 0;
  }
  return {
    intensity,
    housePower: state.houseLoadsPowered ? 1 : 0,
    backupPower: state.backupLoadsPowered ? 1 : 0,
    pvGeneration: s.pvRatedKw > 0 ? state.pvUsedKw / s.pvRatedKw : 0,
  };
}

export function sampleElectrical(keys: ElectricalKey[], frame: number): EnergyVisual | null {
  const v = sampleElectricalRaw(keys, frame);
  if (!v) return v;
  const g = transferGain(keys, frame);
  if (g >= 1) return v;
  const intensity = { ...v.intensity, "inverter-to-backup": v.intensity["inverter-to-backup"] * g, "inverter-to-house": v.intensity["inverter-to-house"] * g };
  return { ...v, intensity, backupPower: v.backupPower * g, housePower: v.state.houseLoadsPowered ? v.housePower * g : 0 };
}

function sampleElectricalRaw(keys: ElectricalKey[], frame: number): EnergyVisual | null {
  if (keys.length === 0) return null;
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  let idx = 0;
  for (let i = 0; i < sorted.length; i++) if (sorted[i]!.frame <= frame) idx = i;
  const cur = sorted[idx]!;
  const curState = deriveEnergyState(cur.scenario);
  const curVis = visualOf(curState, cur.scenario);
  if (idx === 0 || cur.transitionFrames === 0) return { state: curState, ...curVis };
  const prev = sorted[idx - 1]!;
  const prevVis = visualOf(deriveEnergyState(prev.scenario), prev.scenario);
  const t = progress(frame, cur.frame, cur.frame + cur.transitionFrames, "easeInOut");
  const intensity = {} as Record<FlowId, number>;
  for (const id of Object.keys(curVis.intensity) as FlowId[]) intensity[id] = lerp(prevVis.intensity[id], curVis.intensity[id], t);
  return {
    state: curState,
    intensity,
    housePower: lerp(prevVis.housePower, curVis.housePower, t),
    backupPower: lerp(prevVis.backupPower, curVis.backupPower, t),
    pvGeneration: lerp(prevVis.pvGeneration, curVis.pvGeneration, t),
  };
}

// ------------------------------------------------------- standard (links)
import { deriveFlowLinks, householdSupply, type FlowLink, type LinkId } from "./links";

export interface FlowLinkSample {
  links: Record<LinkId, FlowLink>;
  household: { kw: number; circuit: "house" | "backup" | "none" };
  /** PV available (sunlight × rating, inverter-capped by the rules engine) and available-but-unused, kW — cross-faded. */
  pv: { availableKw: number; curtailedKw: number };
  state: EnergyState;
  scenario: ElectricalScenario;
}

/**
 * Links at a frame. kW cross-fades over the keyframe's transition; if a link
 * reverses direction (import ↔ export, charge ↔ discharge) the old flow fades
 * out before the new one fades in, so particles never slide "through zero".
 */
export function sampleFlowLinks(keys: ElectricalKey[], frame: number): FlowLinkSample | null {
  const v = sampleFlowLinksRaw(keys, frame);
  if (!v) return v;
  const g = transferGain(keys, frame);
  if (g >= 1) return v;
  // during the transfer gap the backup output carries nothing yet (the grid link is already isolated)
  const scale = (l: FlowLink): FlowLink => (g < 0.5 ? { ...l, kw: 0, active: false, category: "inactive" } : l);
  return { ...v, links: { ...v.links, "inverter-backup": scale(v.links["inverter-backup"]), "inverter-house": v.state.houseLoadsPowered ? scale(v.links["inverter-house"]) : v.links["inverter-house"] }, household: g < 0.5 ? { ...v.household, kw: 0 } : v.household };
}

function sampleFlowLinksRaw(keys: ElectricalKey[], frame: number): FlowLinkSample | null {
  if (keys.length === 0) return null;
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  let idx = 0;
  for (let i = 0; i < sorted.length; i++) if (sorted[i]!.frame <= frame) idx = i;
  const cur = sorted[idx]!;
  const curState = deriveEnergyState(cur.scenario);
  const curLinks = deriveFlowLinks(curState, cur.scenario);
  const curHouse = householdSupply(curState, cur.scenario);
  const out: FlowLinkSample = { links: curLinks, household: curHouse, pv: { availableKw: curState.pvAvailableKw, curtailedKw: curState.pvCurtailedKw }, state: curState, scenario: cur.scenario };
  if (idx === 0 || cur.transitionFrames === 0) return out;
  const t = progress(frame, cur.frame, cur.frame + cur.transitionFrames, "easeInOut");
  if (t >= 1) return out;
  const prev = sorted[idx - 1]!;
  const prevState = deriveEnergyState(prev.scenario);
  const prevLinks = deriveFlowLinks(prevState, prev.scenario);
  const links = {} as Record<LinkId, FlowLink>;
  for (const id of Object.keys(curLinks) as LinkId[]) {
    const a = prevLinks[id];
    const b = curLinks[id];
    if (a.active && b.active && a.direction !== b.direction) {
      links[id] = t < 0.5 ? { ...a, kw: a.kw * (1 - 2 * t) } : { ...b, kw: b.kw * (2 * t - 1) };
    } else if (!b.active && a.active) {
      links[id] = { ...a, kw: a.kw * (1 - t), warning: b.warning, label: b.label };
    } else {
      links[id] = { ...b, kw: lerp(a.active ? a.kw : 0, b.kw, t) };
    }
  }
  const prevHouse = householdSupply(prevState, prev.scenario);
  const household = curHouse.circuit === prevHouse.circuit ? { ...curHouse, kw: lerp(prevHouse.kw, curHouse.kw, t) } : t < 0.5 ? { ...prevHouse, kw: prevHouse.kw * (1 - 2 * t) } : { ...curHouse, kw: curHouse.kw * (2 * t - 1) };
  const pv = { availableKw: lerp(prevState.pvAvailableKw, curState.pvAvailableKw, t), curtailedKw: lerp(prevState.pvCurtailedKw, curState.pvCurtailedKw, t) };
  return { ...out, links, household, pv };
}
