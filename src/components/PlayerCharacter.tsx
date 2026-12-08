import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  TELESCOPE_BASE_POS,
  TELESCOPE_STAND_POS,
  useExperienceStore,
} from '../store/useExperienceStore';

const WALK_SPEED = 2.65;
const RUN_SPEED = 4.6;

export function PlayerCharacter() {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const hairBackRef = useRef<THREE.Group>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const walkPhaseRef = useRef(0);
  const posRef = useRef(new THREE.Vector3(...useExperienceStore.getState().playerPos));
  const yawRef = useRef(useExperienceStore.getState().playerYaw);

  const phase = useExperienceStore((s) => s.phase);
  const isPaused = useExperienceStore((s) => s.isPaused);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Sync store teleport when skipIntro is pressed
  useEffect(() => {
    if (phase === 'explore') {
      const storePos = useExperienceStore.getState().playerPos;
      posRef.current.set(storePos[0], storePos[1], storePos[2]);
      yawRef.current = useExperienceStore.getState().playerYaw;
    }
  }, [phase]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const store = useExperienceStore.getState();

    let walking = false;
    let running = false;

    if (!isPaused && phase === 'explore') {
      const k = keysRef.current;
      let moveX = store.joystick.x;
      let moveZ = store.joystick.y;

      if (k['KeyW'] || k['ArrowUp']) moveZ -= 1;
      if (k['KeyS'] || k['ArrowDown']) moveZ += 1;
      if (k['KeyA'] || k['ArrowLeft']) moveX -= 1;
      if (k['KeyD'] || k['ArrowRight']) moveX += 1;

      running = Boolean(k['ShiftLeft'] || k['ShiftRight']);
      const speed = running ? RUN_SPEED : WALK_SPEED;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 0.05) {
        walking = true;
        const nx = moveX / Math.max(1, mag);
        const nz = moveZ / Math.max(1, mag);

        // Move relative to camera orbit yaw
        const camYaw = store.orbitYawOffset;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const worldDx = nx * cosY + nz * sinY;
        const worldDz = -nx * sinY + nz * cosY;

        const nextX = posRef.current.x + worldDx * speed * dt;
        const nextZ = posRef.current.z + worldDz * speed * dt;

        // Walkable bounds: circular platform (r <= 4.75) OR southern stone path (|x| <= 0.95, z <= 9.2)
        const rDeck = Math.hypot(nextX, nextZ);
        const onDeck = rDeck <= 4.75;
        const onPath = Math.abs(nextX) <= 0.98 && nextZ >= 4.2 && nextZ <= 9.2;

        // Avoid walking through telescope tripod or left column
        const dTel = Math.hypot(nextX - TELESCOPE_BASE_POS[0], nextZ - TELESCOPE_BASE_POS[2]);
        const dCol = Math.hypot(nextX - -4.0, nextZ - -1.9);

        if ((onDeck || onPath) && dTel > 0.86 && dCol > 0.72) {
          posRef.current.x = nextX;
          posRef.current.z = nextZ;
          posRef.current.y = nextZ > 5.0 ? 0.04 - Math.max(0, (nextZ - 5.0) * 0.055) : 0.04;
        }

        const targetYaw = Math.atan2(worldDx, worldDz);
        let diff = targetYaw - yawRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yawRef.current += diff * Math.min(1, dt * 10);
      }

      // Check telescope proximity
      const distToTel = Math.hypot(
        posRef.current.x - TELESCOPE_BASE_POS[0],
        posRef.current.z - (TELESCOPE_BASE_POS[2] + 0.55),
      );
      const isNear = distToTel < 2.15;
      if (isNear !== store.nearTelescope) {
        store.setNearTelescope(isNear);
      }
      store.setPlayerTransform(
        [posRef.current.x, posRef.current.y, posRef.current.z],
        yawRef.current,
        walking,
      );
    } else if (phase === 'telescope_enter') {
      // Glide smoothly into eyepiece stand position
      const target = new THREE.Vector3(...TELESCOPE_STAND_POS);
      const dist = posRef.current.distanceTo(target);
      if (dist > 0.04) walking = true;
      posRef.current.lerp(target, Math.min(1, dt * 4.5));
      let diff = Math.PI - yawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawRef.current += diff * Math.min(1, dt * 6);
    } else if (
      phase === 'camera_pullback' ||
      phase === 'birthday_message' ||
      phase === 'celebration_finale'
    ) {
      // Stand beside the telescope & Cherry looking up at Sania's constellation
      posRef.current.lerp(new THREE.Vector3(-0.66, 0.04, -2.06), Math.min(1, dt * 3.5));
      let diff = Math.PI + 0.14 - yawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawRef.current += diff * Math.min(1, dt * 5);
    }

    if (rootRef.current) {
      rootRef.current.position.copy(posRef.current);
      rootRef.current.rotation.y = yawRef.current;
    }

    // Procedural character animation
    if (walking) {
      walkPhaseRef.current += dt * (running ? 11.8 : 8.2);
    } else {
      walkPhaseRef.current += dt * 1.4;
    }
    const wp = walkPhaseRef.current;

    const isUsingTelescope = phase === 'telescope_enter' || phase === 'telescope_gaze';
    const isLookingAtSky =
      phase === 'camera_pullback' ||
      phase === 'birthday_message' ||
      phase === 'celebration_finale';

    if (torsoRef.current) {
      const targetLean = isUsingTelescope ? 0.24 : walking ? 0.06 : 0;
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, targetLean, 0.12);
      torsoRef.current.position.y = walking ? Math.abs(Math.sin(wp)) * 0.035 : Math.sin(t * 2.1) * 0.008;
    }

    if (headRef.current) {
      const targetHeadPitch = isUsingTelescope ? 0.12 : isLookingAtSky ? -0.34 : -0.05 + Math.sin(t * 1.3) * 0.03;
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, targetHeadPitch, 0.08);
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (isUsingTelescope) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -1.25, 0.12);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -1.25, 0.12);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, -0.18, 0.12);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, 0.18, 0.12);
      } else if (walking) {
        leftArmRef.current.rotation.x = Math.sin(wp) * 0.45;
        rightArmRef.current.rotation.x = -Math.sin(wp) * 0.45;
        leftArmRef.current.rotation.z = 0.08;
        rightArmRef.current.rotation.z = -0.08;
      } else {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, Math.sin(t * 1.8) * 0.03, 0.08);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -Math.sin(t * 1.8) * 0.03, 0.08);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.08, 0.08);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.08, 0.08);
      }
    }

    if (leftLegRef.current && rightLegRef.current) {
      if (walking) {
        leftLegRef.current.rotation.x = -Math.sin(wp) * 0.48;
        rightLegRef.current.rotation.x = Math.sin(wp) * 0.48;
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, 0.12);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, 0.12);
      }
    }

    if (hairBackRef.current) {
      const breeze = Math.sin(t * 2.3) * 0.05 + (walking ? 0.14 + Math.sin(wp * 2) * 0.05 : 0);
      hairBackRef.current.rotation.x = THREE.MathUtils.lerp(hairBackRef.current.rotation.x, breeze, 0.08);
    }
  });

  // Hide character mesh during optical interior views so camera doesn't clip hair/head
  const hiddenInsideEyepiece =
    phase === 'telescope_gaze' || phase === 'constellation_reveal' || phase === 'birthday_message';

  return (
    <group ref={rootRef} position={useExperienceStore.getState().playerPos} visible={!hiddenInsideEyepiece}>
      <group ref={torsoRef}>
        {/* Flowing velvet plum-navy dress skirt */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.34, 0.64, 18]} />
          <meshStandardMaterial color="#241936" roughness={0.78} />
        </mesh>
        {/* Inner dress pleated hem */}
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.29, 0.37, 0.22, 18]} />
          <meshStandardMaterial color="#1a1229" roughness={0.82} />
        </mesh>

        {/* Fitted bodice & sash */}
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.115, 0.34, 14]} />
          <meshStandardMaterial color="#2c1d42" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.125, 0.128, 0.06, 14]} />
          <meshStandardMaterial color="#59356e" roughness={0.55} />
        </mesh>

        {/* Neck & Head */}
        <group ref={headRef} position={[0, 1.18, 0]}>
          <mesh position={[0, -0.04, 0]}>
            <cylinderGeometry args={[0.045, 0.052, 0.1, 10]} />
            <meshStandardMaterial color="#ecc2a6" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.09, 0]} castShadow>
            <sphereGeometry args={[0.135, 18, 16]} />
            <meshStandardMaterial color="#efc6aa" roughness={0.62} />
          </mesh>

          {/* Hair Crown & Side Waves */}
          <mesh position={[0, 0.12, -0.015]} castShadow>
            <sphereGeometry args={[0.146, 18, 16]} />
            <meshStandardMaterial color="#171122" roughness={0.65} />
          </mesh>
          <mesh position={[-0.1, 0.04, 0.03]}>
            <sphereGeometry args={[0.068, 12, 12]} />
            <meshStandardMaterial color="#171122" roughness={0.65} />
          </mesh>
          <mesh position={[0.1, 0.04, 0.03]}>
            <sphereGeometry args={[0.068, 12, 12]} />
            <meshStandardMaterial color="#171122" roughness={0.65} />
          </mesh>

          {/* Flowing Long Back Hair */}
          <group ref={hairBackRef} position={[0, 0.05, -0.09]}>
            <mesh position={[0, -0.18, -0.03]} castShadow>
              <coneGeometry args={[0.17, 0.56, 14]} />
              <meshStandardMaterial color="#150f20" roughness={0.68} />
            </mesh>
            <mesh position={[-0.08, -0.22, 0.0]}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshStandardMaterial color="#191225" roughness={0.68} />
            </mesh>
            <mesh position={[0.08, -0.22, 0.0]}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshStandardMaterial color="#191225" roughness={0.68} />
            </mesh>
          </group>
        </group>

        {/* Left & Right Arms */}
        <group ref={leftArmRef} position={[-0.16, 1.06, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow>
            <cylinderGeometry args={[0.038, 0.03, 0.34, 10]} />
            <meshStandardMaterial color="#2a1c3f" roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <sphereGeometry args={[0.034, 10, 10]} />
            <meshStandardMaterial color="#ecc2a6" roughness={0.65} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[0.16, 1.06, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow>
            <cylinderGeometry args={[0.038, 0.03, 0.34, 10]} />
            <meshStandardMaterial color="#2a1c3f" roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <sphereGeometry args={[0.034, 10, 10]} />
            <meshStandardMaterial color="#ecc2a6" roughness={0.65} />
          </mesh>
        </group>
      </group>

      {/* Legs & Shoes (mostly subtle under skirt) */}
      <group ref={leftLegRef} position={[-0.07, 0.25, 0]}>
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.036, 0.03, 0.24, 8]} />
          <meshStandardMaterial color="#1c1428" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.23, 0.03]}>
          <boxGeometry args={[0.065, 0.045, 0.12]} />
          <meshStandardMaterial color="#120d1a" roughness={0.7} />
        </mesh>
      </group>

      <group ref={rightLegRef} position={[0.07, 0.25, 0]}>
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.036, 0.03, 0.24, 8]} />
          <meshStandardMaterial color="#1c1428" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.23, 0.03]}>
          <boxGeometry args={[0.065, 0.045, 0.12]} />
          <meshStandardMaterial color="#120d1a" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}
