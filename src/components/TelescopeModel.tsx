import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TELESCOPE_BASE_POS, useExperienceStore } from '../store/useExperienceStore';

export function TelescopeModel() {
  const tubeGroupRef = useRef<THREE.Group>(null);
  const ringGlowRef = useRef<THREE.Mesh>(null);

  const nearTelescope = useExperienceStore((s) => s.nearTelescope);
  const phase = useExperienceStore((s) => s.phase);
  const telescopePanX = useExperienceStore((s) => s.telescopePanX);
  const telescopePanY = useExperienceStore((s) => s.telescopePanY);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (tubeGroupRef.current) {
      // Base elevation +24 deg pointing North (-Z, +Y), plus gentle pan in gaze state
      const targetPitch = 0.41 + telescopePanY * 0.08;
      const targetYaw = -telescopePanX * 0.12;
      tubeGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        tubeGroupRef.current.rotation.x,
        targetPitch,
        0.08,
      );
      tubeGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        tubeGroupRef.current.rotation.y,
        targetYaw,
        0.08,
      );
    }

    if (ringGlowRef.current) {
      const mat = ringGlowRef.current.material as THREE.MeshBasicMaterial;
      const showGlow = phase === 'explore';
      const baseOp = nearTelescope ? 0.55 + Math.sin(t * 4) * 0.2 : 0.18 + Math.sin(t * 2) * 0.08;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, showGlow ? baseOp : 0.0, 0.1);
      const sc = nearTelescope ? 1.05 + Math.sin(t * 4) * 0.05 : 1.0;
      ringGlowRef.current.scale.set(sc, sc, 1);
    }
  });

  const legSpread = 0.42;
  const legTilt = 0.25;
  const hiddenInOptical =
    phase === 'telescope_gaze' ||
    phase === 'constellation_reveal';

  return (
    <group position={TELESCOPE_BASE_POS} visible={!hiddenInOptical}>
      {/* Subtle floor interaction aura ring */}
      <mesh ref={ringGlowRef} position={[0, 0.02, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.02, 48]} />
        <meshBasicMaterial color="#ffd584" transparent opacity={0.2} side={THREE.DoubleSide} />
      </mesh>

      {/* Wooden & Brass Tripod Legs */}
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle, idx) => (
        <group key={idx} rotation={[0, angle, 0]}>
          <mesh position={[0, 0.62, legSpread * 0.52]} rotation={[-legTilt, 0, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.022, 1.32, 10]} />
            <meshStandardMaterial color="#4b2919" roughness={0.62} />
          </mesh>
          {/* Brass foot cap */}
          <mesh position={[0, 0.04, legSpread * 0.87]}>
            <cylinderGeometry args={[0.026, 0.018, 0.08, 8]} />
            <meshStandardMaterial color="#d4a253" metalness={0.82} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* Brass Tripod Crown & Yoke Mount */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.14, 0.12, 16]} />
        <meshStandardMaterial color="#c99545" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.36, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 0.18, 12]} />
        <meshStandardMaterial color="#b48034" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Brass Elevation Knob */}
      <mesh position={[0.11, 1.44, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.08, 12]} />
        <meshStandardMaterial color="#e0b263" metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Articulated Brass Optical Tube */}
      <group ref={tubeGroupRef} position={[0, 1.46, 0]} rotation={[0.41, 0, 0]}>
        {/* Main brass barrel (aligned along Z: -Z is front objective, +Z is eyepiece) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.105, 0.082, 0.92, 24]} />
          <meshStandardMaterial color="#d4a04e" metalness={0.86} roughness={0.24} />
        </mesh>

        {/* Objective lens dew shield (front -Z) */}
        <mesh position={[0, 0, -0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.125, 0.112, 0.24, 24]} />
          <meshStandardMaterial color="#e4b768" metalness={0.88} roughness={0.2} />
        </mesh>

        {/* Decorative dark bronze & gold rings */}
        {[-0.36, -0.08, 0.24].map((zOff, i) => (
          <mesh key={i} position={[0, 0, zOff]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.112 - i * 0.009, 0.112 - i * 0.009, 0.045, 24]} />
            <meshStandardMaterial color="#6e4b22" metalness={0.78} roughness={0.32} />
          </mesh>
        ))}

        {/* Coated glass objective lens */}
        <mesh position={[0, 0, -0.60]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.105, 0.105, 0.02, 24]} />
          <meshStandardMaterial
            color="#5c9aff"
            emissive="#1e438a"
            emissiveIntensity={0.6}
            metalness={0.3}
            roughness={0.1}
          />
        </mesh>

        {/* Focus drawtube & eyepiece (+Z) */}
        <mesh position={[0, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.052, 0.24, 16]} />
          <meshStandardMaterial color="#e6bc70" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.70]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.036, 0.08, 16]} />
          <meshStandardMaterial color="#2a2220" metalness={0.5} roughness={0.4} />
        </mesh>

        {/* Small Finder Scope */}
        <mesh position={[0.085, 0.11, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.018, 0.34, 12]} />
          <meshStandardMaterial color="#dfb062" metalness={0.85} roughness={0.25} />
        </mesh>

        {/* Subtle warm highlight light on the telescope brass */}
        <pointLight position={[0.2, 0.25, 0.3]} color="#ffc87d" intensity={0.75} distance={2.5} />
      </group>
    </group>
  );
}
