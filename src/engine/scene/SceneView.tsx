/**
 * Generic 3D scene renderer. Reads one validated Scene + cast and renders
 * environment, lighting, camera, characters (pose, expression, props,
 * look-at) and energy flows for the current frame. No episode-specific logic.
 */
import { ThreeCanvas } from "@remotion/three";
import type { ReactNode } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { Episode, Scene, Vec3 } from "../../schemas/episode";
import { blinkAmount, clamp, lerp, lerpAngle, lerpVec3, progress, sampleTrack, type Keyframe } from "../animation/core";
import { evaluatePose, type ClipBody, type Motion } from "../animation/clips";
import { getCharacter } from "../characters/library";
import { CharacterModel, eyeHeightWorld, modelScale } from "../characters/CharacterModel";
import { getExpression } from "../characters/expressions";
import { blendFaces, type FaceState } from "../characters/rig";
import type { Attachments } from "../characters/parts";
import type { CharacterDefinition } from "../characters/types";
import { CameraRig, sampleCamera, type CameraShot } from "../cameras/CameraRig";
import { getCameraPreset } from "../cameras/presets";
import { getShot, SHOTS } from "../cameras/shots";
import { environmentCables, getEnvironment, type EnvironmentDefinition } from "../environments/registry";
import { LightingRig } from "../lighting/LightingRig";
import { blendPresets, getLightingPreset, type LightingPreset } from "../lighting/presets";
import { sampleElectrical, sampleFlowLinks, systemIdsOf, systemKeys } from "../energy-flow/timeline";
import { socAt } from "../energy-flow/soc";
import { lineAnchorFrame } from "./anchors";
import { mouthForCast } from "../audio/lipsync";
import { EnergyFlowPath } from "../energy-flow/EnergyFlowPath";
import { FlowLabels, FlowLegend, type FlowLabelItem } from "../energy-flow/FlowLabels";
import { WorldTags } from "../energy-flow/WorldTags";
import { ROUTE_TO_LINK, loadRouteKw, type LinkId } from "../energy-flow/links";
import type { EnergyFlowCategory } from "../../config/energy-flow";
import { Atmosphere } from "../core/Atmosphere";
import type { QualityPreset } from "../../config/formats";
import { PROPS, PROP_GRIPS } from "../props/Props";

type Track = Scene["characters"][number];

interface CharState {
  castId: string;
  def: CharacterDefinition;
  variant?: string;
  position: Vec3;
  rotationY: number;
}

export function cameraKeysForScene(scene: Scene, focus: Vec3): Keyframe<CameraShot>[] {
  if (scene.camera.keyframes.length > 0) {
    return scene.camera.keyframes.map((k) => ({ frame: k.frame, value: { position: k.position, target: k.target, fov: k.fov ?? 40 }, easing: k.easing }));
  }
  return getCameraPreset(scene.camera.preset ?? "establishing-wide")({ focus, durationInFrames: scene.durationInFrames });
}

/** Character placement (position + yaw) at a frame. */
export function samplePlacement(t: Track, frame: number): { position: Vec3; rotationY: number } {
  const s = sampleTrack(
    t.keyframes.map((k, i) => ({
      frame: k.frame,
      easing: k.easing,
      value: {
        p: k.position ?? t.keyframes.slice(0, i).reverse().find((x) => x.position)?.position ?? [0, 0, 0],
        r: k.rotationY ?? t.keyframes.slice(0, i).reverse().find((x) => x.rotationY !== undefined)?.rotationY ?? 0,
      },
    })),
    frame,
    (a, b, w) => ({ p: lerpVec3(a.p as Vec3, b.p as Vec3, w), r: lerpAngle(a.r, b.r, w) }),
  );
  return { position: s.p as Vec3, rotationY: s.r };
}

/**
 * Root motion along the position track: distance travelled since frame 0
 * (drives the gait phase) and current ground speed (drives gait amplitude).
 */
