/**
 * Billionslight episode schema (v1).
 *
 * An episode is pure data. The engine reads it and selects reusable assets by
 * ID; nothing episode-specific is hard-coded in the engine. Every field the
 * renderer needs is validated here before rendering starts.
 */
import { z } from "zod";

// ---------------------------------------------------------------- primitives
export const Vec3 = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof Vec3>;

/**
 * Asset identifiers: lower-case words joined by "-" or "_", e.g.
 * "modern-thai-house", "homeowner_male_01" (owner-approved character ID).
 */
export const AssetId = z.string().regex(/^[a-z0-9]+([-_][a-z0-9]+)*$/, "asset IDs must be lower-case kebab_or_snake case");

export const EasingName = z.enum(["linear", "easeIn", "easeOut", "easeInOut", "easeInOutCubic", "hold"]);
export type EasingName = z.infer<typeof EasingName>;

/** Frames are always relative to the start of the scene that owns the track. */
const Frame = z.number().int().nonnegative();
/**
 * Start at a dialogue line (follows real audio timing) instead of a fixed frame:
 * frame = line.from + offset. Resolved by resolveLineAnchors() before rendering.
 */
const LineAnchor = { onLine: z.string().optional(), offset: z.number().int().default(0), afterLine: z.string().optional() };

// ------------------------------------------------------------------- formats
export const AspectRatio = z.enum(["9:16", "16:9", "4:5", "1:1"]);
export type AspectRatio = z.infer<typeof AspectRatio>;

export const ApprovalStatus = z.enum([
  "draft",
  "script-review",
  "technical-review",
  "visual-review",
  "approved",
  "rendered",
  "published",
]);

// ---------------------------------------------------------------- references
export const TechnicalReference = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** URL, standard number, manufacturer document, or internal engineering note. */
  source: z.string().min(1),
  /** Direct link to the source, when public. */
  url: z.string().url().optional(),
  notes: z.string().optional(),
});

export const TechnicalClaim = z.object({
  id: z.string().min(1),
  /** The claim as spoken/shown to the audience (Thai). */
  text: z.string().min(1),
  /** English paraphrase for technical reviewers. */
  meaning: z.string().optional(),
  referenceIds: z.array(z.string()).default([]),
  status: z.enum(["unverified", "needs-human-review", "verified", "rejected"]).default("unverified"),
  reviewer: z.string().optional(),
});

// ---------------------------------------------------------------- characters
export const CharacterCast = z.object({
  /** Character instance ID used inside this episode, e.g. "sunny". */
  id: z.string().min(1),
  /** Reusable character definition from the library. */
  characterId: AssetId,
  /** Optional design variant of the character (e.g. Sunny face review "A" | "B" | "C"). */
  variant: z.string().optional(),
  voiceKey: z.string().optional(),
});

export const CharacterKeyframe = z.object({
  frame: Frame,
  position: Vec3.optional(),
  /** Yaw in radians. */
  rotationY: z.number().optional(),
  easing: EasingName.default("easeInOut"),
});

export const AnimationClipRef = z.object({
  clip: AssetId, // e.g. "idle-breathing", "wave", "point"
  from: Frame,
  /** Start when this dialogue line starts (+ `offset` frames); follows real audio timing. */
  onLine: z.string().optional(),
  offset: z.number().int().default(0),
  /** Start after this dialogue line ENDS (+ offset). */
  afterLine: z.string().optional(),
  durationInFrames: z.number().int().positive(),
  /** Blend-in / blend-out length in frames. */
  blendFrames: z.number().int().nonnegative().default(8),
  weight: z.number().min(0).max(1).default(1),
  params: z.record(z.string(), z.unknown()).default({}),
});

export const CharacterTrack = z.object({
  castId: z.string(),
  keyframes: z.array(CharacterKeyframe).min(1),
  clips: z.array(AnimationClipRef).default([]),
  expression: z
    .array(z.object({ frame: Frame, onLine: z.string().optional(), afterLine: z.string().optional(), offset: z.number().int().default(0), expression: AssetId, easing: EasingName.default("easeInOut") }))
    .default([]),
  /** Blend a walk cycle automatically whenever the character moves (gait synced to distance). */
  autoWalk: z.boolean().default(true),
  /** Turn to face the direction of travel while moving (keyframe rotation applies when still). */
  faceMovement: z.boolean().default(false),
  /** Hand-held props attached to a joint for a time range (props stay separate assets). */
  props: z
    .array(
      z.object({
        prop: AssetId,
        joint: z.enum(["wristL", "wristR", "chest", "head"]).default("wristR"),
        from: Frame,
        durationInFrames: z.number().int().positive(),
        state: z.number().min(0).max(1).default(1),
      }),
    )
    .default([]),
  /** Look-at target: a world position, an environment anchor name, or another cast member's eyes. */
  lookAt: z
    .array(z.object({ frame: Frame, target: z.union([Vec3, z.string(), z.object({ castId: z.string() })]) }))
    .default([]),
});

// ------------------------------------------------------------------- cameras
export const CameraKeyframe = z.object({
  frame: Frame,
  position: Vec3,
  target: Vec3,
  fov: z.number().min(2).max(90).optional(),
  easing: EasingName.default("easeInOutCubic"),
});

