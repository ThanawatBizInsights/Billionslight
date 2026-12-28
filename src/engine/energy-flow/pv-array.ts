/**
 * Module-level PV array model (EP008, generic): how much DC / AC power an array can deliver for a given
 * architecture when some modules are shaded. Pure and deterministic.
 *
 * SIMPLIFIED EDUCATIONAL MODEL — not a design tool, not a yield prediction, not wiring instructions:
 *  - Each module is split into `subStrings` cell groups (typically 3), each protected by a bypass diode.
 *  - A cell group's current capability is proportional to the irradiance it receives. Shade reduces the
 *    direct part; a diffuse share (default 20 %) still reaches shaded cells, so a shaded module still produces.
 *  - Normalised flat-top I-V: at a series current I, a cell group either contributes its full share of voltage
 *    (capability ≥ I) or is bypassed by its diode (≈ 0 V). Diode drops and the curve's knee are ignored.
 *  - MPPT = global: the tracker finds the best operating current of its series string (all local peaks tried).
 *  - Architectures: "string" (series strings on central-inverter MPPT inputs), "optimizer" (module-level MPPT on
 *    DC, then a central inverter), "micro" (microinverter units; each module input tracked separately; a unit may
 *    serve one or several modules and has its own AC limit).
 *  - Conversion efficiency is one illustrative number per architecture (default 0.97 for both inverter types);
 *    no product's efficiency is implied. Central-inverter clipping is applied by the rules engine (inverterRatedKw).
 * Real behaviour depends on the products, string design, temperature and shade geometry.
 */

export type ArrayArchitecture = "string" | "optimizer" | "micro";

export interface PvArrayInput {
  architecture: ArrayArchitecture;
  /** Number of identical modules. */
  modules: number;
  /** Module rating at STC (W). */
  moduleRatedW: number;
  /** Cell groups per module with a bypass diode each (default 3). */
  subStrings?: number;
  /**
   * Shade per module index: a fraction 0–1 of DIRECT light blocked, either for the whole module or per cell group
   * (array of length subStrings). Unlisted modules are unshaded.
   */
  shading?: Record<string, number | number[]>;
  /** Share of light that still reaches shaded cells (diffuse), default 0.2. */
  diffuseFraction?: number;
  /** Cell temperature (°C) and power temperature coefficient (/°C). Defaults 25 °C (STC) and −0.0035. */
  cellTempC?: number;
  tempCoeff?: number;
  /** string / optimizer: module indices per MPPT input (each input = one series string). Default: one string of all. */
  mpptInputs?: number[][];
  /** micro: module indices per microinverter unit (default: one module per unit). */
  units?: number[][];
  /** micro: AC limit per unit (W). Default: no limit below the DC input. */
  unitRatedW?: number;
  /** DC → AC conversion efficiency (default 0.97). */
  efficiency?: number;
  /** optimizer: DC–DC efficiency (default 0.99). */
  optimizerEfficiency?: number;
}

export interface ModuleResult {
  index: number;
  /** Power the module could give at its own best operating point (W, DC). */
  mppW: number;
  /** Power it actually delivers in this architecture (W, DC). */
  operatingW: number;
  /** Cell groups bypassed at the operating point. */
  bypassed: number;
  /** Mean irradiance factor received (0–1). */
  irradiance: number;
}

export interface GroupResult {
  /** "mppt-<n>" (string / optimizer input) or "unit-<n>" (microinverter). */
  id: string;
  modules: number[];
  dcW: number;
  acW: number;
  /** AC power lost to a unit limit (micro only). */
  clippedW: number;
}