export function sampleMotion(t: Track, frame: number, fps: number): Motion & { heading: number | null } {
  const pos = (f: number) => samplePlacement(t, f).position;
  let travel = 0;
  let prev = pos(0);
  for (let f = 1; f <= frame; f++) {
    const p = pos(f);
    travel += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
    prev = p;
  }
  const a = pos(Math.max(0, frame - 2));
  const b = pos(frame + 2);
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const dist = Math.hypot(dx, dz);
  const span = frame + 2 - Math.max(0, frame - 2);
  return { travel, speed: (dist / span) * fps, heading: dist > 1e-4 ? Math.atan2(dx, dz) : null };
}

/** Base face from the expression track, blended over 8 frames at each change. */
export function sampleExpression(t: Track, def: CharacterDefinition, frame: number): FaceState {
  const keys = [...t.expression].sort((a, b) => a.frame - b.frame);
  let prev = getExpression(def.defaultExpression);
  let cur = prev;
  let start = -Infinity;
  let easing: Parameters<typeof progress>[3] = "easeInOut";
  for (const k of keys) {
    if (k.frame > frame) break;
    prev = cur;
    cur = getExpression(k.expression);
    start = k.frame;
    easing = k.easing;
  }
  if (start === -Infinity) return cur;
  return blendFaces(prev, cur, progress(frame, start, start + 8, easing));
}

/** Lighting at a frame: base preset blended through the scene's transitions. */
export function sampleLighting(scene: Scene, frame: number): LightingPreset {
  let cur = getLightingPreset(scene.lighting.preset);
  for (const t of [...scene.lighting.transitions].sort((a, b) => a.frame - b.frame)) {
    if (frame < t.frame) break;
    cur = blendPresets(cur, getLightingPreset(t.preset), progress(frame, t.frame, t.frame + t.transitionFrames, "easeInOut"));
  }
  return applyLightingOverrides(cur, scene.lighting.overrides);
}

/**
 * Per-scene lighting overrides (`lighting.overrides`), merged onto the sampled preset: numbers replace
 * numbers (e.g. `exposure`, `interiorGlow`), objects merge one level deep (e.g. `{ ambient: { intensity } }`).
 * Unknown keys and wrong types are ignored. Empty overrides (the default) return the preset unchanged.
 */
export function applyLightingOverrides(p: LightingPreset, overrides: Record<string, unknown> | undefined): LightingPreset {
  if (!overrides || Object.keys(overrides).length === 0) return p;
  const out: Record<string, unknown> = { ...p };
  for (const [k, v] of Object.entries(overrides)) {
    const base = (p as unknown as Record<string, unknown>)[k];
    if (base === undefined) continue;
    if (typeof base === "number" && typeof v === "number") out[k] = v;
    else if (typeof base === "string" && typeof v === "string") out[k] = v;
    else if (base && typeof base === "object" && !Array.isArray(base) && v && typeof v === "object" && !Array.isArray(v)) {
      const merged: Record<string, unknown> = { ...(base as Record<string, unknown>) };
      for (const [kk, vv] of Object.entries(v as Record<string, unknown>)) {
        if (kk in merged && typeof merged[kk] === typeof vv) merged[kk] = vv;
      }
      out[k] = merged;
    }
  }
  return out as unknown as LightingPreset;
}

/** Environment state: defaults, then each state keyframe cross-faded in order. */
export function sampleEnvironmentState(scene: Scene, defaults: Record<string, number>, frame: number): Record<string, number> {
  const state = { ...defaults };
  for (const k of [...scene.environment.states].sort((a, b) => a.frame - b.frame)) {
    if (frame < k.frame) break;
    const w = progress(frame, k.frame, k.frame + k.transitionFrames, "easeInOut");
    for (const [key, v] of Object.entries(k.values)) state[key] = lerp(state[key] ?? 0, v, w);
  }
  return state;
}

