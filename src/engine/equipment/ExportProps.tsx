/**
 * Current-transformer (CT) clamp at the grid connection point (EP007, reusable, brand-neutral).
 * A split-core ring around the incoming cable with a small status window: blue (grid AC token) while power flows
 * through the connection point (import or export), grey when the reading is ~0 (zero export holding the balance).
 * Simplified educational prop — not an installation drawing.
 */
import { EQUIPMENT_INDICATOR_COLORS } from "../../config/energy-flow";
import type { Vec3 } from "../../schemas/episode";

export function CtClamp({ position, flowing, scale = 1 }: { position: Vec3; flowing: boolean; scale?: number }) {
  const led = flowing ? EQUIPMENT_INDICATOR_COLORS.grid : EQUIPMENT_INDICATOR_COLORS.idle;
  return (
    <group position={position} scale={scale}>
      {/* ring around a vertical cable */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.07, 0.035, 6, 12]} />
        <meshStandardMaterial color="#1F2937" roughness={0.8} flatShading />
      </mesh>
      {/* clamp body + status window facing the street (+z) */}
      <mesh position={[0, 0, 0.1]} castShadow>
        <boxGeometry args={[0.13, 0.11, 0.07]} />
        <meshStandardMaterial color="#1F2937" roughness={0.8} flatShading />
      </mesh>
      <mesh position={[0, 0.01, 0.137]}>
        <planeGeometry args={[0.07, 0.035]} />
        <meshBasicMaterial color={led} toneMapped={false} />
      </mesh>
    </group>
  );
}
