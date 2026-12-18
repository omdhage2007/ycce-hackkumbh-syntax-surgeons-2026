import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { TimePoint } from "../lib/simulation";

function healthColor(health: number) {
  if (health >= 80) return "#2dd4bf";
  if (health >= 60) return "#a3e635";
  if (health >= 40) return "#fbbf24";
  return "#f87171";
}

const MITOCHONDRIA: [number, number, number][] = [
  [1.15, 0.75, 0.4], [-1.25, 0.55, -0.3], [0.75, -1.05, 0.65],
  [-0.85, -0.95, 0.55], [1.35, -0.25, -0.55], [-0.35, 1.3, 0.5],
];
const LYSOSOMES: [number, number, number][] = [
  [0.55, 1.15, -0.6], [-1.45, -0.15, 0.35], [1.5, 0.35, 0.25],
  [-0.55, -1.35, -0.4], [0.15, -0.65, 1.35], [-1.1, 1.0, 0.75],
  [0.95, 1.25, -0.15], [-1.55, 0.75, -0.55],
];

function createCytoplasmParticles(): Float32Array {
  const positions = new Float32Array(420 * 3);
  let seed = 0x5f3759df;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const r = 1.9 * Math.cbrt(nextRand());
    const theta = nextRand() * Math.PI * 2;
    const phi = Math.acos(2 * nextRand() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  return positions;
}

const CYTOPLASM_PARTICLES = createCytoplasmParticles();

function Cell({ point, running }: { point: TimePoint; running: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const membrane = useRef<THREE.Mesh>(null!);
  const nucleus = useRef<THREE.Mesh>(null!);
  const color = healthColor(point.health);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const pulseSpeed = 1 + point.activation / 35;
    const pulse = 1 + Math.sin(t * pulseSpeed) * (0.018 + point.activation / 4000);
    group.current.rotation.y += delta * (running ? 0.22 : 0.07);
    group.current.rotation.x = Math.sin(t * 0.25) * 0.08;
    membrane.current.scale.setScalar(pulse);
    nucleus.current.scale.setScalar(1 + Math.sin(t * pulseSpeed * 0.7) * 0.035);
  });

  return (
    <group ref={group}>
      {/* Cell membrane */}
      <mesh ref={membrane}>
        <sphereGeometry args={[2.05, 64, 64]} />
        <meshPhysicalMaterial
          color={color}
          transparent
          opacity={0.16}
          roughness={0.15}
          metalness={0}
          clearcoat={0.7}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh scale={2.06}>
        <sphereGeometry args={[1, 36, 36]} />
        <meshBasicMaterial color={color} wireframe transparent opacity={0.055} />
      </mesh>

      {/* Nucleus */}
      <mesh ref={nucleus} position={[-0.25, 0.15, 0]}>
        <sphereGeometry args={[0.82, 48, 48]} />
        <meshStandardMaterial color="#0f766e" roughness={0.35} emissive="#134e4a" emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[-0.25, 0.15, 0.55]}>
        <sphereGeometry args={[0.34, 32, 32]} />
        <meshStandardMaterial color="#5eead4" roughness={0.25} emissive="#14b8a6" emissiveIntensity={0.35} />
      </mesh>

      {/* Mitochondria — glow tracks ATP */}
      {MITOCHONDRIA.map((pos, i) => (
        <mesh key={i} position={pos} rotation={[i * 0.7, i * 1.1, i * 0.45]}>
          <capsuleGeometry args={[0.16, 0.42, 6, 14]} />
          <meshStandardMaterial
            color="#fb923c"
            roughness={0.4}
            emissive="#ea580c"
            emissiveIntensity={0.15 + (point.atp / 100) * 0.75}
          />
        </mesh>
      ))}

      {/* Lysosomes */}
      {LYSOSOMES.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.17, 24, 24]} />
          <meshStandardMaterial color="#e879f9" roughness={0.3} emissive="#a21caf" emissiveIntensity={0.25} />
        </mesh>
      ))}

      {/* Cytoplasm particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[CYTOPLASM_PARTICLES, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#99f6e4" size={0.035} transparent opacity={0.55} />
      </points>
    </group>
  );
}

export default function CellScene({ point, running }: { point: TimePoint; running: boolean }) {
  return (
    <Canvas camera={{ position: [0, 0.4, 6.4], fov: 45 }} dpr={[1, 1.75]}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 5, 4]} intensity={1.6} />
      <pointLight position={[-4, -2, 3]} intensity={12} color="#14b8a6" />
      <Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.35}>
        <Cell point={point} running={running} />
      </Float>
      <OrbitControls enablePan={false} minDistance={4.2} maxDistance={9} />
    </Canvas>
  );
}