type Subject = Vec3 | string | { castId: string } | undefined;

/** Eye-level world point of a cast member at any frame (lowered when seated). */
function eyeWorldAt(t: Track, def: CharacterDefinition, frame: number): Vec3 {
  const p = samplePlacement(t, frame).position;
  const s = modelScale(def);
  let y = p[1] + eyeHeightWorld(def);
  for (const c of t.clips) {
    if (c.clip !== "sit" || frame < c.from || frame > c.from + c.durationInFrames) continue;
    const seat = typeof c.params.seatHeight === "number" ? c.params.seatHeight : 0.45;
    y -= (def.body.hipHeight * s - seat) * Math.min(1, (frame - c.from) / Math.max(1, c.blendFrames));
  }
  return [p[0], y, p[2]];
}

/** Battery SOC for equipment displays: simulated (clocked scenes) or the active keyframe's value. */
export function batterySocAt(scene: Scene, frame: number): number | undefined {
  const sim = socAt(scene, frame);
  if (sim !== null) return sim;
  let k = scene.electrical[0];
  for (const key of scene.electrical) if (key.frame <= frame) k = key;
  return k?.scenario.battery.present ? k.scenario.battery.stateOfCharge : undefined;
}

/** The camera.shots[] entry active at a frame (onLine resolved), if the scene uses a shot list. */
export function activeShotSpec(scene: Scene, frame: number) {
  if (scene.camera.keyframes.length > 0) return undefined;
  return scene.camera.shots
    .map((sh) => ({ ...sh, from: lineAnchorFrame(scene.dialogue, sh) ?? sh.from }))
    .sort((a, b) => a.from - b.from)
    .filter((sh) => sh.from <= frame)
    .pop();
}

/**
 * Camera at a frame: explicit keyframes win; otherwise the shot list (hard
 * cuts at each shot's `from`); otherwise the scene preset.
 */
export function sampleSceneCamera(scene: Scene, episode: Episode, env: EnvironmentDefinition, frame: number, aspect: number): CameraShot {
  if (scene.camera.keyframes.length > 0) return sampleCamera(cameraKeysForScene(scene, env.focus), frame);
  const shots = scene.camera.shots.map((sh) => ({ ...sh, from: lineAnchorFrame(scene.dialogue, sh) ?? sh.from })).sort((a, b) => a.from - b.from);
  const active = shots.filter((sh) => sh.from <= frame).pop();
  const spec = active ?? (scene.camera.preset && SHOTS[scene.camera.preset] ? { from: 0, preset: scene.camera.preset, subject: scene.camera.subject, subject2: scene.camera.subject2, params: scene.camera.params } : null);
  if (!spec) return sampleCamera(cameraKeysForScene(scene, env.focus), frame);
  const next = shots.find((sh) => sh.from > spec.from);
  const end = next ? next.from : scene.durationInFrames;
  const resolver = (subj: Subject): ((f: number) => Vec3) => {
    if (subj === undefined) return () => env.focus;
    if (Array.isArray(subj)) return () => subj as Vec3;
    if (typeof subj === "string") {
      const a = env.anchors[subj];
      if (!a) throw new Error(`Unknown camera subject anchor "${subj}" in "${env.id}"`);
      return () => a;
    }
    const track = scene.characters.find((c) => c.castId === subj.castId);
    const cast = episode.cast.find((c) => c.id === subj.castId);
    if (!track || !cast) throw new Error(`Camera subject "${subj.castId}" is not in this scene`);
    const def = getCharacter(cast.characterId);
    return (f) => eyeWorldAt(track, def, f);
  };
  const subjTrack = typeof spec.subject === "object" && !Array.isArray(spec.subject) ? scene.characters.find((c) => c.castId === (spec.subject as { castId: string }).castId) : undefined;
  const route = spec.params?.route;
  const path = route ? (environmentCables(env, scene.environment.options) as Record<string, Vec3[]>)[route] : undefined;
  return getShot(spec.preset)({
    path,
    frame: frame - spec.from,
    durationInFrames: end - spec.from,
    aspect,
    subject: (f) => resolver(spec.subject)(f + spec.from),
    subject2: spec.subject2 !== undefined ? (f) => resolver(spec.subject2)(f + spec.from) : undefined,
    subjectYaw: subjTrack ? (f) => samplePlacement(subjTrack, f + spec.from).rotationY : undefined,
    params: spec.params,
  });
}

