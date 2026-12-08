import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useExperienceStore } from '../store/useExperienceStore';

/**
 * Orchestrates the 8.5-second eased Constellation Portrait reveal & golden sweep,
 * plus the staggered Birthday Message celestial typography cues.
 */
export function ConstellationAnimator() {
  const phase = useExperienceStore((s) => s.phase);
  const isPaused = useExperienceStore((s) => s.isPaused);
  const replayCount = useExperienceStore((s) => s.replayCount);

  const revealTlRef = useRef<gsap.core.Timeline | null>(null);
  const msgTlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    if (phase === 'constellation_reveal') {
      revealTlRef.current?.kill();
      const proxy = { progress: 0, wave: -0.25 };
      const store = useExperienceStore.getState();
      store.setConstellationProgress(0);
      store.setGoldenWaveProgress(-0.25);

      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setPhase('camera_pullback');
        },
      });

      // 0..0.9s: subtle beat on normal starfield
      tl.to(proxy, {
        progress: 0.25,
        duration: 1.8,
        delay: 0.7,
        ease: 'power1.inOut',
        onUpdate: () => useExperienceStore.getState().setConstellationProgress(proxy.progress),
      })
        // Silhouette & facial features emerge smoothly
        .to(proxy, {
          progress: 0.72,
          duration: 3.1,
          ease: 'sine.inOut',
          onUpdate: () => useExperienceStore.getState().setConstellationProgress(proxy.progress),
        })
        // Constellation lines complete
        .to(proxy, {
          progress: 1.0,
          duration: 2.1,
          ease: 'power2.out',
          onUpdate: () => useExperienceStore.getState().setConstellationProgress(proxy.progress),
        })
        // Soft golden light sweep across the finished portrait
        .to(
          proxy,
          {
            wave: 1.35,
            duration: 2.4,
            ease: 'sine.inOut',
            onUpdate: () => useExperienceStore.getState().setGoldenWaveProgress(proxy.wave),
          },
          '-=1.1',
        )
        // Hold to admire the completed portrait
        .to({}, { duration: 1.2 });

      revealTlRef.current = tl;
    }

    return () => {
      if (phase !== 'constellation_reveal') {
        revealTlRef.current?.kill();
      }
    };
  }, [phase, replayCount]);

  useEffect(() => {
    if (phase === 'birthday_message') {
      msgTlRef.current?.kill();
      const store = useExperienceStore.getState();
      store.setBirthdayStage(0);

      const tl = gsap.timeline({
        onComplete: () => {
          useExperienceStore.getState().setPhase('celebration_finale');
        },
      });

      tl.call(() => useExperienceStore.getState().setBirthdayStage(1), undefined, 0.15)
        .call(() => useExperienceStore.getState().setBirthdayStage(2), undefined, 0.85)
        .call(() => useExperienceStore.getState().setBirthdayStage(3), undefined, 1.75)
        .call(() => useExperienceStore.getState().setBirthdayStage(4), undefined, 2.55)
        .to({}, { duration: 6.2 });

      msgTlRef.current = tl;
    }

    return () => {
      if (phase !== 'birthday_message') {
        msgTlRef.current?.kill();
      }
    };
  }, [phase, replayCount]);

  // Pause/resume active GSAP timelines cleanly
  useEffect(() => {
    if (isPaused) {
      revealTlRef.current?.pause();
      msgTlRef.current?.pause();
    } else {
      revealTlRef.current?.play();
      msgTlRef.current?.play();
    }
  }, [isPaused]);

  return null;
}
