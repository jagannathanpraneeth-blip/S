import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { useExperienceStore } from '../store/useExperienceStore';

/**
 * Coordinates all GSAP cinematic camera trajectories & story pacing across:
 * 1. Opening camera sequence (intro_cinematic)
 * 2. Character-follow camera (explore)
 * 3. Telescope interaction & optical view (telescope_enter -> telescope_gaze)
 * 4. Portrait reveal camera (constellation_reveal)
 * 5. Birthday message camera (birthday_message)
 * 6. Final wide-angle celebration camera (celebration_finale)
 */
export function CinematicSequenceController() {
  const { camera, size } = useThree();
  const phase = useExperienceStore((s) => s.phase);
  const isPaused = useExperienceStore((s) => s.isPaused);
  const replayCount = useExperienceStore((s) => s.replayCount);
  const isMobilePortrait = size.width / Math.max(1, size.height) < 0.95;

  const camStateRef = useRef({
    px: 10,
    py: 12,
    pz: 18,
    lx: -4,
    ly: 6,
    lz: -40,
    fov: 50,
  });

  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  // Mouse / touch camera orbit during `explore`
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (useExperienceStore.getState().phase !== 'explore') return;
      draggingRef.current = true;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current || useExperienceStore.getState().phase !== 'explore') return;
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      useExperienceStore.getState().addOrbitDelta(dx, dy);
    };
    const onUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Phase-driven GSAP camera & story transitions
  useEffect(() => {
    const st = camStateRef.current;

    if (phase === 'intro_cinematic') {
      tlRef.current?.kill();
      st.px = 11.5;
      st.py = 11.5;
      st.pz = 19.0;
      st.lx = -4.0;
      st.ly = 5.5;
      st.lz = -38.0;
      st.fov = 48;

      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setIntroLineIndex(0);
          useExperienceStore.getState().setPhase('explore');
        },
      });

      // Slow majestic reveal sweeping over the moonlit mountains down to the observatory deck
      tl.call(() => useExperienceStore.getState().setIntroLineIndex(1), undefined, 1.4)
        .to(
          st,
          {
            px: 3.8,
            py: 4.4,
            pz: 10.6,
            lx: 0.0,
            ly: 2.2,
            lz: -8.0,
            duration: 5.5,
            ease: 'sine.inOut',
          },
          0.3,
        )
        .call(() => useExperienceStore.getState().setIntroLineIndex(2), undefined, 6.2)
        .to(
          st,
          {
            px: 0.0,
            py: 2.35,
            pz: 9.2,
            lx: 0.0,
            ly: 1.45,
            lz: -3.2,
            fov: 50,
            duration: 5.2,
            ease: 'power2.inOut',
          },
          5.8,
        )
        .call(() => useExperienceStore.getState().setIntroLineIndex(0), undefined, 10.7);

      tlRef.current = tl;
    } else if (phase === 'telescope_enter') {
      tlRef.current?.kill();
      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setPhase('telescope_gaze');
        },
      });

      tl.to(st, {
        px: 0.0,
        py: 1.52,
        pz: -2.42,
        lx: -3.2,
        ly: 22.0,
        lz: -52.0,
        fov: 35,
        duration: 2.2,
        ease: 'power2.inOut',
      });

      tlRef.current = tl;
    } else if (phase === 'telescope_gaze') {
      tlRef.current?.kill();
      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setTelescopePan(0, 0);
          useExperienceStore.getState().setPhase('constellation_reveal');
        },
      });
      tl.to({}, { duration: 2.6 });
      tlRef.current = tl;
    } else if (phase === 'constellation_reveal') {
      tlRef.current?.kill();
      const tl = gsap.timeline();
      tl.to(st, {
        px: 0.0,
        py: 1.54,
        pz: -2.5,
        lx: -3.2,
        ly: 22.1,
        lz: -52.0,
        fov: 34,
        duration: 1.6,
        ease: 'power2.out',
      });
      tlRef.current = tl;
    } else if (phase === 'camera_pullback') {
      tlRef.current?.kill();
      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setPhase('birthday_message');
        },
      });
      tl.to(st, {
        px: isMobilePortrait ? 0.9 : 1.45,
        py: isMobilePortrait ? 1.85 : 1.78,
        pz: isMobilePortrait ? 6.2 : 5.1,
        lx: isMobilePortrait ? 1.5 : 3.8,
        ly: isMobilePortrait ? 8.6 : 8.0,
        lz: -25.5,
        fov: isMobilePortrait ? 72 : 62,
        duration: 3.4,
        ease: 'power2.inOut',
      });
      tlRef.current = tl;
    } else if (phase === 'birthday_message') {
      tlRef.current?.kill();
      const tl = gsap.timeline();
      tl.to(st, {
        px: isMobilePortrait ? 0.9 : 1.45,
        py: isMobilePortrait ? 1.85 : 1.78,
        pz: isMobilePortrait ? 6.2 : 5.1,
        lx: isMobilePortrait ? 1.7 : 4.1,
        ly: isMobilePortrait ? 8.8 : 8.1,
        lz: -25.5,
        fov: isMobilePortrait ? 72 : 62,
        duration: 2.2,
        ease: 'sine.inOut',
      });
      tlRef.current = tl;
    } else if (phase === 'celebration_finale') {
      tlRef.current?.kill();
      const tl = gsap.timeline();
      tl.to(st, {
        px: isMobilePortrait ? 0.9 : 1.45,
        py: isMobilePortrait ? 1.85 : 1.78,
        pz: isMobilePortrait ? 6.2 : 5.1,
        lx: isMobilePortrait ? 1.7 : 4.1,
        ly: isMobilePortrait ? 8.8 : 8.1,
        lz: -25.5,
        fov: isMobilePortrait ? 72 : 62,
        duration: 2.2,
        ease: 'power2.inOut',
      }).call(
        () => useExperienceStore.getState().setShowFinalMessage(true),
        undefined,
        1.4,
      );
      tlRef.current = tl;
    }

    return () => {
      if (phase === 'explore') {
        tlRef.current?.kill();
      }
    };
  }, [phase, replayCount, isMobilePortrait]);

  useEffect(() => {
    if (isPaused) {
      tlRef.current?.pause();
    } else {
      tlRef.current?.play();
    }
  }, [isPaused]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const st = camStateRef.current;
    const store = useExperienceStore.getState();

    if (store.phase === 'explore') {
      const [px, py, pz] = store.playerPos;
      const yaw = store.orbitYawOffset;
      const pitch = store.orbitPitchOffset;
      const dist = 4.1;

      const targetCamX = px + Math.sin(yaw) * Math.cos(pitch) * dist;
      const targetCamY = py + 1.45 + Math.sin(pitch) * dist * 0.72;
      const targetCamZ = pz + Math.cos(yaw) * Math.cos(pitch) * dist;

      st.px = THREE.MathUtils.lerp(st.px, targetCamX, Math.min(1, dt * 5.2));
      st.py = THREE.MathUtils.lerp(st.py, targetCamY, Math.min(1, dt * 5.2));
      st.pz = THREE.MathUtils.lerp(st.pz, targetCamZ, Math.min(1, dt * 5.2));

      st.lx = THREE.MathUtils.lerp(st.lx, px - Math.sin(yaw) * 2.5, Math.min(1, dt * 6));
      st.ly = THREE.MathUtils.lerp(st.ly, py + 1.25, Math.min(1, dt * 6));
      st.lz = THREE.MathUtils.lerp(st.lz, pz - Math.cos(yaw) * 2.5, Math.min(1, dt * 6));
      st.fov = THREE.MathUtils.lerp(st.fov, 50, Math.min(1, dt * 4));
    }

    // Apply gentle optical pan offset during telescope_gaze
    const panX = store.phase === 'telescope_gaze' ? store.telescopePanX * 3.8 : 0;
    const panY = store.phase === 'telescope_gaze' ? store.telescopePanY * 2.4 : 0;

    camera.position.set(st.px, st.py, st.pz);
    camera.lookAt(st.lx + panX, st.ly + panY, st.lz);

    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - st.fov) > 0.02) {
      camera.fov = st.fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
