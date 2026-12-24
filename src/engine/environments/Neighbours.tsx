/**
 * Neighbouring houses (EP004, reusable): simple low-poly Thai suburban houses for street context. Their window
 * light follows the UTILITY supply (`windowLight` 0–1: the scene passes the lighting's interior glow while the
 * grid is available, 0 during an outage), so a blackout darkens the whole street while a backup-equipped home
 * keeps selected rooms lit. Generic shapes and colours, no real buildings.
 */
import { RoundedBox } from "@react-three/drei";
import type { Vec3 } from "../../schemas/episode";
import { rand } from "../animation/core";
import { Shrub } from "./nature";

const WALLS = ["#E8E1D3", "#DCD6CB", "#EDE4D4", "#D9DED9"];
const ROOFS = ["#8A5A3C", "#6E6A66", "#9B6A4A", "#5F6B75"];

function Win({ position, w, h, light, seed }: { position: Vec3; w: number; h: number; light: number; seed: number }) {
  // deterministic: some rooms lit, some not, when power is available
  const lit = light * (rand(seed, 1) > 0.3 ? 1 : 0.15);
  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[w + 0.1, h + 0.1]} />
        <meshStandardMaterial color="#3A3D42" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={lit > 0.05 ? "#F2B467" : "#26313F"} emissive="#FFB867" emissiveIntensity={lit * 1.1} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function NeighbourHouse({ position, rotationY = 0, seed = 1, windowLight = 0, width = 8, storeys = 2 }: { position: Vec3; rotationY?: number; seed?: number; windowLight?: number; width?: number; storeys?: 1 | 2 }) {
  const wall = WALLS[Math.floor(rand(seed, 2) * WALLS.length)]!;
  const roof = ROOFS[Math.floor(rand(seed, 3) * ROOFS.length)]!;
  const depth = 7;
  const fh = 3;
  const H = fh * storeys;
  const cols = Math.max(2, Math.round(width / 2.4));
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[width, H, depth]} radius={0.05} smoothness={1} position={[0, H / 2 + 0.2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={wall} roughness={0.92} flatShading />
      </RoundedBox>
      {/* hipped roof (4-sided cone, flat-shaded) */}
      <mesh position={[0, H + 0.2 + 0.9, 0]} rotation={[0, Math.PI / 4, 0]} scale={[width / 1.25, 1, depth / 1.25]} castShadow>
        <coneGeometry args={[0.95, 1.8, 4, 1]} />
        <meshStandardMaterial color={roof} roughness={0.9} flatShading />
      </mesh>
      {Array.from({ length: storeys }, (_, f) =>
        Array.from({ length: cols }, (_, c) => (
          <Win key={`${f}-${c}`} position={[(c - (cols - 1) / 2) * (width / cols), 0.2 + f * fh + 1.55, depth / 2 + 0.01]} w={1.2} h={1.3} light={windowLight} seed={seed * 31 + f * 7 + c} />
        )),
      )}
      {/* low front fence + a shrub */}
      <mesh position={[0, 0.45, depth / 2 + 2.2]} castShadow>
        <boxGeometry args={[width + 1, 0.9, 0.18]} />
        <meshStandardMaterial color="#EAE6DE" roughness={0.95} flatShading />
      </mesh>
      <Shrub position={[width / 2 - 0.8, 0, depth / 2 + 1.2]} seed={seed + 70} scale={1.1} />
    </group>
  );
}

/** Default street layout around the modern solar house (front +Z, road at z ≈ 11.5). */
export const STREET_NEIGHBOURS: { position: Vec3; rotationY: number; width: number; storeys: 1 | 2 }[] = [
  { position: [-13.2, 0, 0], rotationY: 0, width: 8, storeys: 2 },
  { position: [-23.5, 0, -1], rotationY: 0, width: 8, storeys: 1 },
  { position: [18.6, 0, -0.5], rotationY: 0, width: 8, storeys: 2 },
  { position: [28.6, 0, 0], rotationY: 0, width: 8, storeys: 1 },
  { position: [-8, 0, 19], rotationY: Math.PI, width: 9, storeys: 2 },
  { position: [6, 0, 19.5], rotationY: Math.PI, width: 8, storeys: 1 },
  { position: [19, 0, 19], rotationY: Math.PI, width: 9, storeys: 2 },
];

export function Street({ windowLight }: { windowLight: number }) {
  return (
    <group>
      {STREET_NEIGHBOURS.map((n, i) => (
        <NeighbourHouse key={i} seed={i + 3} position={n.position} rotationY={n.rotationY} width={n.width} storeys={n.storeys} windowLight={windowLight} />
      ))}
    </group>
  );
}