/** A camera subject: a cast member (eye level), an environment anchor name, or a fixed point. */
export const CameraSubject = z.union([Vec3, z.string(), z.object({ castId: z.string() })]);

export const ShotParams = z
  .object({
    azimuth: z.number().optional(),
    relative: z.boolean().optional(),
    distance: z.number().positive().optional(),
    height: z.number().optional(),
    fov: z.number().min(2).max(90).optional(),
    push: z.number().min(-1).max(0.9).optional(),
    orbit: z.number().optional(),
    side: z.number().optional(),
    /** follow-path: environment cable route id; reverse = travel it end → start. */
    route: z.string().optional(),
    reverse: z.boolean().optional(),
    /** Camera moves (house-first presets): framing at the start / end of the shot (overrides the preset's). */
    start: z.object({ distance: z.number().positive().optional(), height: z.number().optional(), azimuth: z.number().optional(), fov: z.number().min(2).max(90).optional() }).optional(),
    end: z.object({ distance: z.number().positive().optional(), height: z.number().optional(), azimuth: z.number().optional(), fov: z.number().min(2).max(90).optional() }).optional(),
    /** Raise (+) or lower (−) the look target (m), e.g. keep the house above characters in a front view. */
    lookLift: z.number().optional(),
  })
  .default({});

/** One camera set-up; consecutive shots cut on their `from` frame. */
export const CameraShotSpec = z.object({
  from: Frame,
  /** Start this shot when a dialogue line starts (follows real audio timing); overrides `from`. */
  onLine: z.string().optional(),
  /** Frames after the line starts (with onLine). */
  offset: z.number().int().default(0),
  /** Start after this dialogue line ENDS (+ offset) instead of at its start. */
  afterLine: z.string().optional(),
  preset: AssetId,
  subject: CameraSubject.optional(),
  subject2: CameraSubject.optional(),
  params: ShotParams,
  /** false = no energy-flow labels during this shot (e.g. a character close-up). Default: shown. */
  labels: z.boolean().optional(),
});

export const CameraTrack = z.object({
  /** Library preset for the whole scene (optional). */
  preset: AssetId.optional(),
  subject: CameraSubject.optional(),
  subject2: CameraSubject.optional(),
  params: ShotParams,
  /** Subject-aware shot list with hard cuts (used when no keyframes are given). */
  shots: z.array(CameraShotSpec).default([]),
  /** Explicit keyframes override presets and shots. */
  keyframes: z.array(CameraKeyframe).default([]),
});

// --------------------------------------------------------- electrical states
/**
 * "restoring": utility power is back but the inverter has not reconnected yet (it checks the grid for a
 * configured delay); the system behaves as in an outage until it reconnects.
 */
export const GridStatus = z.enum(["connected", "outage", "restoring"]);
export const InverterType = z.enum(["none", "grid-tied", "hybrid"]);