function resolveTarget(target: Vec3 | string | { castId: string }, env: EnvironmentDefinition, states: CharState[]): Vec3 | null {
  if (typeof target === "string") return env.anchors[target] ?? null;
  if (Array.isArray(target)) return target as Vec3;
  const o = states.find((s) => s.castId === target.castId);
  return o ? [o.position[0], o.position[1] + eyeHeightWorld(o.def), o.position[2]] : null;
}

export function SceneView({ scene, episode, quality }: { scene: Scene; episode: Episode; quality: QualityPreset }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const env = getEnvironment(scene.environment.id);
  const sampled = sampleLighting(scene, frame);
  const lighting = env.adjustLighting ? env.adjustLighting(sampled) : sampled;
  const shot = sampleSceneCamera(scene, episode, env, frame, width / height);
  const energy = sampleElectrical(scene.electrical, frame);
  const envState = sampleEnvironmentState(scene, env.defaultState?.(lighting, energy) ?? {}, frame);

  const states: CharState[] = scene.characters.map((t) => {
    const cast = episode.cast.find((c) => c.id === t.castId)!;
    const placed = samplePlacement(t, frame);
    if (t.faceMovement) {
      const m = sampleMotion(t, frame, fps);
      if (m.heading !== null) placed.rotationY = lerpAngle(placed.rotationY, m.heading, clamp((m.speed - 0.02) / 0.2));
    }
    return { castId: t.castId, def: getCharacter(cast.characterId), variant: cast.variant, ...placed };
  });

  const characters = scene.characters.map((t, i) => {
    const st = states[i]!;
    const def = st.def;
    const s = modelScale(def);
    const body: ClipBody = { ...def.body, scale: s };
    const eyeY = st.position[1] + eyeHeightWorld(def);

    // resolve pointAt targets to character-local yaw/pitch (from the shoulder)
    // anchor clips / expression keys to dialogue lines (they follow real audio timing)
    t = {
      ...t,
      clips: t.clips.map((c) => { const f = lineAnchorFrame(scene.dialogue, c); return f !== undefined ? { ...c, from: f } : c; }),
      expression: t.expression.map((e) => { const f = lineAnchorFrame(scene.dialogue, e); return f !== undefined ? { ...e, frame: f } : e; }),
    };
    // dialogue sync: a speaking line adds subtle talking head motion unless the author placed a talk clip
    const autoTalk = scene.dialogue
      .filter((d) => d.castId === t.castId && d.lipSync && d.durationInFrames)
      .filter((d) => !t.clips.some((c) => c.clip === "talk" && c.from < d.from + d.durationInFrames! && c.from + c.durationInFrames > d.from))
      .map((d) => ({ clip: "talk", from: d.from, durationInFrames: d.durationInFrames!, blendFrames: 4, weight: 0.8, params: { energy: 0.6 } as Record<string, unknown> }));
    const clips = [...t.clips, ...autoTalk].map((c) => {
      const target = (c.params.pointAt ?? c.params.target) as Vec3 | string | { castId: string } | undefined;
      if (target === undefined) return c;
      const p = resolveTarget(target, env, states);
      if (!p) throw new Error(`Unknown point target "${String(target)}" in environment "${env.id}"`);
      const shY = st.position[1] + (def.body.hipHeight + def.body.shoulderAboveHip) * s;
      const dx = p[0] - st.position[0];
      const dz = p[2] - st.position[2];
      let yaw = Math.atan2(dx, dz) - st.rotationY;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      const dist = Math.hypot(dx, dz, p[1] - shY);
      return { ...c, params: { ...c.params, yaw, pitch: Math.atan2(p[1] - shY, Math.hypot(dx, dz)), dist } };
    });

    const motion = sampleMotion(t, frame, fps);
    const pose = evaluatePose(frame, fps, def.seed, clips, sampleExpression(t, def, frame), body, motion, t.autoWalk);
    // lip sync from the voice's loudness envelope (overrides the procedural talk mouth)
    const mouth = mouthForCast(scene, t.castId, frame, fps);
    if (mouth) pose.face = { ...pose.face, mouthOpen: mouth.open * 0.9, mouthRound: Math.max(mouth.round, pose.face.mouthRound * 0.3) };

    // look-at: head turn + eye gaze toward the most recent target, eased over 10 frames
    let look: [number, number] = [0, 0];
    const keys = [...t.lookAt].sort((a, b) => a.frame - b.frame);
    const lkIndex = keys.map((k) => k.frame <= frame).lastIndexOf(true);
    const angleTo = (target: (typeof keys)[number]["target"]): [number, number] => {
      const p = resolveTarget(target, env, states);
      if (!p) return [0, 0];
      const dx = p[0] - st.position[0];
      const dy = p[1] - (eyeY + pose.rootY * s);
      const dz = p[2] - st.position[2];
      let yaw = Math.atan2(dx, dz) - st.rotationY;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      return [clamp(yaw, -1.0, 1.0), clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.6)];
    };
    if (lkIndex >= 0) {
      const cur = angleTo(keys[lkIndex]!.target);
      const prev = lkIndex > 0 ? angleTo(keys[lkIndex - 1]!.target) : ([0, 0] as [number, number]);
      const w = progress(frame, keys[lkIndex]!.frame, keys[lkIndex]!.frame + 10, "easeInOut");
      look = [lerp(prev[0], cur[0], w), lerp(prev[1], cur[1], w)];
      // eyes lead the head: the remainder of the angle goes to gaze
      pose.face = { ...pose.face, gaze: [pose.face.gaze[0] + look[0] * 0.35, pose.face.gaze[1] + look[1] * 0.5] };
      look = [look[0] * 0.75, look[1] * 0.6];
    }

    // props
    const attachments: Attachments = {};
    for (const pr of t.props) {
      if (frame < pr.from || frame > pr.from + pr.durationInFrames) continue;
      const make = PROPS[pr.prop];
      if (!make) throw new Error(`Unknown prop "${pr.prop}"`);
      const grip = PROP_GRIPS[pr.prop] ?? { position: [0, -0.08, 0.04] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] };
      const node: ReactNode = (
        <group key={pr.prop} scale={1 / s}>
          <group position={grip.position} rotation={grip.rotation}>
            {make({ state: pr.state })}
          </group>
        </group>
      );
      attachments[pr.joint] = node;
    }

    return (
      <CharacterModel
        key={t.castId}
        def={def}
        pose={pose}
        blink={blinkAmount(frame, fps, def.seed)}
        position={st.position}
        rotationY={st.rotationY}
        look={look}
        attachments={attachments}
        variant={st.variant}
      />
    );
  });

  // Approved energy-flow style (travelling pulse) for every scene with electrical data.
  // Sub-systems (keyframe `systems`, e.g. two houses side by side) own the cables prefixed "<system>/".
  const systemIds = systemIdsOf(scene.electrical);
  const systemFlows = Object.fromEntries(systemIds.map((id) => [id, sampleFlowLinks(systemKeys(scene.electrical, id), frame)]));
  const systemVisuals = systemIds.length ? Object.fromEntries(systemIds.map((id) => [id, sampleElectrical(systemKeys(scene.electrical, id), frame)])) : undefined;
  const flowSample = sampleFlowLinks(scene.electrical, frame);
  const allCables = environmentCables(env, scene.environment.options);
  const hidden = new Set(scene.energyFlow.hidden);
  const labelItems: FlowLabelItem[] = [];
  const presentAll = new Set<string>();
  const pathNodes: ReactNode[] = [];
  const groups = new Map<string, Record<string, Vec3[]>>();
  for (const [id, pts] of Object.entries(allCables)) {
    const slash = id.indexOf("/");
    const sys = slash > 0 && systemIds.includes(id.slice(0, slash)) ? id.slice(0, slash) : "";
    const g = groups.get(sys) ?? {};
    g[sys ? id.slice(slash + 1) : id] = pts;
    groups.set(sys, g);
  }
  for (const [sys, cables] of groups) {
    const sample = sys ? systemFlows[sys] : flowSample;
    if (!sample) continue;
    const pre = sys ? `${sys}/` : "";
    const isHidden = (...ids: string[]) => ids.some((x) => hidden.has(x) || (pre && hidden.has(pre + x)));
    const routeIds = Object.keys(cables);
    const loadKw = loadRouteKw(routeIds, sample.household, env.loadWeights ?? {}, envState);
    for (const [id, pts] of Object.entries(cables)) {
      if (id.startsWith("load:")) {
        const kw = loadKw[id] ?? 0;
        // backup-circuit routes are only drawn when they carry power (avoid doubled cables)
        if (id.startsWith("load:backup:") && kw <= 0) continue;
        pathNodes.push(<EnergyFlowPath key={pre + id} points={pts} frame={frame} fps={fps} kw={kw} direction={1} category={kw > 0.005 ? "householdLoad" : "inactive"} pathScale={scene.energyFlow.pathScale} travelSeconds={scene.energyFlow.pulseSeconds} visible={!isHidden(id)} />);
        continue;
      }
      const linkId = ROUTE_TO_LINK[id];
      if (!linkId) continue;
      const l = sample.links[linkId];
      pathNodes.push(<EnergyFlowPath key={pre + id} points={pts} frame={frame} fps={fps} kw={l.kw} direction={l.direction} category={l.category} warning={l.warning} pathScale={scene.energyFlow.pathScale} travelSeconds={scene.energyFlow.pulseSeconds} visible={!isHidden(id, linkId)} />);
    }
    const present = new Set(Object.keys(cables).map((id) => (id.startsWith("load:") ? "load" : ROUTE_TO_LINK[id])).filter(Boolean) as string[]);
    present.forEach((x) => presentAll.add(x));
    const mid = (pts: Vec3[], lift = 0.35): Vec3 => {
      const p = pts[Math.floor(pts.length / 2)]!;
      return [p[0], p[1] + lift, p[2]];
    };
    if (scene.energyFlow.labels) {
      for (const [routeId, linkId] of Object.entries(ROUTE_TO_LINK) as [string, LinkId][]) {
        const l = sample.links[linkId];
        if (!cables[routeId] || isHidden(linkId) || !l.label || labelItems.some((x) => x.id === pre + linkId)) continue;
        const sceneAt = scene.energyFlow.labelAnchors?.[pre + linkId] ?? (pre ? undefined : scene.energyFlow.labelAnchors?.[linkId]);
        const envAt = env.flowLabelAnchors?.[pre + linkId];
        labelItems.push({ id: pre + linkId, at: sceneAt ?? envAt ?? mid(cables[routeId]!), pointAt: !sceneAt && envAt ? mid(cables[routeId]!, 0) : undefined, label: l.label, text: l.active && !l.warning ? scene.energyFlow.labelText?.[pre + linkId] ?? scene.energyFlow.labelText?.[linkId] : undefined, category: l.warning ? "fault" : l.category, kw: l.active ? l.kw : undefined, warning: l.warning });
      }
      if (present.has("load") && sample.household.kw > 0.005 && !isHidden("household")) {
        const at = scene.energyFlow.labelAnchors?.[pre + "household"] ?? env.flowLabelAnchors?.[pre + "household"] ?? env.anchors[pre ? `distributionBoard${sys.toUpperCase()}` : "distributionBoard"] ?? env.focus;
        const firstLoad = Object.entries(cables).find(([id]) => id.startsWith(`load:${sample.household.circuit}:`))?.[1];
        labelItems.push({ id: pre + "household", at, pointAt: firstLoad ? mid(firstLoad, 0) : undefined, label: "householdUse", text: scene.energyFlow.labelText?.[pre + "household"] ?? scene.energyFlow.labelText?.household, category: "householdLoad", kw: sample.household.kw });
      }
    }
  }
  const paths: ReactNode = pathNodes.length ? pathNodes : null;
  let legendCats: EnergyFlowCategory[] = [];
  if (scene.energyFlow.legend && (flowSample || systemIds.length)) {
    const cats = new Set<EnergyFlowCategory>();
    for (const id of presentAll) {
      if (id === "load") cats.add("householdLoad");
      else if (id === "pv-inverter") cats.add("solarDC");
      else if (id === "grid") cats.add("utilityGridAC");
      else if (id === "battery") cats.add("batteryDC");
      else cats.add("inverterAC");
    }
    legendCats = (["solarDC", "utilityGridAC", "batteryDC", "inverterAC", "householdLoad"] as EnergyFlowCategory[]).filter((c) => cats.has(c));
    legendCats.push("inactive", "fault");
  }
  const worldTags = scene.overlays.filter((o) => o.kind === "world-tag");
  const activeScenario = [...scene.electrical].sort((a, b) => a.frame - b.frame).filter((k) => k.frame <= frame).pop()?.scenario ?? scene.electrical[0]?.scenario;
  const atmosphere = scene.environment.options.atmosphere;
  return (
    <>
    <ThreeCanvas
      width={width}
      height={height}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      gl={{ antialias: quality.antialias, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: lighting.exposure }}
      dpr={1}
    >
      <CameraRig shot={shot} aspect={width / height} />
      <LightingRig preset={lighting} shadowMapSize={quality.shadowMapSize} shadowExtent={env.shadowExtent} skyVisible={env.skyVisible ?? true} />
      {env.render({ frame, fps, lighting, energy, options: scene.environment.options, state: envState, batterySoc: batterySocAt(scene, frame), systems: systemVisuals })}
      {characters}
      {paths}
      {atmosphere !== false && (
        <Atmosphere
          frame={frame}
          fps={fps}
          count={Math.round((env.atmosphere?.count ?? 70) * quality.particleMultiplier)}
          center={env.atmosphere?.center}
          size={env.atmosphere?.size}
          color={lighting.interiorGlow > 0.8 ? "#C9D6FF" : "#FFE2A8"}
        />
      )}
    </ThreeCanvas>
    {labelItems.length > 0 && activeShotSpec(scene, frame)?.labels !== false && <FlowLabels items={labelItems} shot={shot} />}
    {legendCats.length > 0 && <FlowLegend categories={legendCats} />}
    {worldTags.length > 0 && (
      <WorldTags
        tags={worldTags}
        frame={frame}
        shot={shot}
        resolve={(p) => (typeof p === "string" ? env.anchors[p] ?? null : p)}
        inputs={(sys) =>
          sys && systemIds.includes(sys)
            ? { pvGeneration: systemVisuals?.[sys]?.pvGeneration, pvRatedKw: systemFlows[sys]?.scenario.pvRatedKw, links: systemFlows[sys], batterySoc: batterySocAt(scene, frame) }
            : { pvGeneration: energy?.pvGeneration, pvRatedKw: activeScenario?.pvRatedKw, links: flowSample, batterySoc: batterySocAt(scene, frame) }
        }
      />
    )}
    </>
  );
}
