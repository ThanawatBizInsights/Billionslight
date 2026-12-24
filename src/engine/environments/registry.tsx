/**
 * Environment registry. Scenes reference environments by ID; each entry
 * provides the 3D component, named anchors, cable routes for energy flows,
 * and default values for its animatable state (power, lights, tv …).
 * Adding an environment = adding an entry here. No episode code changes.
 */
import type { ReactNode } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../schemas/episode";
import type { EnergyVisual } from "../energy-flow/timeline";
import { presetDaylight, type LightingPreset } from "../lighting/presets";
import { deriveEnergyState, type EnergyState } from "../energy-flow/scenario";
import { HOUSE_ANCHORS, HOUSE_CABLES, ModernThaiHouse } from "./ModernThaiHouse";
import { ModernSolarHouse, SOLAR_HOUSE_ANCHORS, SOLAR_HOUSE_CABLES } from "./ModernSolarHouse";
import { LIVING_ROOM_ANCHORS, LivingRoom } from "./LivingRoom";
import { GARAGE_ANCHORS, GarageServiceArea, garageCables } from "./GarageServiceArea";
import { ReviewStudio } from "./ReviewStudio";
import { CanopyTree } from "./nature";
import { EssentialLoadBoard, StandFan, WaterHeater, WifiRouter } from "../equipment/BackupProps";
import { shadowAt } from "../energy-flow/pv-array";
import { CUTAWAY_ANCHORS, CUTAWAY_APPLIANCES, CUTAWAY_EXTRA_APPLIANCES, CutawayHouse, cutawayCables } from "./CutawayHouse";

type ShowcaseItem = { prop: string; position: Vec3; rotationY?: number; on?: number; scale?: number };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SHOWCASE_PROPS: Record<string, (p: any) => ReactNode> = { "wifi-router": WifiRouter, "water-heater": WaterHeater, "stand-fan": StandFan, "essential-load-board": EssentialLoadBoard };

export interface EnvironmentRenderProps {
  frame: number;
  fps: number;
  lighting: LightingPreset;
  energy: EnergyVisual | null;
  options: Record<string, unknown>;
  /** Sampled environment state (0–1 values), defaults merged with the scene's state track. */
  state: Record<string, number>;
  /** Simulated battery SOC (0–1) in clocked scenes (soc.ts); undefined → the environment's default look. */
  batterySoc?: number;
  /** Per sub-system electrical visuals (keyframe `systems`), e.g. { a, b } for two houses side by side. */
  systems?: Record<string, EnergyVisual | null>;
}

export interface EnvironmentDefinition {
  id: string;
  label: string;
  anchors: Record<string, Vec3>;
  /** Cable route per flow ID (static, or computed from scene options). */
  cables: Record<string, Vec3[]> | ((options: Record<string, unknown>) => Record<string, Vec3[]>);
  /** Default camera focus. */
  focus: Vec3;
  /** Sun shadow frustum half-size (interiors use small values for crisp shadows). */
  shadowExtent?: number;
  /** Render the sky dome (false for closed interiors / studio backdrops). */
  skyVisible?: boolean;
  /** Atmosphere particle volume. */
  atmosphere?: { center: Vec3; size: Vec3; count: number };
  /** Adjust the global lighting for this set (e.g. interiors: warm floor bounce, no outdoor fog). */
  adjustLighting?: (preset: LightingPreset) => LightingPreset;
  /** Default state values given the lighting and electrical state. */
  defaultState?: (lighting: LightingPreset, energy: EnergyVisual | null) => Record<string, number>;
  render: (p: EnvironmentRenderProps) => ReactNode;
  /** Energy-flow standard: where each link's label sits (default: path midpoint); "household" = total consumption label. */
  flowLabelAnchors?: Record<string, Vec3>;
  /** Relative (illustrative) weights for splitting household kW over "load:*" routes. */
  loadWeights?: Record<string, number>;
}

export const IDLE_ENERGY_STATE: EnergyState = deriveEnergyState({
  inverterType: "grid-tied",
  gridStatus: "connected",
  solarIrradiance: 0,
  pvRatedKw: 5,
  inverterRatedKw: 5,
  householdLoadKw: 0,
  backupLoadKw: 0,
  battery: { present: false, capacityKwh: 0, stateOfCharge: 0, maxPowerKw: 0 },
  backup: { backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false },
  exportPermitted: false,
  inverterFault: false,
});