/** Input description of the electrical system. Flows are DERIVED from this. */
export const ElectricalScenario = z.object({
  inverterType: InverterType,
  gridStatus: GridStatus,
  /** 0 = night/heavy cloud, 1 = strong clear-sky irradiance on the array. */
  solarIrradiance: z.number().min(0).max(1),
  /** PV array rated (peak) power in kW. Illustrative unless referenced. */
  pvRatedKw: z.number().nonnegative().default(5),
  /** Inverter continuous AC output limit in kW (power, not energy). */
  inverterRatedKw: z.number().nonnegative().default(5),
  /**
   * Export limit at the grid connection point in kW (only when exportPermitted). Undefined = no limit beyond the
   * inverter; 0 behaves like zero export. Configured by the installer per the utility's conditions — never assumed.
   */
  exportLimitKw: z.number().nonnegative().optional(),
  /** Household demand right now, in kW. */
  householdLoadKw: z.number().nonnegative().default(2),
  /** Demand of loads wired to the backup (essential-load) circuit, in kW. */
  backupLoadKw: z.number().nonnegative().default(0.8),
  battery: z
    .object({
      present: z.boolean().default(false),
      /** Nominal capacity in kWh (energy, not power). SOC is a fraction of this. */
      capacityKwh: z.number().nonnegative().default(10),
      /** State of charge 0–1 (in clocked scenes: the scene's starting SOC; later SOC is simulated). */
      stateOfCharge: z.number().min(0).max(1).default(0.8),
      /** Max charge/discharge power in kW (fallback for the two limits below). */
      maxPowerKw: z.number().nonnegative().default(5),
      /** Separate power limits in kW (default: maxPowerKw). */
      maxChargeKw: z.number().nonnegative().optional(),
      maxDischargeKw: z.number().nonnegative().optional(),
      /** Configured minimum reserve (0–1): no discharge at or below it while the grid is available. */
      minSoc: z.number().min(0).max(1).default(0.2),
      /** Configured maximum SOC (0–1): no charging at or above it. */
      maxSoc: z.number().min(0).max(1).default(1),
      /** One-way efficiencies used for stored energy (kWh); kW figures are AC-equivalent. */
      chargeEfficiency: z.number().gt(0).max(1).default(0.95),
      dischargeEfficiency: z.number().gt(0).max(1).default(0.95),
      /**
       * Operating mode (simplified, brand-neutral). "self-use": PV → loads → battery → grid; the battery
       * covers shortfalls down to minSoc. "charge-only": the battery stores surplus but does not discharge.
       */
      mode: z.enum(["self-use", "charge-only"]).default("self-use"),
    })
    .default({ present: false, capacityKwh: 10, stateOfCharge: 0.8, maxPowerKw: 5, minSoc: 0.2, maxSoc: 1, chargeEfficiency: 0.95, dischargeEfficiency: 0.95, mode: "self-use" }),
  /**
   * Backup operation requires compatible equipment, a configured backup
   * (EPS) output, automatic isolation from the grid and supported loads.
   * All three must be true for the engine to show backup power.
   */
  backup: z
    .object({
      backupOutputConfigured: z.boolean().default(false),
      gridIsolationDevice: z.boolean().default(false),
      loadsOnBackupCircuit: z.boolean().default(false),
      /** Configured backup (EPS) output limit in kW; default = inverterRatedKw. Separate from the battery's power limit. */
      maxOutputKw: z.number().nonnegative().optional(),
      /** Battery SOC (0–1) at which backup discharge stops; default = the legacy 5 % "depleted" threshold. */
      reserveSoc: z.number().min(0).max(1).optional(),
      /** "essential": only the backup circuit (backupLoadKw) is supplied. "whole-house": every household circuit (householdLoadKw). */
      wiring: z.enum(["essential", "whole-house"]).optional(),
      /** Whether PV alone may supply the backup output without battery support (model-specific). Default true (legacy). */
      pvWithoutBattery: z.boolean().optional(),
      /**
       * Overload protection: the backup output stops when demand exceeds the limit. After demand falls back within the
       * limit it restores after this many FRAMES (illustrative presentation delay; real recovery depends on the model).
       * 0 / unset = restores at once (legacy). Resolved per scene by resolveOverloadRecovery().
       */
      overloadRecoveryFrames: z.number().int().nonnegative().optional(),
      /** Latched overload state (written by resolveOverloadRecovery; may also be authored). */
      tripped: z.boolean().optional(),
    })
    .default({ backupOutputConfigured: false, gridIsolationDevice: false, loadsOnBackupCircuit: false }),
  /** Whether export is permitted/configured for this example. */
  exportPermitted: z.boolean().default(false),
  inverterFault: z.boolean().default(false),
  /**
   * With gridStatus "restoring" in a clocked scene: story minutes the inverter checks the grid before it reconnects
   * (illustrative example; real delays depend on equipment settings and utility requirements). Resolved by
   * resolveGridReconnect(), which inserts the reconnection keyframe.
   */
  reconnectDelayMinutes: z.number().nonnegative().optional(),
  /**
   * Module-level PV array (EP008, optional): when set, the PV power available to the rules engine comes from the
   * simplified module model (src/engine/energy-flow/pv-array.ts — shading, bypass diodes, MPPT, string / optimizer /
   * microinverter architecture, conversion efficiency) instead of pvRatedKw × solarIrradiance. Illustrative only.
   */
  pvArray: z
    .object({
      architecture: z.enum(["string", "optimizer", "micro"]),
      modules: z.number().int().positive(),
      moduleRatedW: z.number().positive(),
      subStrings: z.number().int().positive().optional(),
      shading: z.record(z.string(), z.union([z.number().min(0).max(1), z.array(z.number().min(0).max(1))])).optional(),
      diffuseFraction: z.number().min(0).max(1).optional(),
      cellTempC: z.number().optional(),
      tempCoeff: z.number().optional(),
      mpptInputs: z.array(z.array(z.number().int().nonnegative())).optional(),
      units: z.array(z.array(z.number().int().nonnegative())).optional(),
      unitRatedW: z.number().positive().optional(),
      efficiency: z.number().gt(0).max(1).optional(),
      optimizerEfficiency: z.number().gt(0).max(1).optional(),
    })
    .optional(),
});
export type ElectricalScenario = z.infer<typeof ElectricalScenario>;
/** Partial scenario applied on top of a keyframe's scenario for one named system (no defaults are filled in). */
export const ElectricalScenarioPatch = ElectricalScenario.partial();

export const ElectricalStateKeyframe = z.object({
  frame: Frame,
  ...LineAnchor,
  scenario: ElectricalScenario,
  /** Frames over which visual intensity cross-fades to the new state. */
  transitionFrames: z.number().int().nonnegative().default(10),
  /**
   * Transfer to backup (grid-connected → isolated backup): frames during which the backup output is NOT yet
   * energised after the grid connection opened, shown as a short dark gap with a brief flicker. No switch-over
   * time is implied (it varies by equipment). 0 / unset = no gap (legacy).
   */
  transferFrames: z.number().int().nonnegative().optional(),
  /**
   * Named sub-systems sharing this keyframe's conditions (EP008 twin houses): each patch overrides the scenario for
   * that system only. Environments whose cable ids start with "<system>/" draw that system's derived flows.
   */
  systems: z.record(z.string(), ElectricalScenarioPatch).optional(),
});

