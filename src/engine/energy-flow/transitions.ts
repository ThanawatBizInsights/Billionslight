/**
 * Time-dependent electrical transitions resolved BEFORE rendering (generic, deterministic, pure):
 *
 *  - resolveGridReconnect(): a keyframe with gridStatus "restoring" and `reconnectDelayMinutes` in a clocked scene
 *    reconnects after that many STORY minutes: a "connected" keyframe is inserted at the frame where the clock
 *    reaches the delay. Until then the system stays isolated (behaves as in an outage). The delay is an
 *    illustrative example; real values depend on the equipment and utility requirements.
 *  - resolveOverloadRecovery(): with backup.overloadRecoveryFrames > 0, an overload (demand above the backup
 *    output limit) latches the trip: later keyframes keep the backup output off (`tripped`) and, once demand is
 *    back within the limit, a keyframe that clears the trip is inserted after the recovery delay.
 *
 * Scenes without these fields are returned unchanged (earlier episodes are unaffected).
 */
import type { Scene } from "../../schemas/episode";
import { clockHoursAt } from "./soc";
import { backupParams, deriveEnergyState } from "./scenario";

type Key = Scene["electrical"][number];

export function resolveGridReconnect(scene: Scene): Scene {
  const keys = [...scene.electrical].sort((a, b) => a.frame - b.frame);
  if (!keys.some((k) => k.scenario.gridStatus === "restoring" && k.scenario.reconnectDelayMinutes !== undefined) || scene.clock.length < 2) return scene;
  const out: Key[] = [];
  let reconnectAt: number | null = null;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    const next = keys[i + 1];
    if (k.scenario.gridStatus === "restoring" && reconnectAt !== null && k.frame >= reconnectAt) {
      // the chain already reconnected: later "restoring" keys of the same outage are connected
      out.push({ ...k, scenario: { ...k.scenario, gridStatus: "connected" } });
      continue;
    }
    out.push(k);
    if (k.scenario.gridStatus !== "restoring" || k.scenario.reconnectDelayMinutes === undefined) {
      if (k.scenario.gridStatus !== "restoring") reconnectAt = null;
      continue;
    }
    if (reconnectAt === null) {
      const start = clockHoursAt(scene.clock, k.frame)!;
      const target = start + k.scenario.reconnectDelayMinutes / 60 - 1e-9;
      for (let f = k.frame + 1; f <= scene.durationInFrames; f++) {
        if (clockHoursAt(scene.clock, f)! >= target) {
          reconnectAt = f;
          break;
        }
      }
    }
    if (reconnectAt !== null && (!next || next.frame > reconnectAt) && reconnectAt > k.frame) {
      out.push({ ...k, frame: reconnectAt, transitionFrames: 15, scenario: { ...k.scenario, gridStatus: "connected" } });
    }
  }
  return { ...scene, electrical: out };
}

/** Story minutes left before reconnection at a frame (null when no reconnection countdown is running). */
export function reconnectRemainingMinutes(scene: Pick<Scene, "electrical" | "clock">, frame: number): number | null {
  const keys = [...scene.electrical].sort((a, b) => a.frame - b.frame);
  let active: Key | undefined;
  let chainStart: Key | undefined;
  for (const k of keys) {
    if (k.frame > frame) break;
    active = k;
    if (k.scenario.gridStatus !== "restoring") chainStart = undefined;
    else if (!chainStart && k.scenario.reconnectDelayMinutes !== undefined) chainStart = k;
  }
  if (!active || active.scenario.gridStatus !== "restoring" || !chainStart) return null;
  const start = clockHoursAt(scene.clock, chainStart.frame);
  const now = clockHoursAt(scene.clock, frame);
  if (start === null || now === null) return null;
  return Math.max(0, chainStart.scenario.reconnectDelayMinutes! - (now - start) * 60);
}

export function resolveOverloadRecovery(scene: Scene): Scene {
  const keys = [...scene.electrical].sort((a, b) => a.frame - b.frame);
  if (!keys.some((k) => (k.scenario.backup?.overloadRecoveryFrames ?? 0) > 0)) return scene;
  const out: Key[] = [];
  let tripped = false;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    const delay = k.scenario.backup?.overloadRecoveryFrames ?? 0;
    const st = deriveEnergyState({ ...k.scenario, backup: { ...k.scenario.backup, tripped: false } });
    const overloaded = st.backupStatus === "overload";
    if (overloaded) {
      tripped = delay > 0;
      out.push(k);
      continue;
    }
    if (!tripped || delay <= 0 || k.scenario.gridStatus === "connected") {
      tripped = false;
      out.push(k);
      continue;
    }
    // demand is back within the limit: stay off for the recovery delay, then restore
    const recoverAt = k.frame + delay;
    const next = keys[i + 1];
    out.push({ ...k, scenario: { ...k.scenario, backup: { ...k.scenario.backup, tripped: true } } });
    if (!next || next.frame > recoverAt) {
      out.push({ ...k, frame: recoverAt, transitionFrames: 12, scenario: { ...k.scenario, backup: { ...k.scenario.backup, tripped: false } } });
      tripped = false;
    }
  }
  return { ...scene, electrical: out };
}

/** Effective backup limit (kW) of a scenario (for gauges). */
export const backupLimitKw = (s: Key["scenario"]) => backupParams(s).maxOutputKw;
