import { useEffect, useRef } from 'react';
import { Howl, Howler } from 'howler';
import { useExperienceStore } from '../store/useExperienceStore';
import {
  createAtmosphericMusicWav,
  createFinaleSoundscapeWav,
  createNightAmbienceWav,
  createStarRevealWav,
  createTelescopeClickWav,
} from '../utils/proceduralAudio';

interface SoundBank {
  nightAmbience: Howl;
  atmosphericMusic: Howl;
  telescopeClick: Howl;
  starReveal: Howl;
  finaleSoundscape: Howl;
  urls: string[];
}

export function AudioManager() {
  const audioUnlocked = useExperienceStore((s) => s.audioUnlocked);
  const isMuted = useExperienceStore((s) => s.isMuted);
  const masterVolume = useExperienceStore((s) => s.masterVolume);
  const isPaused = useExperienceStore((s) => s.isPaused);
  const phase = useExperienceStore((s) => s.phase);
  const replayCount = useExperienceStore((s) => s.replayCount);

  const bankRef = useRef<SoundBank | null>(null);
  const prevPhaseRef = useRef(phase);

  // Initialize Howler sound bank once audio is unlocked by user gesture
  useEffect(() => {
    if (!audioUnlocked || bankRef.current) return;

    const nightUrl = createNightAmbienceWav();
    const musicUrl = createAtmosphericMusicWav();
    const clickUrl = createTelescopeClickWav();
    const revealUrl = createStarRevealWav();
    const finaleUrl = createFinaleSoundscapeWav();

    const nightAmbience = new Howl({ src: [nightUrl], loop: true, volume: 0.0 });
    const atmosphericMusic = new Howl({ src: [musicUrl], loop: true, volume: 0.0 });
    const telescopeClick = new Howl({ src: [clickUrl], loop: false, volume: 0.65 });
    const starReveal = new Howl({ src: [revealUrl], loop: false, volume: 0.72 });
    const finaleSoundscape = new Howl({ src: [finaleUrl], loop: false, volume: 0.0 });

    bankRef.current = {
      nightAmbience,
      atmosphericMusic,
      telescopeClick,
      starReveal,
      finaleSoundscape,
      urls: [nightUrl, musicUrl, clickUrl, revealUrl, finaleUrl],
    };

    nightAmbience.play();
    nightAmbience.fade(0, 0.55, 2200);

    atmosphericMusic.play();
    atmosphericMusic.fade(0, 0.42, 4200);

    return () => {
      const bank = bankRef.current;
      if (bank) {
        bank.nightAmbience.unload();
        bank.atmosphericMusic.unload();
        bank.telescopeClick.unload();
        bank.starReveal.unload();
        bank.finaleSoundscape.unload();
        bank.urls.forEach((u) => URL.revokeObjectURL(u));
        bankRef.current = null;
      }
    };
  }, [audioUnlocked]);

  // Sync mute, volume & pause state
  useEffect(() => {
    Howler.mute(isMuted);
    Howler.volume(isPaused ? masterVolume * 0.25 : masterVolume);
  }, [isMuted, masterVolume, isPaused]);

  // Trigger phase-specific cinematic audio cues
  useEffect(() => {
    const bank = bankRef.current;
    if (!bank) return;
    if (prevPhaseRef.current === phase && replayCount === 0) return;
    prevPhaseRef.current = phase;

    if (phase === 'telescope_enter') {
      bank.telescopeClick.play();
      bank.atmosphericMusic.fade(bank.atmosphericMusic.volume(), 0.26, 1200);
    } else if (phase === 'constellation_reveal') {
      bank.starReveal.stop();
      bank.starReveal.play();
      bank.atmosphericMusic.fade(bank.atmosphericMusic.volume(), 0.22, 1500);
    } else if (phase === 'birthday_message') {
      bank.atmosphericMusic.fade(bank.atmosphericMusic.volume(), 0.45, 2200);
    } else if (phase === 'celebration_finale') {
      bank.finaleSoundscape.stop();
      bank.finaleSoundscape.play();
      bank.finaleSoundscape.fade(0, 0.65, 1800);
      bank.atmosphericMusic.fade(bank.atmosphericMusic.volume(), 0.52, 2000);
    }
  }, [phase, replayCount]);

  return null;
}