// ----------------------------------------------------------------- dialogue
/** Resolved audio for a dialogue line (written by the audio pipeline; never hand-edited). */
export const DialogueAudio = z.object({
  source: z.enum(["elevenlabs", "imported", "mock"]),
  /** Path under public/ (served with staticFile). */
  file: z.string().optional(),
  cacheKey: z.string().optional(),
  voiceKey: z.string().optional(),
  /** Real audio duration in milliseconds. */
  durationMs: z.number().positive().optional(),
  /** Static per-character level balance (dB, ≤ 0): one gain for all of a character's lines. */
  gainDb: z.number().max(0).optional(),
  /** Loudness envelope 0–1 sampled at envelopeHz (drives lip sync). */
  envelopeHz: z.number().positive().optional(),
  envelope: z.array(z.number().min(0).max(1)).optional(),
  /** Character timings (ms) of the SPOKEN text (ElevenLabs alignment, or estimated for mock). */
  alignment: z.object({ chars: z.array(z.string()), startMs: z.array(z.number()), endMs: z.array(z.number()) }).optional(),
});

export const DialogueLine = z.object({
  id: z.string().min(1),
  castId: z.string().optional(), // undefined = narrator
  /** What the audience reads (Thai subtitles). */
  text: z.string().min(1),
  /** What the voice says, if different (e.g. "กิโลวัตต์" for "kW"). Default: text with unit normalisation. */
  speak: z.string().min(1).optional(),
  /** Start frame relative to the scene. Real speech timing may push a line later, never shorten it. */
  from: Frame,
  /** Filled from the real audio duration by the audio pipeline. */
  durationInFrames: z.number().int().positive().optional(),
  audio: DialogueAudio.optional(),
  /** Show this line as a subtitle. */
  subtitle: z.boolean().default(true),
  /** Lip sync + subtle talking head motion for the speaking cast member. */
  lipSync: z.boolean().default(true),
  delivery: z
    .object({
      speed: z.number().min(0.7).max(1.2).default(1),
      style: z.string().optional(),
      /** ElevenLabs voice settings (0–1). */
      stability: z.number().min(0).max(1).optional(),
      similarity: z.number().min(0).max(1).optional(),
      styleExaggeration: z.number().min(0).max(1).optional(),
    })
    .optional(),
});

/** Music / SFX / ambience. Either a sound-library asset ID or a file under public/. */
export const AudioCue = z
  .object({
    id: z.string(),
    kind: z.enum(["music", "sfx", "ambience"]),
    /** Sound-library ID (src/engine/audio/library.ts). */
    asset: AssetId.optional(),
    /** Or a file path under public/ — original or properly licensed audio only. */
    file: z.string().optional(),
    from: Frame,
    durationInFrames: z.number().int().positive().optional(),
    volume: z.number().min(0).max(1).default(0.6),
    fadeInFrames: z.number().int().nonnegative().default(0),
    fadeOutFrames: z.number().int().nonnegative().default(0),
    loop: z.boolean().optional(),
    duckUnderDialogue: z.boolean().default(true),
    ...LineAnchor,
  })
  .refine((c) => (c.asset ? 1 : 0) + (c.file ? 1 : 0) === 1, { message: "audio cue needs exactly one of `asset` or `file`" });

/** Dialogue/music mix. Music never competes with speech. */
export const AudioMix = z
  .object({
    dialogueVolume: z.number().min(0).max(1).default(1),
    /** Gain applied to ducked cues while someone speaks (0.25 ≈ -12 dB). */
    duckTo: z.number().min(0).max(1).default(0.25),
    duckRampFrames: z.number().int().nonnegative().default(8),
  })
  .default({ dialogueVolume: 1, duckTo: 0.25, duckRampFrames: 8 });

export const SubtitleSettings = z
  .object({
    enabled: z.boolean().default(true),
    /** Max visual characters per line (Thai combining marks don't count). */
    maxCharsPerLine: z.number().int().min(8).max(60).default(26),
    maxLines: z.number().int().min(1).max(3).default(2),
    /** Show the speaker's name above the line. */
    speakerNames: z.boolean().default(false),
  })
  .default({ enabled: true, maxCharsPerLine: 26, maxLines: 2, speakerNames: false });

