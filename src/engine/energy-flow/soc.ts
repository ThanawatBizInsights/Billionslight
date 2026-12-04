/**
 * Battery state of charge over STORY time (generic; any scene with a `clock` and a battery).
 *
 * Scenes compress hours into seconds. The scene's `clock` maps frames to simulated time
 * ("HH:MM", linear between keys). SOC changes by power × elapsed story hours × efficiency:
 *   charging:     ΔE_stored = P_charge × Δt × chargeEfficiency
 *   discharging:  ΔE_stored = −P_discharge × Δt ÷ dischargeEfficiency
 * kW figures stay AC-equivalent; losses only affect the stored energy (kWh). The simulation runs the
 * rules engine every frame with the current SOC, so the battery stops exactly at minSoc / maxSoc
 * (it never charges when full or discharges below the reserve). Pure and deterministic.
 *
 * resolveBatterySoc() writes the result back into the scene before rendering:
 *  - every electrical keyframe gets the simulated SOC at its frame;
 *  - where the battery reaches its reserve or becomes full mid-keyframe, a keyframe is inserted, so
 *    flows, labels and the balance panel switch at that moment (grid import starts, charging stops);
 *  - `socTrack` holds SOC per frame for the battery gauge.
 * Scenes without a clock are returned unchanged (earlier episodes are unaffected).
 */
import type { Scene } from "../../schemas/episode";
import { batteryParams, deriveEnergyState } from "./scenario";

type Clock = Scene["clock"];

export const parseClock = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h! + m! / 60;
};

export const formatClock = (hours: number): string => {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/** Story time in hours at a frame (null without a clock). Keys must already have resolved frames. */
export function clockHoursAt(clock: Clock, frame: number): number | null {
  if (!clock.length) return null;
  const keys = [...clock].sort((a, b) => a.frame - b.frame).map((k) => ({ f: k.frame, h: parseClock(k.time) }));
  // times may run past midnight (e.g. 23:00 → 01:00): unwrap so story time never goes backwards
  for (let i = 1; i < keys.length; i++) while (keys[i]!.h < keys[i - 1]!.h) keys[i]!.h += 24;
  if (frame <= keys[0]!.f) return keys[0]!.h;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (frame <= b.f) return b.f === a.f ? b.h : a.h + ((b.h - a.h) * (frame - a.f)) / (b.f - a.f);
  }
  return keys[keys.length - 1]!.h;
}

export interface BatteryStep {
  soc: number;
  chargeKw: number;
  dischargeKw: number;
}

/** SOC per frame (length = durationInFrames + 1) for a clocked scene with a battery; null otherwise. */
export function simulateBattery(scene: Pick<Scene, "electrical" | "clock" | "durationInFrames">): BatteryStep[] | null {
  const keys = [...scene.electrical].sort((a, b) => a.frame - b.frame);
  if (scene.clock.length < 2 || !keys.some((k) => k.scenario.inverterType === "hybrid" && k.scenario.battery.present)) return null;
  const first = batteryParams(keys[0]!.scenario.battery);
  let soc = first.stateOfCharge;
  const out: BatteryStep[] = [];
  for (let f = 0; f <= scene.durationInFrames; f++) {
    let k = keys[0]!;
    for (const key of keys) if (key.frame <= f) k = key;
    const bp = batteryParams(k.scenario.battery);
    const st = deriveEnergyState({ ...k.scenario, battery: { ...k.scenario.battery, stateOfCharge: soc } });
    const chargeKw = st.flows["inverter-to-battery"].kw;
    const dischargeKw = st.flows["battery-to-inverter"].kw;
    out.push({ soc, chargeKw, dischargeKw });
    const dt = Math.max(0, (clockHoursAt(scene.clock, f + 1) ?? 0) - (clockHoursAt(scene.clock, f) ?? 0));
    const cap = bp.capacityKwh > 0 ? bp.capacityKwh : 1;
    const next = soc + ((chargeKw * bp.chargeEfficiency - dischargeKw / bp.dischargeEfficiency) * dt) / cap;
    // stop exactly at the configured limits (the engine then stops charging / discharging)
    // in backup (grid not connected) the configured backup reserve is the floor; legacy scenes keep minSoc
    const floor = k.scenario.gridStatus !== "connected" && k.scenario.backup?.reserveSoc !== undefined ? k.scenario.backup.reserveSoc : bp.minSoc;
    soc = chargeKw > 0 ? Math.min(next, bp.maxSoc) : dischargeKw > 0 ? Math.max(next, floor) : next;
    soc = Math.min(1, Math.max(0, soc));
  }
  return out;
}

const mode = (s: BatteryStep) => (s.chargeKw > 0.005 ? 1 : s.dischargeKw > 0.005 ? -1 : 0);

/** Writes simulated SOC into the scene's electrical keyframes (see file header). */
export function resolveBatterySoc(scene: Scene): Scene {
  const sim = simulateBattery(scene);
  if (!sim) return scene;
  const keys = [...scene.electrical].sort((a, b) => a.frame - b.frame);
  const withSoc = (k: (typeof keys)[number], frame: number, transitionFrames = k.transitionFrames) => ({
    ...k,
    frame,
    transitionFrames,
    scenario: { ...k.scenario, battery: { ...k.scenario.battery, stateOfCharge: sim[Math.min(frame, sim.length - 1)]!.soc } },
  });
  const resolved = keys.map((k) => withSoc(k, k.frame));
  // battery reached a limit between keyframes → insert a keyframe where the charge/discharge mode changes
  for (let f = 1; f < sim.length - 1; f++) {
    if (mode(sim[f]!) === mode(sim[f - 1]!)) continue;
    if (keys.some((k) => k.frame === f)) continue;
    let active = keys[0]!;
    for (const k of keys) if (k.frame <= f) active = k;
    resolved.push(withSoc(active, f, 15));
  }
  resolved.sort((a, b) => a.frame - b.frame);
  return { ...scene, electrical: resolved, socTrack: sim.map((s) => Math.round(s.soc * 1e5) / 1e5) };
}

/** SOC (0–1) at a frame of a resolved scene, or null when the scene has no simulated battery. */
export function socAt(scene: Pick<Scene, "socTrack">, frame: number): number | null {
  const t = scene.socTrack;
  if (!t || !t.length) return null;
  return t[Math.max(0, Math.min(t.length - 1, Math.round(frame)))]!;
}