/** Interiors: bounce light comes from wood floors/cream walls, not grass; no outdoor haze. */
const interiorLighting = (p: LightingPreset): LightingPreset => ({
  ...p,
  hemisphere: { ...p.hemisphere, sky: "#" + new THREE.Color(p.hemisphere.sky).lerp(new THREE.Color("#FFF4E4"), 0.55 * presetDaylight(p)).getHexString(), ground: "#B89A7A", intensity: p.hemisphere.intensity * 0.95 },
  ambient: { ...p.ambient, color: presetDaylight(p) > 0.3 ? "#FFF3E6" : p.ambient.color, intensity: p.ambient.intensity * (0.8 + 0.35 * presetDaylight(p)) },
  fog: { ...p.fog, near: 40, far: 200 },
});

/** Lights default to on when the preset is dark enough to need them. */
const lightsFor = (l: LightingPreset) => (l.interiorGlow > 0.3 ? 1 : 0);

export const ENVIRONMENTS: Record<string, EnvironmentDefinition> = {
  "review-studio": {
    id: "review-studio",
    label: "Review studio (identity sheets)",
    anchors: { center: [0, 1, 0] },
    cables: {},
    focus: [0, 0.9, 0],
    shadowExtent: 4,
    skyVisible: false,
    render: ({ options, frame }) => (
      <>
        <ReviewStudio
          ruler={options.ruler === true}
          seats={(options.seats as [number, number, number][] | undefined) ?? []}
          {...(options.backdrop === "navy" ? { floorColor: "#1B2C4F", wallColor: "#0F2747" } : {})}
        />
        {/* prop showcase (review sheets): options.showcase = [{ prop, position, rotationY?, on?, scale? }] */}
        {((options.showcase as ShowcaseItem[] | undefined) ?? []).map((it, i) => {
          const P = SHOWCASE_PROPS[it.prop];
          return P ? <P key={i} position={it.position} rotation={[0, it.rotationY ?? 0, 0]} scale={it.scale} on={it.on ?? 1} powered={(it.on ?? 1) > 0.5} frame={frame} /> : null;
        })}
      </>
    ),
  },
  "modern-thai-house": {
    id: "modern-thai-house",
    label: "ENV01 Modern Thai solar house",
    anchors: SOLAR_HOUSE_ANCHORS,
    cables: SOLAR_HOUSE_CABLES,
    focus: [0.5, 3.2, 0],
    shadowExtent: 15,
    atmosphere: { center: [1, 3, 5], size: [20, 7, 12], count: 70 },
    defaultState: (l, e) => ({ power: e?.housePower ?? 1, lights: lightsFor(l), gardenLights: lightsFor(l) }),
    render: ({ frame, lighting, energy, state, options }) => (
      <ModernSolarHouse
        frame={frame}
        interiorGlow={Math.max(lighting.interiorGlow * state.lights!, 0) * state.power!}
        energy={energy?.state ?? IDLE_ENERGY_STATE}
        pvGeneration={energy?.pvGeneration ?? 0}
        gardenLights={state.gardenLights! * state.power!}
        backupRooms={Array.isArray(options.backupRooms) ? (options.backupRooms as string[]) : undefined}
        backupGlow={Math.max(lighting.interiorGlow * state.lights!, 0) * (energy?.backupPower ?? 0)}
        // neighbours share the utility supply: lit only while the grid is available
        neighbourLight={options.neighbours === true ? lighting.interiorGlow * ((energy?.state ?? IDLE_ENERGY_STATE).gridAvailable ? 1 : 0) : undefined}
      />
    ),
  },
  "living-room": {
    id: "living-room",
    label: "ENV02 Living room",
    anchors: LIVING_ROOM_ANCHORS,
    cables: {},
    focus: [-0.3, 1.0, -0.6],
    shadowExtent: 5,
    skyVisible: false,
    atmosphere: { center: [-0.3, 1.4, 0], size: [5, 2.4, 4], count: 30 },
    adjustLighting: interiorLighting,
    defaultState: (l, e) => ({ power: e?.housePower ?? 1, backupPower: e?.backupPower ?? 0, lights: lightsFor(l), tv: 0, ac: 0, daylight: presetDaylight(l) }),
    render: ({ frame, state, options }) => (
      <LivingRoom
        frame={frame}
        windowView={typeof options.windowView === "string" ? options.windowView : undefined}
        circuits={typeof options.circuits === "string" ? options.circuits : undefined}
        state={{ power: state.power!, lights: state.lights!, tv: state.tv!, ac: state.ac!, daylight: state.daylight!, backupPower: state.backupPower, lamp: state.lamp, fan: state.fan, router: state.router }}
      />
    ),
  },
  "garage-service-area": {
    id: "garage-service-area",
    label: "ENV03 Garage & electrical service area",
    anchors: GARAGE_ANCHORS,
    cables: (o) => garageCables(o.system === "hybrid", o.system === "hybrid" && o.battery === true),
    focus: [0, 1.3, -2.4],
    shadowExtent: 5,
    skyVisible: false,
    atmosphere: { center: [0, 1.5, 0], size: [5, 2.4, 5], count: 25 },
    adjustLighting: interiorLighting,
    defaultState: (l, e) => ({ power: e ? Math.max(e.housePower, e.backupPower) : 1, lights: 1, daylight: presetDaylight(l) }),
    render: ({ frame, energy, options, state, batterySoc }) => (
      <GarageServiceArea frame={frame} energy={energy?.state ?? IDLE_ENERGY_STATE} options={options} lights={state.lights! * state.power!} batterySoc={batterySoc} />
    ),
  },
  "energy-cutaway-house": {
    id: "energy-cutaway-house",
    label: "ENV04 Energy cutaway house (isometric section for energy explanations)",
    anchors: CUTAWAY_ANCHORS,
    cables: cutawayCables,
    focus: [1.6, 2.6, 0],
    flowLabelAnchors: {
      "pv-inverter": [2.0, 8.2, -1.0],
      "inverter-house": [4.6, 0.2, 5.4],
      "inverter-backup": [4.6, 0.2, 5.4],
      battery: [8.2, 0.2, 6.6],
      grid: [11.6, 9.4, 4.6],
      household: [-2.4, 7.4, 1.0],
    },
    loadWeights: { "ac-living": 1, "ac-bedroom": 0.9, tv: 0.15, fridge: 0.2, "rice-cooker": 0.6, washer: 0.5, laptop: 0.06, fan: 0.06, "light-living": 0.05, "light-kitchen": 0.05, "light-bedroom": 0.05, "light-study": 0.05, router: 0.02, "water-heater": 1.2 },
    shadowExtent: 14,
    atmosphere: { center: [1.6, 3, 2], size: [16, 6, 8], count: 40 },
    defaultState: (l, e) => ({
      dbDoor: 0.9,
      clouds: e && e.pvGeneration < 0.35 && presetDaylight(l) > 0.5 ? 1 : 0,
      ...Object.fromEntries([...CUTAWAY_APPLIANCES, ...CUTAWAY_EXTRA_APPLIANCES].map((a) => [a.id, 1])),
    }),
    // section view: keep the cut-open model readable at night (soft cool fill; scene lights stay the preset's)
    adjustLighting: (p) => ({ ...p, fog: { ...p.fog, near: Math.max(p.fog.near, 70), far: Math.max(p.fog.far, 220) }, ambient: { ...p.ambient, intensity: Math.max(p.ambient.intensity, 0.18 + 0.32 * p.interiorGlow) }, hemisphere: { ...p.hemisphere, intensity: Math.max(p.hemisphere.intensity, 0.38 + 0.3 * p.interiorGlow) } }),
    render: ({ frame, energy, options, state, lighting, batterySoc }) => (
      <CutawayHouse
        batterySoc={batterySoc}
        night={lighting.interiorGlow}
        frame={frame}
        energy={energy?.state ?? IDLE_ENERGY_STATE}
        housePower={energy?.housePower ?? 1}
        backupPower={energy?.backupPower ?? 0}
        pvGeneration={energy?.pvGeneration ?? 0}
        options={options}
        state={state}
      />
    ),
  },
  "gable-house-prototype": {
    id: "gable-house-prototype",
    label: "Phase 1 gable-roof house (superseded prototype, kept for the Phase 1 test)",
    anchors: HOUSE_ANCHORS,
    cables: HOUSE_CABLES,
    focus: [0.5, 3, 1],
    defaultState: (_l, e) => ({ power: e?.housePower ?? 1, lights: 1 }),
    render: ({ frame, lighting, energy, options, state }) => (
      <ModernThaiHouse
        frame={frame}
        interiorGlow={lighting.interiorGlow * state.power!}
        energy={energy?.state ?? IDLE_ENERGY_STATE}
        pvGeneration={energy?.pvGeneration ?? 0}
        showBattery={options.showBattery === true}
        inverterVariant={options.inverterVariant === "hybrid" ? "hybrid" : "grid-tied"}
      />
    ),
  },
};