export const EnergyBalanceRow = z.enum(["solar", "solarAvailable", "solarActual", "house", "grid", "gridImport", "gridExport", "curtailed", "battery", "batteryCharge", "batteryDischarge", "requested", "served", "unserved"]);
const Anchor = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);
export const OverlayItem = z.object({
  id: z.string(),
  kind: z.enum(["label", "title", "legend", "logo", "number", "cta", "arrow", "energy-balance", "battery-gauge", "clock-badge", "summary-cards", "grid-status", "backup-status", "backup-capacity", "power-cards", "load-groups", "runtime-card", "battery-scenarios", "energy-breakdown", "calc-steps", "power-meter", "energy-counter", "power-time-graph", "equal-energy", "bill-card", "pv-capacity", "grid-point", "priority-card", "compare-cards", "module-grid", "monitor-card", "world-tag", "day-profile", "sizing-compare", "use-bar", "savings-calc", "bill-compare", "payback-timeline", "payback-compare"]),
  text: z.string().optional(),
  /**
   * world-tag: label pinned to a 3D point of the scene (environment anchor name or [x, y, z]) and projected with
   * the scene camera every frame. `value` appends a number DERIVED from the electrical simulation.
   */
  world: z.union([Vec3, z.string()]).optional(),
  value: z.enum(["pvKw", "pvRatedKw", "pvAvailableKw", "pvActualKw", "pvCurtailedKw", "houseKw", "inverterKw", "gridKw", "gridPointKw", "batteryKw", "batterySoc"]).optional(),
  /** world-tag: screen offset of the label from its point (layout units, + = up). Default 70. */
  lift: z.number().optional(),
  from: Frame,
  ...LineAnchor,
  durationInFrames: z.number().int().positive(),
  /** End when this dialogue line starts (overrides durationInFrames once timing is known). */
  untilLine: z.string().optional(),
  /** End when this dialogue line ENDS (+ untilOffset). */
  untilAfterLine: z.string().optional(),
  untilOffset: z.number().int().default(0),
  /** Normalised safe-area position 0–1. */
  anchor: Anchor.default([0.5, 0.15]),
  style: AssetId.optional(),
  /** energy-balance: rows to show (values are DERIVED from the scene's electrical state). */
  rows: z.array(EnergyBalanceRow).optional(),
  /** summary-cards: short cards shown one after another (color = an energy-flow category key). */
  cards: z
    .array(z.object({ title: z.string(), text: z.string().default(""), color: z.enum(["solarDC", "utilityGridAC", "batteryDC", "inverterAC", "householdLoad", "inactive", "fault"]).optional() }))
    .optional(),
  /**
   * power-cards: appliance power cards that stack into a total (kW illustrative). `from` / `off` are frames
   * relative to the overlay start (or onLine anchors resolved by the builder). The TOTAL shown is the engine's
   * requested demand at that frame; tests check that the active cards add up to it.
   */
  items: z
    .array(
      z.object({
        label: z.string(),
        kw: z.number().nonnegative(),
        from: z.number().int().nonnegative().default(0),
        off: z.number().int().nonnegative().optional(),
        /** Line anchors for `from` / `off` (resolved to overlay-relative frames by resolveLineAnchors). */
        onLine: z.string().optional(),
        afterLine: z.string().optional(),
        offset: z.number().int().default(0),
        offOnLine: z.string().optional(),
        offAfterLine: z.string().optional(),
        offOffset: z.number().int().default(0),
      }),
    )
    .optional(),
  /** power-cards: show each appliance in watts ("W", e.g. small loads) or kW (default). The total stays in kW. */
  unit: z.enum(["kW", "W"]).optional(),
  /** power-cards: unit of the total row (default kW, one decimal). "W" shows the exact watt sum. */
  totalUnit: z.enum(["kW", "W"]).optional(),
  /**
   * calc-steps / energy-breakdown: steps revealed one after another. `from` is relative to the overlay start
   * (or a line anchor resolved by resolveLineAnchors). calc-steps shows `label` + `text`; energy-breakdown
   * uses the steps only as reveal times (capacity → reserve → losses → deliverable), its numbers are computed.
   */
  steps: z
    .array(
      z.object({
        label: z.string().default(""),
        text: z.string().default(""),
        emphasis: z.boolean().optional(),
        from: z.number().int().nonnegative().default(0),
        onLine: z.string().optional(),
        afterLine: z.string().optional(),
        offset: z.number().int().default(0),
      }),
    )
    .optional(),
  /**
   * battery-scenarios: independent batteries discharging at a constant load on one synchronized story clock
   * (runtime countdown, reserve marker; "over limit" when the load exceeds the output). Missing battery values
   * come from the scene's battery / backup settings at the overlay start. Numbers via estimateRuntime().
   */
  scenarios: z
    .array(
      z.object({
        label: z.string(),
        sublabel: z.string().optional(),
        loadKw: z.number().nonnegative(),
        capacityKwh: z.number().positive().optional(),
        startSoc: z.number().min(0).max(1).optional(),
        reserveSoc: z.number().min(0).max(1).optional(),
        dischargeEfficiency: z.number().min(0).max(1).optional(),
        maxOutputKw: z.number().positive().optional(),
      }),
    )
    .optional(),
  /** battery-scenarios: the shared story clock runs from 0 to `hours` over `frames`, starting at `from` (relative) or a line. */
  countdown: z
    .object({
      hours: z.number().positive(),
      frames: z.number().int().positive(),
      from: z.number().int().nonnegative().default(0),
      onLine: z.string().optional(),
      afterLine: z.string().optional(),
      offset: z.number().int().default(0),
    })
    .optional(),
  /**
   * power-meter / energy-counter / power-time-graph / equal-energy: power profiles over SIMULATED hours (segments of
   * constant or interval-average kW). Energy is computed (Σ P × Δt) on the overlay `countdown` clock, never typed.
   */
  profiles: z
    .array(
      z.object({
        label: z.string().default(""),
        sublabel: z.string().optional(),
        segments: z.array(z.object({ kw: z.number().nonnegative(), hours: z.number().positive() })).min(1),
      }),
    )
    .optional(),
  /** Simulated clock start ("HH:MM") shown with the elapsed simulated time. */
  clockStart: z.string().regex(/^\d{1,2}:\d{2}$/).optional(),
  /** power-meter / graphs: top of the kW scale (default from the data). */
  maxKw: z.number().positive().optional(),
  /** Energy-flow category colour for the overlay's marks (tokens only). */
  color: z.enum(["solarDC", "utilityGridAC", "batteryDC", "inverterAC", "householdLoad", "inactive", "fault"]).optional(),
  /** bill-card: illustrative bill (ASSUMED rate, never an official tariff); numbers computed. */
  /**
   * compare-cards: 2–3 side-by-side configurations; every number on a card is DERIVED from its scenario by the rules
   * engine (never typed). `note` is a short Thai caption under the card's title.
   */
  cases: z.array(z.object({ label: z.string(), note: z.string().optional(), scenario: ElectricalScenario })).min(1).max(3).optional(),
  /** module-grid / monitor-card / world-tag: read this sub-system of the keyframes (`systems`), e.g. "a" or "b". */
  system: z.string().optional(),
  /** module-grid / monitor-card: tiles per row (default 5). */
  columns: z.number().int().positive().optional(),
  bill: z.object({ kw: z.number().nonnegative(), hoursPerDay: z.number().min(0).max(24), days: z.number().int().positive(), rate: z.number().nonnegative() }).optional(),
  /** bill-card: footnote text (defaults to the tiered-rate / Ft / service / VAT disclaimer). */
  footnote: z.string().optional(),
  /** energy-breakdown: battery values (defaults from the scene's battery / backup settings). */
  battery: z
    .object({
      capacityKwh: z.number().positive().optional(),
      startSoc: z.number().min(0).max(1).optional(),
      reserveSoc: z.number().min(0).max(1).optional(),
      dischargeEfficiency: z.number().min(0).max(1).optional(),
    })
    .optional(),
  /** load-groups: appliances on the backup (essential) circuit vs the other circuits; status from the engine. */
  groups: z.object({ essential: z.array(z.string()), other: z.array(z.string()) }).optional(),
  /** load-groups: stack the two groups vertically (narrow panel, e.g. beside a 16:9 cutaway). */
  stacked: z.boolean().optional(),
  /**
   * day-profile / sizing-compare (EP009, generic): a 24-hour illustrative solar day, COMPUTED by
   * src/engine/energy-flow/sizing.ts (simulateDay: direct = min(PV, load) per 15 min, export limit, curtailment kept
   * apart). day-profile draws one house (PV curve, load, shaded direct use) with an optional simulated-clock cursor
   * (`countdown` + `clockStart`); sizing-compare runs `cases` (array sizes) under the same load and sun.
   */
  sizing: z
    .object({
      arrayKwp: z.number().nonnegative().default(0),
      /** Net specific yield, kWh per kWp per day (Method A; losses already included). */
      netYield: z.number().positive(),
      dayKwh: z.number().nonnegative().default(0),
      nightKwh: z.number().nonnegative().default(0),
      shape: z.enum(["dayHeavy", "nightHeavy"]).default("dayHeavy"),
      /** Export allowed at the grid point (kW): omitted = no limit, 0 = zero export. */
      exportLimitKw: z.number().nonnegative().optional(),
      /** day-profile: draw the household load (false = solar curve only, e.g. "5 kWp ≠ 5 kW all day"). */
      showLoad: z.boolean().default(true),
      cases: z.array(z.object({ label: z.string(), arrayKwp: z.number().nonnegative() })).max(4).optional(),
    })
    .optional(),
  /**
   * use-bar / savings-calc / bill-compare / payback-timeline / payback-compare (EP010, generic): illustrative solar
   * savings COMPUTED by src/engine/energy-flow/finance.ts (Mode A: used = available × utilisation; gross = used ×
   * days × avoided rate (+ paid export, default 0); net = gross − maintenance; payback = investment ÷ net, only when
   * net > 0). Nothing but labels is typed by hand. savings-calc shows `financeRows` in order, revealed by `steps`
   * (index-aligned reveal times); payback-timeline sweeps years with `countdown` (hours = years); payback-compare
   * runs `cases` (utilisation levels) under the same system, cost and sun.
   */
  finance: z
    .object({
      solarKwhPerDay: z.number().nonnegative(),
      utilisation: z.number().min(0).max(1),
      avoidedRate: z.number().nonnegative(),
      investment: z.number().nonnegative(),
      maintenancePerYear: z.number().nonnegative().default(0),
      eligibleExportKwhPerDay: z.number().nonnegative().optional(),
      exportRate: z.number().nonnegative().optional(),
      /** bill-compare: household use per month (kWh) and days per month for the solar offset. */
      monthlyKwh: z.number().nonnegative().optional(),
      daysPerMonth: z.number().int().positive().default(30),
      /** payback-timeline: years on the axis. */
      years: z.number().int().min(1).max(50).default(25),
      cases: z.array(z.object({ label: z.string(), utilisation: z.number().min(0).max(1), note: z.string().optional() })).max(4).optional(),
    })
    .optional(),
  financeRows: z.array(z.enum(["available", "used", "daily", "annualKwh", "annual", "monthly", "maintenance", "net", "payback"])).optional(),
  /** Per-aspect layout (e.g. a different anchor in 16:9); unlisted aspects use `anchor`. */
  layouts: z.record(z.string(), z.object({ anchor: Anchor.optional(), hidden: z.boolean().optional(), stacked: z.boolean().optional() })).optional(),
});

