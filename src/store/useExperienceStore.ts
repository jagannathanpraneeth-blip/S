import { create } from 'zustand';
import type { JoystickInput, ScenePhase } from '../types/experience';

interface ExperienceState {
  phase: ScenePhase;
  hasStarted: boolean;
  isPaused: boolean;
  introLineIndex: number; // 0 = none, 1 = first line, 2 = second line
  nearTelescope: boolean;
  constellationProgress: number; // 0..1 driven by ConstellationAnimator
  goldenWaveProgress: number; // -0.2..1.4 sweep across portrait
  birthdayStage: number; // 0..4 (0=hidden, 1=HAPPY BIRTHDAY, 2=SANIA, 3=subtitle, 4=date)
  showFinalMessage: boolean;
  replayCount: number;

  // Player & input state
  playerPos: [number, number, number];
  playerYaw: number;
  isPlayerWalking: boolean;
  joystick: JoystickInput;
  orbitYawOffset: number;
  orbitPitchOffset: number;
  telescopePanX: number; // gentle mouse/touch pan inside optical view (-1..1)
  telescopePanY: number;

  // Audio state
  audioUnlocked: boolean;
  isMuted: boolean;
  masterVolume: number;

  // Actions
  startExperience: () => void;
  setPhase: (phase: ScenePhase) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setIntroLineIndex: (idx: number) => void;
  skipIntro: () => void;
  setNearTelescope: (near: boolean) => void;
  triggerTelescopeInteract: () => void;
  setConstellationProgress: (p: number) => void;
  setGoldenWaveProgress: (p: number) => void;
  setBirthdayStage: (s: number) => void;
  setShowFinalMessage: (show: boolean) => void;
  replayReveal: () => void;
  replayEntireExperience: () => void;

  setPlayerTransform: (pos: [number, number, number], yaw: number, walking: boolean) => void;
  setJoystick: (joy: JoystickInput) => void;
  addOrbitDelta: (dx: number, dy: number) => void;
  setTelescopePan: (x: number, y: number) => void;

  unlockAudio: () => void;
  toggleMute: () => void;
  setMasterVolume: (vol: number) => void;
}

export const INITIAL_PLAYER_POS: [number, number, number] = [0.0, 0.04, 5.4];
export const TELESCOPE_STAND_POS: [number, number, number] = [0.0, 0.04, -1.92];
export const TELESCOPE_BASE_POS: [number, number, number] = [0.0, 0.04, -3.15];

export const useExperienceStore = create<ExperienceState>((set, get) => ({
  phase: 'black_start',
  hasStarted: false,
  isPaused: false,
  introLineIndex: 0,
  nearTelescope: false,
  constellationProgress: 0,
  goldenWaveProgress: -0.25,
  birthdayStage: 0,
  showFinalMessage: false,
  replayCount: 0,

  playerPos: [...INITIAL_PLAYER_POS],
  playerYaw: Math.PI, // Facing north (-Z) toward telescope & sky
  isPlayerWalking: false,
  joystick: { x: 0, y: 0 },
  orbitYawOffset: 0,
  orbitPitchOffset: 0.16,
  telescopePanX: 0,
  telescopePanY: 0,

  audioUnlocked: false,
  isMuted: false,
  masterVolume: 0.72,

  startExperience: () =>
    set({
      hasStarted: true,
      audioUnlocked: true,
      phase: 'intro_cinematic',
      introLineIndex: 0,
    }),

  setPhase: (phase) => set({ phase }),

  setPaused: (isPaused) => set({ isPaused }),
  togglePaused: () => {
    const { hasStarted, isPaused } = get();
    if (!hasStarted) return;
    set({ isPaused: !isPaused });
  },

  setIntroLineIndex: (introLineIndex) => set({ introLineIndex }),

  skipIntro: () =>
    set({
      hasStarted: true,
      phase: 'explore',
      introLineIndex: 0,
      playerPos: [0.0, 0.04, 4.2],
      playerYaw: Math.PI,
    }),

  setNearTelescope: (nearTelescope) => set({ nearTelescope }),

  triggerTelescopeInteract: () => {
    const { phase, nearTelescope, isPaused } = get();
    if (isPaused) return;
    if (phase === 'explore' && nearTelescope) {
      set({
        phase: 'telescope_enter',
        nearTelescope: false,
        telescopePanX: 0,
        telescopePanY: 0,
        constellationProgress: 0,
        goldenWaveProgress: -0.25,
        birthdayStage: 0,
        showFinalMessage: false,
      });
    }
  },

  setConstellationProgress: (constellationProgress) => set({ constellationProgress }),
  setGoldenWaveProgress: (goldenWaveProgress) => set({ goldenWaveProgress }),
  setBirthdayStage: (birthdayStage) => set({ birthdayStage }),
  setShowFinalMessage: (showFinalMessage) => set({ showFinalMessage }),

  replayReveal: () =>
    set((s) => ({
      phase: 'telescope_enter',
      isPaused: false,
      constellationProgress: 0,
      goldenWaveProgress: -0.25,
      birthdayStage: 0,
      showFinalMessage: false,
      telescopePanX: 0,
      telescopePanY: 0,
      replayCount: s.replayCount + 1,
    })),

  replayEntireExperience: () =>
    set((s) => ({
      phase: 'intro_cinematic',
      hasStarted: true,
      isPaused: false,
      introLineIndex: 0,
      nearTelescope: false,
      playerPos: [...INITIAL_PLAYER_POS],
      playerYaw: Math.PI,
      orbitYawOffset: 0,
      orbitPitchOffset: 0.16,
      constellationProgress: 0,
      goldenWaveProgress: -0.25,
      birthdayStage: 0,
      showFinalMessage: false,
      telescopePanX: 0,
      telescopePanY: 0,
      replayCount: s.replayCount + 1,
    })),

  setPlayerTransform: (playerPos, playerYaw, isPlayerWalking) =>
    set({ playerPos, playerYaw, isPlayerWalking }),

  setJoystick: (joystick) => set({ joystick }),

  addOrbitDelta: (dx, dy) =>
    set((s) => ({
      orbitYawOffset: s.orbitYawOffset - dx * 0.0045,
      orbitPitchOffset: Math.max(-0.22, Math.min(0.65, s.orbitPitchOffset + dy * 0.0035)),
    })),

  setTelescopePan: (x, y) =>
    set({
      telescopePanX: Math.max(-1, Math.min(1, x)),
      telescopePanY: Math.max(-1, Math.min(1, y)),
    }),

  unlockAudio: () => set({ audioUnlocked: true }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(1, masterVolume)) }),
}));