// ---------------------------------------------------------------- EP008 twin houses (Stage 1 prototype, 2026-12-16)
/** Two identical houses side by side (house B = house A shifted +x). Same sun, same array; only the options differ. */
const TWIN_SOLAR_GAP = 24;
const TWIN_CUTAWAY_GAP = 19;
const shiftX = (p: Vec3, dx: number): Vec3 => [p[0] + dx, p[1], p[2]];
const twinAnchors = (base: Record<string, Vec3>, gap: number): Record<string, Vec3> => ({
  ...Object.fromEntries(Object.entries(base).flatMap(([k, v]) => [[`${k}A`, v], [`${k}B`, shiftX(v, gap)]])),
  between: [gap / 2, 2.5, 3],
});
const sub = (options: Record<string, unknown>, k: "a" | "b") => ({ ...options, ...((options[k] as Record<string, unknown> | undefined) ?? {}) });

ENVIRONMENTS["twin-solar-houses"] = {
  id: "twin-solar-houses",
  label: "EP008 Two identical solar houses (A = string inverter, B = microinverters)",
  anchors: twinAnchors(SOLAR_HOUSE_ANCHORS, TWIN_SOLAR_GAP),
  cables: {},
  focus: [TWIN_SOLAR_GAP / 2, 3.2, 0],
  shadowExtent: 30,
  atmosphere: { center: [TWIN_SOLAR_GAP / 2, 3, 5], size: [44, 7, 12], count: 90 },
  defaultState: (l, e) => ({ power: e?.housePower ?? 1, lights: lightsFor(l), gardenLights: lightsFor(l) }),
  render: ({ frame, lighting, energy: shared, systems, state, options }) =>
    (["a", "b"] as const).map((k, i) => {
      const o = sub(options, k);
      const energy = systems?.[k] ?? shared;
      return (
        <group key={k} position={[i * TWIN_SOLAR_GAP, 0, 0]}>
          <ModernSolarHouse
            frame={frame}
            interiorGlow={Math.max(lighting.interiorGlow * state.lights!, 0) * state.power!}
            energy={energy?.state ?? IDLE_ENERGY_STATE}
            pvGeneration={energy?.pvGeneration ?? 0}
            gardenLights={state.gardenLights! * state.power!}
            microinverters={o.microinverters === true}
            revealPanel={o.revealPanel as { row: number; col: number; lift: number } | undefined}
            backdrop={false}
            pvPanels={typeof o.pvPanels === "number" ? o.pvPanels : undefined}
            roofShadow={o.roofShadow ? shadowAt(o.roofShadow as Parameters<typeof shadowAt>[0], state.shadow ?? 0) : null}
          />
        </group>
      );
    }).concat(
      // optional shade trees (world positions), e.g. one tree per house at the same relative spot for a fair shading demo
      ((options.trees as { x: number; z: number; height?: number; spread?: number; seed?: number }[] | undefined) ?? []).map((t, i) => (
        <CanopyTree key={`tree${i}`} position={[t.x, 0, t.z]} seed={t.seed ?? 11} height={t.height ?? 7} spread={t.spread ?? 3} />
      )),
    ),
};