// -------------------------------------------------------------------- scenes
export const Scene = z.object({
  id: z.string().min(1),
  title: z.string().optional(),
  description: z.string().optional(),
  durationInFrames: z.number().int().positive(),
  /** Minimum duration; real speech timing may extend a scene, never shrink speech. */
  /** Frames kept after the last line ends when speech extends the scene (default DIALOGUE_TAIL_FRAMES). */
  tailFrames: z.number().int().nonnegative().optional(),
  environment: z.object({
    id: AssetId,
    variant: z.string().optional(),
    options: z.record(z.string(), z.unknown()).default({}),
    /**
     * Animated environment state (e.g. power, lights, tv, ac — 0…1). Values
     * cross-fade over transitionFrames. Unlisted keys keep their defaults.
     */
    states: z
      .array(z.object({ frame: Frame, ...LineAnchor, values: z.record(z.string(), z.number()), transitionFrames: z.number().int().nonnegative().default(6) }))
      .default([]),
  }),
  lighting: z.object({
    preset: AssetId,
    overrides: z.record(z.string(), z.unknown()).default({}),
    /** Blend to other lighting presets over time (e.g. evening → power-outage). */
    transitions: z.array(z.object({ frame: Frame, ...LineAnchor, preset: AssetId, transitionFrames: z.number().int().nonnegative().default(15) })).default([]),
  }),
  camera: CameraTrack,
  characters: z.array(CharacterTrack).default([]),
  electrical: z.array(ElectricalStateKeyframe).default([]),
  dialogue: z.array(DialogueLine).default([]),
  audio: z.array(AudioCue).default([]),
  overlays: z.array(OverlayItem).default([]),
  transitionIn: z
    .object({ type: z.enum(["cut", "fade", "dip-to-navy"]), durationInFrames: z.number().int().nonnegative() })
    .default({ type: "cut", durationInFrames: 0 }),
  claimIds: z.array(z.string()).default([]),
  /**
   * Simulated story clock ("HH:MM" at frames, linear in between, held outside). Scenes compress hours
   * into seconds; with a clock and a battery, SOC is simulated from power × elapsed story time ×
   * efficiency (src/engine/energy-flow/soc.ts). Also drives the clock-badge overlay.
   */
  clock: z
    .array(z.object({ frame: Frame.default(0), ...LineAnchor, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }))
    .default([]),
  /** DERIVED at render time from `clock` + battery (never authored): SOC 0–1 per frame. */
  socTrack: z.array(z.number()).optional(),
  /** Per-aspect overrides (e.g. a landscape camera for "16:9"); the scene is otherwise shared. */
  formats: z
    .record(
      z.string(),
      z.object({
        camera: CameraTrack.optional(),
        /** Per-aspect energy-flow label positions (world points, by link id); merged over energyFlow.labelAnchors. */
        labelAnchors: z.record(z.string(), Vec3).optional(),
      }),
    )
    .optional(),
  /**
   * Energy-flow presentation. The approved travelling-pulse style
   * (docs/energy-flow-standard.md) applies to every scene with electrical data.
   */
  energyFlow: z
    .object({
      /** Deprecated: "legacy" (Phase 1–3 particles) is migrated to the approved style. */
      style: z.enum(["legacy", "standard"]).transform(() => "standard" as const).default("standard"),
      /** Deprecated (particle density was removed in V3); accepted and ignored. */
      referenceKw: z.number().positive().optional(),
      /** Thai flow labels with kW (educational scenes). */
      labels: z.boolean().default(false),
      /** Colour legend panel. */
      legend: z.boolean().default(false),
      /** Link or route IDs to hide (e.g. "grid", "load:house:tv"). */
      hidden: z.array(z.string()).default([]),
      /** Uniform line-thickness multiplier for wide shots (never tied to power). */
      pathScale: z.number().min(0.5).max(4).default(1),
      /** Pulse travel time source → destination, seconds (approved range 0.8–1.5; default 1.2). */
      pulseSeconds: z.number().min(0.8).max(1.5).optional(),
      /**
       * Per-link label wording for this scene (e.g. "pv-inverter": "ไฟฟ้ากระแสตรง DC").
       * Additive: the approved standard labels are used for every link not listed; kW is still appended.
       */
      labelText: z.record(z.string(), z.string()).optional(),
      /**
       * Per-link label positions for this scene (world points), over the environment's
       * flowLabelAnchors — e.g. to keep a label on the visible part of its cable. The label
       * then sits on the cable (no leader line).
       */
      labelAnchors: z.record(z.string(), Vec3).optional(),
    })
    .default({ style: "standard", labels: false, legend: false, hidden: [], pathScale: 1 }),
});
export type Scene = z.infer<typeof Scene>;

