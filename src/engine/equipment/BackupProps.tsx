/**
 * EP004 reusable low-poly props (owner D5, 2026-12-04): Wi-Fi router, electric water heater, standing fan and a
 * conceptual essential-load (backup) distribution board. Same style as Electrical.tsx: rounded matte housings,
 * small LEDs in the shared EQUIPMENT_INDICATOR_COLORS, no vendor branding. Driven only by props (no clock of
 * their own). The essential-load board is an educational representation, NOT a wiring diagram.
 */
import { RoundedBox } from "@react-three/drei";
import { EQUIPMENT_INDICATOR_COLORS } from "../../config/energy-flow";
import type { PlaceProps } from "./Electrical";

const Matte = ({ color, roughness = 0.75 }: { color: string; roughness?: number }) => <meshStandardMaterial color={color} roughness={roughness} metalness={0.05} flatShading />;
const Led = ({ on, color, r = 0.012, position }: { on: boolean; color: string; r?: number; position: [number, number, number] }) => (
  <mesh position={position}>
    <circleGeometry args={[r, 8]} />
    <meshBasicMaterial color={on ? color : EQUIPMENT_INDICATOR_COLORS.idle} toneMapped={false} />
  </mesh>
);

/** Wi-Fi router: low white box, two antennas, a row of status LEDs (white when powered). ≈ 0.26 × 0.05 × 0.17 m. */
export function WifiRouter({ on = 1, frame = 0, ...p }: PlaceProps & { on?: number; frame?: number }) {
  const lit = on > 0.5;
  // deterministic activity blink on the last LED
  const blink = lit && Math.floor(frame / 7) % 3 !== 0;
  return (
    <group position={p.position} rotation={p.rotation} scale={p.scale} visible={p.visible ?? true}>
      <RoundedBox args={[0.26, 0.05, 0.17]} radius={0.015} smoothness={2} position={[0, 0.025, 0]} castShadow receiveShadow>
        <Matte color="#F3F4F6" roughness={0.55} />
      </RoundedBox>
      {[-0.1, 0.1].map((x, i) => (
        <group key={x} position={[x, 0.05, -0.07]} rotation={[0, 0, (i ? -1 : 1) * 0.12]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.018, 0.14, 0.012]} />
            <Matte color="#E5E7EB" />
          </mesh>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Led key={i} on={i === 3 ? blink : lit} color={EQUIPMENT_INDICATOR_COLORS.appliance} r={0.006} position={[-0.06 + i * 0.04, 0.03, 0.0855]} />
      ))}
      {lit && <pointLight position={[0, 0.06, 0.12]} color="#FFFFFF" intensity={0.15 * on} distance={0.6} decay={2} />}
    </group>
  );
}

/** Electric (instant) water heater: slim wall unit with a pipe and shower hose; white status LED when heating. ≈ 0.22 × 0.34 m. */
export function WaterHeater({ on = 0, ...p }: PlaceProps & { on?: number }) {
  const lit = on > 0.5;
  return (
    <group position={p.position} rotation={p.rotation} scale={p.scale} visible={p.visible ?? true}>
      <RoundedBox args={[0.22, 0.34, 0.08]} radius={0.02} smoothness={2} castShadow receiveShadow>
        <Matte color="#F5F6F7" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.06, 0.042]}>
        <planeGeometry args={[0.12, 0.05]} />
        <meshBasicMaterial color={lit ? "#1E293B" : "#2A2F38"} toneMapped={false} />
      </mesh>
      <Led on={lit} color={EQUIPMENT_INDICATOR_COLORS.appliance} position={[0, 0.06, 0.043]} r={0.01} />
      <mesh position={[0, -0.06, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.01, 12]} />
        <Matte color="#CBD5E1" />
      </mesh>
      {/* outlet pipe + hose to a wall-mounted shower head */}
      <mesh position={[0, -0.24, 0.03]}>
        <cylinderGeometry args={[0.01, 0.01, 0.14, 6]} />
        <Matte color="#9CA3AF" />
      </mesh>
      <mesh position={[0.18, -0.32, 0.03]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.36, 6]} />
        <Matte color="#D1D5DB" />
      </mesh>
      <mesh position={[0.36, -0.2, 0.05]} rotation={[0.6, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.025, 0.12, 8]} />
        <Matte color="#E5E7EB" />
      </mesh>
    </group>
  );
}

