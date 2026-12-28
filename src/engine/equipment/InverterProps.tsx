/**
 * EP008 (Stage 1 prototype, 2026-12-16): module-level inverter props for the String vs Microinverter comparison.
 * Generic and reusable — any roof that draws `SolarPanel`s can use `RoofPanel` instead to add a microinverter on the
 * rail beneath the module and (optionally) lift the module to reveal it. Illustrative shapes only: real
 * microinverters differ in size, mounting and in how many modules one unit serves (1, 2 or 4 depending on the model).
 * Simplified educational model — not an installation or wiring diagram.
 */
import { EQUIPMENT_INDICATOR_COLORS } from "../../config/energy-flow";
import { SolarPanel } from "./Solar";
import type { Vec3 } from "../../schemas/episode";

/** Small rail-mounted DC→AC unit; the LED shows inverter AC output (cyan) or idle (grey). */
export function Microinverter({ position, producing = true, scale = 1 }: { position?: Vec3; producing?: boolean; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.06, 0.24]} />
        <meshStandardMaterial color="#3B4250" roughness={0.75} flatShading />
      </mesh>
      {/* cooling ribs */}
      {[-0.1, -0.03, 0.04, 0.11].map((x) => (
        <mesh key={x} position={[x, 0.035, 0]}>
          <boxGeometry args={[0.025, 0.012, 0.22]} />
          <meshStandardMaterial color="#2A303B" roughness={0.8} flatShading />
        </mesh>
      ))}
      {/* status LED on the downhill face */}
      <mesh position={[0.12, 0, 0.122]}>
        <planeGeometry args={[0.045, 0.025]} />
        <meshBasicMaterial color={producing ? EQUIPMENT_INDICATOR_COLORS.inverterAC : EQUIPMENT_INDICATOR_COLORS.idle} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * One tilted roof module. `micro` adds a microinverter on the rail under the module; `lift` (radians, 0–1.2) swings
 * the module up about its high edge so the unit underneath becomes visible (underside reveal).
 */
export function RoofPanel({ position, tilt, generation, micro = false, lift = 0, producing = true }: {
  position: Vec3; tilt: number; generation: number; micro?: boolean; lift?: number; producing?: boolean;
}) {
  const half = 0.8; // half the module length (SolarPanel is 1.0 × 1.6 m)
  return (
    <group position={position} rotation={[tilt, 0, 0]}>
      {micro && <Microinverter position={[0, -0.12, 0.25]} producing={producing} />}
      {/* hinge on the high edge (local −z) */}
      <group position={[0, 0, -half]} rotation={[-lift, 0, 0]}>
        <SolarPanel position={[0, 0, half]} generation={generation} />
      </group>
    </group>
  );
}