/**
 * Per-house environment state for twin layouts (EP009, opt-in): keys "<house>:<id>" (e.g. "b:ac-living") override the
 * shared key for that house only, so each house can switch its own appliances over time. Unprefixed keys stay shared.
 */
export function houseState(state: Record<string, number>, k: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, v] of Object.entries(state)) if (!key.includes(":")) out[key] = v;
  for (const [key, v] of Object.entries(state)) if (key.startsWith(`${k}:`)) out[key.slice(k.length + 1)] = v;
  return out;
}

ENVIRONMENTS["twin-cutaway-houses"] = {
  id: "twin-cutaway-houses",
  label: "EP008 Two identical cutaway houses (A = string inverter, B = microinverters)",
  anchors: twinAnchors(CUTAWAY_ANCHORS, TWIN_CUTAWAY_GAP),
  // each house's routes, prefixed "a/" / "b/" so they draw the matching sub-system's derived flows
  cables: (options) =>
    Object.fromEntries(
      (["a", "b"] as const).flatMap((k, i) =>
        Object.entries(cutawayCables(sub(options, k))).map(([id, pts]) => [`${k}/${id}`, pts.map((p) => shiftX(p, i * TWIN_CUTAWAY_GAP))]),
      ),
    ),
  flowLabelAnchors: Object.fromEntries(
    (["a", "b"] as const).flatMap((k, i) =>
      Object.entries(ENVIRONMENTS["energy-cutaway-house"]!.flowLabelAnchors ?? {}).map(([id, p]) => [`${k}/${id}`, shiftX(p, i * TWIN_CUTAWAY_GAP)]),
    ),
  ),
  loadWeights: ENVIRONMENTS["energy-cutaway-house"]!.loadWeights,
  focus: [TWIN_CUTAWAY_GAP / 2 + 1.6, 2.6, 0],
  shadowExtent: 26,
  atmosphere: { center: [TWIN_CUTAWAY_GAP / 2, 3, 2], size: [36, 6, 8], count: 60 },
  defaultState: ENVIRONMENTS["energy-cutaway-house"]!.defaultState,
  adjustLighting: ENVIRONMENTS["energy-cutaway-house"]!.adjustLighting,
  render: ({ frame, energy: shared, systems, options, state, lighting, batterySoc }) =>
    (["a", "b"] as const).map((k, i) => {
      const energy = systems?.[k] ?? shared;
      return (
      <group key={k} position={[i * TWIN_CUTAWAY_GAP, 0, 0]}>
        <CutawayHouse
          batterySoc={batterySoc}
          night={lighting.interiorGlow}
          frame={frame}
          energy={energy?.state ?? IDLE_ENERGY_STATE}
          housePower={energy?.housePower ?? 1}
          backupPower={energy?.backupPower ?? 0}
          pvGeneration={energy?.pvGeneration ?? 0}
          options={sub(options, k)}
          state={houseState(state, k)}
        />
      </group>
      );
    }),
};