/** Standing fan: round base, pole, guard ring and three blades; blades spin with `on` (frame-driven, deterministic). ≈ 1.2 m. */
export function StandFan({ on = 0, frame = 0, ...p }: PlaceProps & { on?: number; frame?: number }) {
  const angle = on > 0.02 ? (frame / 30) * 14 * on : 0.4;
  return (
    <group position={p.position} rotation={p.rotation} scale={p.scale} visible={p.visible ?? true}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.06, 12]} />
        <Matte color="#E8E6E1" />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 1.0, 6]} />
        <Matte color="#D9D6CF" />
      </mesh>
      <group position={[0, 1.08, 0]}>
        <RoundedBox args={[0.14, 0.14, 0.16]} radius={0.04} smoothness={2} position={[0, 0, -0.08]} castShadow>
          <Matte color="#EDEBE6" />
        </RoundedBox>
        <Led on={on > 0.5} color={EQUIPMENT_INDICATOR_COLORS.appliance} position={[0, -0.1, -0.03]} r={0.008} />
        {/* guard ring */}
        <mesh position={[0, 0, 0.04]}>
          <torusGeometry args={[0.24, 0.008, 4, 20]} />
          <Matte color="#CBD5E1" />
        </mesh>
        <group position={[0, 0, 0.03]} rotation={[0, 0, angle]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[0, 0, (i * 2 * Math.PI) / 3]} position={[0, 0, 0]}>
              <boxGeometry args={[0.07, 0.4, 0.008]} />
              <meshStandardMaterial color="#7FB3D5" roughness={0.6} transparent opacity={on > 0.5 ? 0.75 : 1} flatShading />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.03, 10]} />
            <Matte color="#EDEBE6" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Conceptual essential-load (backup) distribution board: a small grey board with a green "backup circuit" band,
 * four breakers and a cyan supply LED (inverter AC / backup supply colour) when the backup output is energised.
 * `label` shows a short Thai caption plate. ≈ 0.42 × 0.5 m.
 */
export function EssentialLoadBoard({ powered = false, doorOpen = 0.9, breakers = 4, ...p }: PlaceProps & { powered?: boolean; doorOpen?: number; breakers?: number }) {
  return (
    <group position={p.position} rotation={p.rotation} scale={p.scale} visible={p.visible ?? true}>
      <RoundedBox args={[0.42, 0.5, 0.11]} radius={0.015} smoothness={1} castShadow receiveShadow>
        <Matte color="#E9EBEE" />
      </RoundedBox>
      {/* green band: marks the board as the backup / essential-load board (educational marker) */}
      <mesh position={[0, 0.2, 0.056]}>
        <planeGeometry args={[0.38, 0.05]} />
        <meshBasicMaterial color={EQUIPMENT_INDICATOR_COLORS.battery} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.02, 0.056]}>
        <planeGeometry args={[0.34, 0.26]} />
        <Matte color="#2F3540" />
      </mesh>
      {Array.from({ length: breakers }, (_, i) => (
        <group key={i} position={[-0.12 + (i * 0.24) / Math.max(1, breakers - 1), -0.02, 0.07]}>
          <mesh>
            <boxGeometry args={[0.05, 0.11, 0.03]} />
            <Matte color="#F1F2F4" />
          </mesh>
          <mesh position={[0, powered ? 0.025 : -0.025, 0.018]}>
            <boxGeometry args={[0.02, 0.03, 0.012]} />
            <Matte color="#64748B" />
          </mesh>
        </group>
      ))}
      <Led on={powered} color={EQUIPMENT_INDICATOR_COLORS.inverterAC} position={[0.15, -0.19, 0.056]} r={0.016} />
      {/* hinged door, swung open */}
      <group position={[-0.21, 0, 0.06]} rotation={[0, -doorOpen * 1.9, 0]}>
        <mesh position={[0.21, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.48, 0.012]} />
          <Matte color="#DDE0E4" />
        </mesh>
      </group>
    </group>
  );
}