// ------------------------------------------------------------------- episode
export const Episode = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1),
    topic: z.string().optional(),
    language: z.string().default("th"),
    aspectRatio: AspectRatio.default("9:16"),
    /** Further aspect ratios this episode is laid out for (rendered with scene `formats` overrides). */
    formats: z.array(AspectRatio).default([]),
    fps: z.number().int().min(24).max(60).default(30),
    cast: z.array(CharacterCast).default([]),
    scenes: z.array(Scene).min(1),
    branding: z
      .object({
        showLogo: z.boolean().default(true),
        closingText: z.string().optional(),
      })
      .default({ showLogo: true }),
    /** Episode-wide music beds / ambience (frames are episode-global). */
    audio: z.array(AudioCue).default([]),
    audioMix: AudioMix,
    subtitles: SubtitleSettings,
    technicalClaims: z.array(TechnicalClaim).default([]),
    references: z.array(TechnicalReference).default([]),
    approval: z
      .object({
        status: ApprovalStatus.default("draft"),
        history: z
          .array(z.object({ status: ApprovalStatus, by: z.string(), at: z.string(), note: z.string().optional() }))
          .default([]),
      })
      .default({ status: "draft", history: [] }),
  })
  .superRefine((ep, ctx) => {
    const castIds = new Set(ep.cast.map((c) => c.id));
    const claimIds = new Set(ep.technicalClaims.map((c) => c.id));
    const refIds = new Set(ep.references.map((r) => r.id));
    ep.scenes.forEach((scene, si) => {
      scene.characters.forEach((t, ti) => {
        if (!castIds.has(t.castId))
          ctx.addIssue({ code: "custom", path: ["scenes", si, "characters", ti, "castId"], message: `unknown cast "${t.castId}"` });
      });
      scene.dialogue.forEach((d, di) => {
        if (d.castId && !castIds.has(d.castId))
          ctx.addIssue({ code: "custom", path: ["scenes", si, "dialogue", di, "castId"], message: `unknown cast "${d.castId}"` });
      });
      scene.claimIds.forEach((id, ci) => {
        if (!claimIds.has(id))
          ctx.addIssue({ code: "custom", path: ["scenes", si, "claimIds", ci], message: `unknown claim "${id}"` });
      });
    });
    ep.technicalClaims.forEach((c, ci) =>
      c.referenceIds.forEach((r) => {
        if (!refIds.has(r))
          ctx.addIssue({ code: "custom", path: ["technicalClaims", ci], message: `unknown reference "${r}"` });
      }),
    );
    // An episode can only be approved (or rendered/published as approved) once a human verified every claim.
    if (["approved", "published"].includes(ep.approval.status)) {
      ep.technicalClaims.forEach((c, ci) => {
        if (c.status !== "verified" || !c.reviewer)
          ctx.addIssue({ code: "custom", path: ["technicalClaims", ci, "status"], message: `claim "${c.id}" must be verified by a named human reviewer before the episode is ${ep.approval.status}` });
      });
      if (!ep.approval.history.some((h) => h.status === "approved"))
        ctx.addIssue({ code: "custom", path: ["approval", "history"], message: "an approved episode needs an approval history entry (who, when)" });
    }
    const sceneIds = ep.scenes.map((s) => s.id);
    if (new Set(sceneIds).size !== sceneIds.length)
      ctx.addIssue({ code: "custom", path: ["scenes"], message: "scene IDs must be unique" });
  });

