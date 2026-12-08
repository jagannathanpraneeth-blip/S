import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperienceStore } from '../store/useExperienceStore';

/**
 * Cherry — Expressive stylized light-orange ginger tabby cat companion.
 * Supports: sitting, looking around, tail sway, ear twitches, blinking eyelids,
 * stretching, grooming (paw lift), walking along the terrace, sleeping curl,
 * and gazing upward at Sania's constellation during the birthday reveal.
 */
export function CherryCompanion() {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Mesh>(null);
  const rightEarRef = useRef<THREE.Mesh>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const rightPawRef = useRef<THREE.Mesh>(null);
  const leftPawRef = useRef<THREE.Mesh>(null);

  const posRef = useRef(new THREE.Vector3(1.18, 0.04, -2.42));
  const yawRef = useRef(Math.PI - 0.32);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const { phase, nearTelescope } = useExperienceStore.getState();

    const isOptical =
      phase === 'telescope_gaze' || phase === 'constellation_reveal';
    const isSkyReveal =
      phase === 'camera_pullback' ||
      phase === 'birthday_message' ||
      phase === 'celebration_finale';

    if (rootRef.current) {
      rootRef.current.visible = !isOptical && phase !== 'black_start';
    }

    // Determine Cherry's living behavior state based on story phase & cycle
    let behavior:
      | 'sleeping'
      | 'grooming'
      | 'stretching'
      | 'walking'
      | 'looking_around'
      | 'looking_sky' = 'looking_around';

    if (isSkyReveal) {
      behavior = 'looking_sky';
    } else if (phase === 'explore' && !nearTelescope) {
      const cycle = t % 20;
      if (cycle < 4.5) behavior = 'sleeping';
      else if (cycle < 8.5) behavior = 'stretching';
      else if (cycle < 13.0) behavior = 'walking';
      else if (cycle < 16.5) behavior = 'grooming';
      else behavior = 'looking_around';
    } else {
      behavior = 'looking_around';
    }

    // Smooth locomotion: strolls gently during `walking`, settles beside telescope for reveal
    const targetPos = new THREE.Vector3(0.56, 0.04, -2.06);
    let targetYaw = Math.PI - 0.16;

    if (phase === 'explore' && !nearTelescope) {
      if (behavior === 'walking') {
        const patrolX = 1.1 + Math.sin(t * 0.55) * 0.65;
        const patrolZ = -2.35 + Math.cos(t * 0.55) * 0.38;
        targetPos.set(patrolX, 0.04, patrolZ);
        targetYaw = Math.atan2(
          Math.cos(t * 0.55) * 0.65,
          -Math.sin(t * 0.55) * 0.38,
        );
      } else {
        targetPos.set(1.25, 0.04, -2.35);
        targetYaw = Math.PI - 0.45;
      }
    }

    posRef.current.lerp(targetPos, Math.min(1, dt * 2.2));
    let yawDiff = targetYaw - yawRef.current;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    yawRef.current += yawDiff * Math.min(1, dt * 3.5);

    if (rootRef.current) {
      rootRef.current.position.copy(posRef.current);
      rootRef.current.rotation.y = yawRef.current;
    }

    // Body posture (sleeping curl, stretching arch, walking bob, or upright sit)
    if (bodyRef.current) {
      const targetScaleY =
        behavior === 'sleeping' ? 0.68 : behavior === 'stretching' ? 0.86 : 1.0;
      const targetScaleZ = behavior === 'stretching' ? 1.24 : 1.0;
      const walkBob = behavior === 'walking' ? Math.abs(Math.sin(t * 8)) * 0.018 : 0;
      const breath = Math.sin(t * 2.2) * 0.014;
      bodyRef.current.scale.y = THREE.MathUtils.lerp(
        bodyRef.current.scale.y,
        targetScaleY + breath,
        0.08,
      );
      bodyRef.current.scale.z = THREE.MathUtils.lerp(
        bodyRef.current.scale.z,
        targetScaleZ,
        0.08,
      );
      bodyRef.current.position.y = walkBob;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(
        bodyRef.current.rotation.x,
        behavior === 'stretching' ? 0.18 : 0,
        0.08,
      );
    }

    // Head animation (upward gaze at constellation, grooming nod, sleeping tuck, or curious scan)
    if (headRef.current) {
      let pitch = 0;
      let yaw = 0;
      let roll = 0;

      if (behavior === 'looking_sky') {
        const finaleReact = phase === 'celebration_finale' ? Math.sin(t * 0.9) * 0.05 : 0;
        pitch = -0.44 + Math.sin(t * 1.1) * 0.04;
        yaw = finaleReact;
        roll = Math.sin(t * 0.7) * 0.06;
      } else if (behavior === 'sleeping') {
        pitch = 0.28;
        yaw = 0.35;
        roll = 0.22;
      } else if (behavior === 'grooming') {
        pitch = 0.22 + Math.sin(t * 6.0) * 0.1;
        yaw = -0.25;
        roll = 0.18;
      } else if (behavior === 'stretching') {
        pitch = -0.15;
        yaw = 0;
        roll = 0;
      } else {
        pitch = -0.05 + Math.sin(t * 0.9) * 0.05;
        yaw = Math.sin(t * 0.65) * 0.28;
        roll = Math.sin(t * 0.45) * 0.06;
      }

      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, pitch, 0.08);
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, yaw, 0.08);
      headRef.current.rotation.z = THREE.MathUtils.lerp(headRef.current.rotation.z, roll, 0.08);
    }

    // Blinking eyelids (plus closed lids during sleeping)
    const blinkCycle = t % 4.4;
    const isBlinking =
      behavior === 'sleeping' || (blinkCycle > 4.18 && blinkCycle < 4.35);
    const lidScaleY = isBlinking ? 1.0 : 0.05;
    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.scale.y = THREE.MathUtils.lerp(leftLidRef.current.scale.y, lidScaleY, 0.35);
      rightLidRef.current.scale.y = THREE.MathUtils.lerp(rightLidRef.current.scale.y, lidScaleY, 0.35);
    }

    // Grooming paw animation & walking paw stride
    if (rightPawRef.current && leftPawRef.current) {
      if (behavior === 'grooming') {
        rightPawRef.current.position.y = THREE.MathUtils.lerp(
          rightPawRef.current.position.y,
          0.26 + Math.sin(t * 6.0) * 0.05,
          0.16,
        );
        rightPawRef.current.position.z = THREE.MathUtils.lerp(rightPawRef.current.position.z, 0.17, 0.16);
      } else if (behavior === 'walking') {
        rightPawRef.current.position.y = 0.04 + Math.max(0, Math.sin(t * 8)) * 0.04;
        leftPawRef.current.position.y = 0.04 + Math.max(0, -Math.sin(t * 8)) * 0.04;
        rightPawRef.current.position.z = 0.12 + Math.cos(t * 8) * 0.05;
        leftPawRef.current.position.z = 0.12 - Math.cos(t * 8) * 0.05;
      } else {
        rightPawRef.current.position.y = THREE.MathUtils.lerp(rightPawRef.current.position.y, 0.04, 0.12);
        leftPawRef.current.position.y = THREE.MathUtils.lerp(leftPawRef.current.position.y, 0.04, 0.12);
        rightPawRef.current.position.z = THREE.MathUtils.lerp(rightPawRef.current.position.z, 0.12, 0.12);
        leftPawRef.current.position.z = THREE.MathUtils.lerp(leftPawRef.current.position.z, 0.12, 0.12);
      }
    }

    // Tail movement & ear twitches
    if (tailRef.current) {
      const tailSpeed = behavior === 'sleeping' ? 0.6 : 2.1;
      tailRef.current.rotation.y = Math.sin(t * tailSpeed) * 0.32;
      tailRef.current.rotation.z = Math.cos(t * tailSpeed * 0.7) * 0.14;
    }

    if (leftEarRef.current && rightEarRef.current) {
      const twitchL = Math.pow(Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 7.1)), 8) * 0.28;
      const twitchR = Math.pow(Math.max(0, Math.cos(t * 1.9) * Math.sin(t * 6.4)), 8) * 0.24;
      leftEarRef.current.rotation.z = 0.26 + twitchL;
      rightEarRef.current.rotation.z = -0.26 - twitchR;
    }
  });

  return (
    <group ref={rootRef} position={[1.18, 0.04, -2.42]}>
      <group ref={bodyRef}>
        {/* Seated light-orange ginger body */}
        <mesh position={[0, 0.17, 0]} castShadow>
          <sphereGeometry args={[0.155, 16, 14]} />
          <meshStandardMaterial color="#ec8e3f" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.28, 0.03]} castShadow>
          <sphereGeometry args={[0.125, 16, 14]} />
          <meshStandardMaterial color="#f29849" roughness={0.76} />
        </mesh>

        {/* Subtle darker ginger tabby stripes along back */}
        {[-0.04, 0.03, 0.1].map((yOff, i) => (
          <mesh key={i} position={[0, 0.21 + yOff, -0.11]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.14 - i * 0.02, 0.022, 0.04]} />
            <meshStandardMaterial color="#c96822" roughness={0.8} />
          </mesh>
        ))}

        {/* Soft cream chest fluff */}
        <mesh position={[0, 0.24, 0.11]}>
          <sphereGeometry args={[0.088, 12, 12]} />
          <meshStandardMaterial color="#ffe4bf" roughness={0.82} />
        </mesh>

        {/* Front paws */}
        <mesh ref={leftPawRef} position={[-0.06, 0.04, 0.12]}>
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshStandardMaterial color="#ffe2bd" roughness={0.8} />
        </mesh>
        <mesh ref={rightPawRef} position={[0.06, 0.04, 0.12]}>
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshStandardMaterial color="#ffe2bd" roughness={0.8} />
        </mesh>

        {/* Burgundy collar + tiny golden star tag */}
        <mesh position={[0, 0.36, 0.035]} rotation={[0.22, 0, 0]}>
          <torusGeometry args={[0.1, 0.018, 8, 20]} />
          <meshStandardMaterial color="#5c1627" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.33, 0.135]}>
          <octahedronGeometry args={[0.024, 0]} />
          <meshStandardMaterial
            color="#ffd573"
            emissive="#ffb740"
            emissiveIntensity={0.9}
            metalness={0.8}
          />
        </mesh>

        {/* Head with blinking eyelids & tabby ears */}
        <group ref={headRef} position={[0, 0.44, 0.05]}>
          <mesh castShadow>
            <sphereGeometry args={[0.128, 18, 16]} />
            <meshStandardMaterial color="#f59d4d" roughness={0.74} />
          </mesh>
          {/* Cream muzzle */}
          <mesh position={[0, -0.028, 0.105]}>
            <sphereGeometry args={[0.058, 12, 10]} />
            <meshStandardMaterial color="#ffe6c7" roughness={0.8} />
          </mesh>
          {/* Tiny pink nose */}
          <mesh position={[0, -0.012, 0.155]}>
            <sphereGeometry args={[0.015, 8, 8]} />
            <meshStandardMaterial color="#e87b86" roughness={0.5} />
          </mesh>
          {/* Eyes & animated eyelids */}
          <mesh position={[-0.048, 0.018, 0.11]}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#1f1610" roughness={0.15} metalness={0.2} />
          </mesh>
          <mesh position={[0.048, 0.018, 0.11]}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#1f1610" roughness={0.15} metalness={0.2} />
          </mesh>
          <mesh ref={leftLidRef} position={[-0.048, 0.024, 0.116]} scale={[1, 0.05, 1]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color="#ec8e3f" roughness={0.75} />
          </mesh>
          <mesh ref={rightLidRef} position={[0.048, 0.024, 0.116]} scale={[1, 0.05, 1]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color="#ec8e3f" roughness={0.75} />
          </mesh>

          {/* Pointed ears */}
          <mesh ref={leftEarRef} position={[-0.075, 0.11, 0.01]} rotation={[0.1, 0, 0.26]}>
            <coneGeometry args={[0.048, 0.11, 8]} />
            <meshStandardMaterial color="#e88738" roughness={0.75} />
          </mesh>
          <mesh ref={rightEarRef} position={[0.075, 0.11, 0.01]} rotation={[0.1, 0, -0.26]}>
            <coneGeometry args={[0.048, 0.11, 8]} />
            <meshStandardMaterial color="#e88738" roughness={0.75} />
          </mesh>
        </group>

        {/* Curling Striped Tail */}
        <group ref={tailRef} position={[0, 0.08, -0.14]}>
          <mesh position={[0.06, 0.08, -0.1]} rotation={[0.7, 0.4, -0.3]}>
            <cylinderGeometry args={[0.025, 0.032, 0.24, 10]} />
            <meshStandardMaterial color="#e68638" roughness={0.78} />
          </mesh>
          <mesh position={[0.13, 0.2, -0.16]} rotation={[0.2, 0.4, -0.6]}>
            <cylinderGeometry args={[0.022, 0.025, 0.18, 10]} />
            <meshStandardMaterial color="#ffe2ba" roughness={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