// ---------------------------------------------------------------- EP009 three houses (Stage 1 prototype, 2026-12-17)
/** Three identical approved houses in a row (B = A + gap, C = A + 2 gap); per-house options a / b / c (e.g. pvPanels). */
const TRIPLE_SOLAR_GAP = 22;
const TRIPLE_KEYS = ["a", "b", "c"] as const;
const subK = (options: Record<string, unknown>, k: string) => ({ ...options, ...((options[k] as Record<string, unknown> | undefined) ?? {}) });
ENVIRONMENTS["triple-solar-houses"] = {
  id: "triple-solar-houses",
  label: "EP009 Three identical solar houses with different panel counts",
  anchors: {
    ...Object.fromEntries(
      Object.entries(SOLAR_HOUSE_ANCHORS).flatMap(([k, v]) => TRIPLE_KEYS.map((key, i) => [`${k}${key.toUpperCase()}`, shiftX(v, i * TRIPLE_SOLAR_GAP)])),
    ),
    middle: [TRIPLE_SOLAR_GAP, 2.5, 3],
  },
  cables: {},
  focus: [TRIPLE_SOLAR_GAP, 3.2, 0],
  shadowExtent: 40,
  atmosphere: { center: [TRIPLE_SOLAR_GAP, 3, 5], size: [66, 7, 12], count: 120 },
  defaultState: (l, e) => ({ power: e?.housePower ?? 1, lights: lightsFor(l), gardenLights: lightsFor(l) }),
  render: ({ frame, lighting, energy: shared, systems, state, options }) =>
    TRIPLE_KEYS.map((k, i) => {
      const o = subK(options, k);
      const energy = systems?.[k] ?? shared;
      // per-house state (EP010, opt-in): "<house>:lights" etc. override the shared value for that house only
      const st = { ...state, ...houseState(state, k) };
      return (
        <group key={k} position={[i * TRIPLE_SOLAR_GAP, 0, 0]}>
          <ModernSolarHouse
            frame={frame}
            interiorGlow={Math.max(lighting.interiorGlow * st.lights!, 0) * st.power!}
            energy={energy?.state ?? IDLE_ENERGY_STATE}
            pvGeneration={energy?.pvGeneration ?? 0}
            gardenLights={st.gardenLights! * st.power!}
            backdrop={false}
            pvPanels={typeof o.pvPanels === "number" ? o.pvPanels : undefined}
          />
        </group>
      );
    }),
};

export function getEnvironment(id: string): EnvironmentDefinition {
  const e = ENVIRONMENTS[id];
  if (!e) throw new Error(`Environment "${id}" not found`);
  return e;
}

export const environmentCables = (env: EnvironmentDefinition, options: Record<string, unknown>) =>
  typeof env.cables === "function" ? env.cables(options) : env.cables;