export type Episode = z.infer<typeof Episode>;
export type EpisodeInput = z.input<typeof Episode>;

export const parseEpisode = (data: unknown): Episode => Episode.parse(data);

/**
 * Overlap (frames) between scene i and the previous scene. Only crossfades
 * ("fade") overlap; cuts and dips to navy are sequential.
 */
export const sceneOverlap = (ep: Pick<Episode, "scenes">, i: number): number => {
  if (i === 0) return 0;
  const t = ep.scenes[i]!.transitionIn;
  if (t.type !== "fade") return 0;
  return Math.min(t.durationInFrames, ep.scenes[i]!.durationInFrames, ep.scenes[i - 1]!.durationInFrames);
};

/** Scene start frames in the episode timeline (crossfades overlap the previous scene). */
export const sceneStartFrames = (ep: Pick<Episode, "scenes">): number[] => {
  let t = 0;
  return ep.scenes.map((s, i) => {
    const start = t - sceneOverlap(ep, i);
    t = start + s.durationInFrames;
    return start;
  });
};

/** Total duration: end of the last scene, accounting for crossfade overlaps. */
export const episodeDurationInFrames = (ep: Pick<Episode, "scenes">): number => {
  const starts = sceneStartFrames(ep);
  return ep.scenes.length ? starts[starts.length - 1]! + ep.scenes[ep.scenes.length - 1]!.durationInFrames : 0;
};