export interface PvArrayResult {
  architecture: ArrayArchitecture;
  ratedKw: number;
  modules: ModuleResult[];
  groups: GroupResult[];
  /** Sum of every module's own maximum (W) — the reference for mismatch. */
  moduleMppSumW: number;
  /** DC delivered to the conversion stage (W). */
  dcW: number;
  /** AC available before any central-inverter clipping (W). */
  acW: number;
  /** DC lost because modules in one string cannot all run at their own best point (W). */
  mismatchW: number;
  /** AC lost to microinverter unit limits (W). */
  unitClippedW: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Irradiance factor (0–1) of every cell group of every module. */
export function cellGroupIrradiance(a: PvArrayInput, sun: number): number[][] {
  const n = a.subStrings ?? 3;
  const diffuse = a.diffuseFraction ?? 0.2;
  return Array.from({ length: a.modules }, (_, m) => {
    const s = a.shading?.[String(m)];
    return Array.from({ length: n }, (_, k) => {
      const shade = Math.min(1, Math.max(0, Array.isArray(s) ? s[k] ?? 0 : s ?? 0));
      return Math.max(0, sun) * (1 - shade * (1 - diffuse));
    });
  });
}

/**
 * Best operating point of a series string of cell groups (global MPPT over the stepped curve).
 * Returns the operating current (normalised) and the power in units of "one cell group at full current".
 */
export function seriesMpp(groups: number[]): { current: number; power: number } {
  let best = { current: 0, power: 0 };
  const candidates = [...new Set(groups.filter((g) => g > 0))].sort((x, y) => y - x);
  for (const I of candidates) {
    const active = groups.filter((g) => g >= I - 1e-12).length;
    const p = I * active;
    if (p > best.power + 1e-12) best = { current: I, power: p };
  }
  return best;
}

export function simulateArray(a: PvArrayInput, sun: number): PvArrayResult {
  const n = a.subStrings ?? 3;
  const cells = cellGroupIrradiance(a, sun);
  const tf = 1 + (a.tempCoeff ?? -0.0035) * ((a.cellTempC ?? 25) - 25);
  const wPerGroup = (a.moduleRatedW / n) * tf;
  const eff = a.efficiency ?? 0.97;
  const all = Array.from({ length: a.modules }, (_, i) => i);
  const moduleMpp = cells.map((g) => seriesMpp(g).power * wPerGroup);
  const modules: ModuleResult[] = cells.map((g, i) => ({
    index: i,
    mppW: r1(moduleMpp[i]!),
    operatingW: r1(moduleMpp[i]!),
    bypassed: g.length - g.filter((x) => x >= seriesMpp(g).current - 1e-12 && x > 0).length,
    irradiance: g.reduce((s, x) => s + x, 0) / g.length,
  }));
  const groups: GroupResult[] = [];

  if (a.architecture === "micro") {
    (a.units ?? all.map((i) => [i])).forEach((u, k) => {
      const dc = u.reduce((s, i) => s + moduleMpp[i]!, 0);
      const ac = dc * eff;
      const lim = a.unitRatedW ?? Infinity;
      groups.push({ id: `unit-${k + 1}`, modules: u, dcW: r1(dc), acW: r1(Math.min(ac, lim)), clippedW: r1(Math.max(0, ac - lim)) });
    });
  } else if (a.architecture === "optimizer") {
    const oe = a.optimizerEfficiency ?? 0.99;
    (a.mpptInputs ?? [all]).forEach((u, k) => {
      const dc = u.reduce((s, i) => s + moduleMpp[i]!, 0) * oe;
      groups.push({ id: `mppt-${k + 1}`, modules: u, dcW: r1(dc), acW: r1(dc * eff), clippedW: 0 });
    });
  } else {
    (a.mpptInputs ?? [all]).forEach((u, k) => {
      const mpp = seriesMpp(u.flatMap((i) => cells[i]!));
      let dc = 0;
      for (const i of u) {
        const active = cells[i]!.filter((x) => x >= mpp.current - 1e-12 && x > 0).length;
        const w = mpp.current * active * wPerGroup;
        modules[i] = { ...modules[i]!, operatingW: r1(w), bypassed: n - active };
        dc += w;
      }
      groups.push({ id: `mppt-${k + 1}`, modules: u, dcW: r1(dc), acW: r1(dc * eff), clippedW: 0 });
    });
  }

  const moduleMppSumW = moduleMpp.reduce((s, x) => s + x, 0);
  const dcW = groups.reduce((s, g) => s + g.dcW, 0);
  const strDc = a.architecture === "string" ? dcW : moduleMppSumW;
  return {
    architecture: a.architecture,
    ratedKw: (a.modules * a.moduleRatedW) / 1000,
    modules,
    groups,
    moduleMppSumW: r1(moduleMppSumW),
    dcW: r1(dcW),
    acW: r1(groups.reduce((s, g) => s + g.acW, 0)),
    mismatchW: r1(Math.max(0, moduleMppSumW - strDc)),
    unitClippedW: r1(groups.reduce((s, g) => s + g.clippedW, 0)),
  };
}

// ------------------------------------------------------------------ shadow → module shading
/** A soft shadow footprint on the roof plane (local roof coordinates, metres); depth = share of direct light blocked. */
export interface ShadowEllipse {
  x: number;
  z: number;
  rx: number;
  rz: number;
  depth?: number;
}

/** Shadow position along a straight path at progress t (0–1). */
export function shadowAt(path: { from: [number, number]; to: [number, number]; rx: number; rz: number; depth?: number }, t: number): ShadowEllipse {
  const k = Math.min(1, Math.max(0, t));
  return { x: path.from[0] + (path.to[0] - path.from[0]) * k, z: path.from[1] + (path.to[1] - path.from[1]) * k, rx: path.rx, rz: path.rz, depth: path.depth };
}

/**
 * Shade fraction of each cell group of each module covered by the shadow (sampled on a grid, deterministic).
 * Modules are given by their centre on the roof plane; cell groups are strips across the module width (x).
 * Returns only shaded modules, rounded to 0.05, ready for PvArrayInput.shading.
 */
export function shadeFromEllipse(
  centers: [number, number][],
  e: ShadowEllipse | null,
  o: { width?: number; depth?: number; subStrings?: number } = {},
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (!e || e.rx <= 0 || e.rz <= 0) return out;
  const w = o.width ?? 1.0;
  const d = o.depth ?? 1.52;
  const n = o.subStrings ?? 3;
  const depth = e.depth ?? 0.85;
  const SX = 4;
  const SZ = 8;
  centers.forEach(([cx, cz], m) => {
    const groups = Array.from({ length: n }, (_, k) => {
      let inside = 0;
      for (let i = 0; i < SX; i++)
        for (let j = 0; j < SZ; j++) {
          const px = cx - w / 2 + ((k + (i + 0.5) / SX) * w) / n;
          const pz = cz - d / 2 + ((j + 0.5) / SZ) * d;
          if (((px - e.x) / e.rx) ** 2 + ((pz - e.z) / e.rz) ** 2 <= 1) inside++;
        }
      return Math.round(((inside / (SX * SZ)) * depth) / 0.05) * 0.05;
    });
    if (groups.some((g) => g > 0)) out[String(m)] = groups.map((g) => Math.round(g * 100) / 100);
  });
  return out;
}
