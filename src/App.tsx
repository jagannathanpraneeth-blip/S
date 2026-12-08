import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { AudioManager } from './components/AudioManager';
import { BirthdayTypography } from './components/BirthdayTypography';
import { CherryCompanion } from './components/CherryCompanion';
import { CinematicOverlays } from './components/CinematicOverlays';
import { CinematicSequenceController } from './components/CinematicSequenceController';
import { ConstellationAnimator } from './components/ConstellationAnimator';
import { ConstellationPortrait } from './components/ConstellationPortrait';
import { FireworksSystem } from './components/FireworksSystem';
import { ObservatoryEnvironment } from './components/ObservatoryEnvironment';
import { PlayerCharacter } from './components/PlayerCharacter';
import { Starfield } from './components/Starfield';
import { TelescopeCamera } from './components/TelescopeCamera';
import { TelescopeInteraction } from './components/TelescopeInteraction';
import { TelescopeModel } from './components/TelescopeModel';

function ObservatoryScene() {
  const isMobile =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
    window.innerWidth < 768;

  return (
    <>
      <ObservatoryEnvironment />
      <Starfield count={isMobile ? 1600 : 2600} />
      <ConstellationPortrait />
      <BirthdayTypography />
      <FireworksSystem />
      <TelescopeModel />
      <PlayerCharacter />
      <CherryCompanion />
      <CinematicSequenceController />

      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.28}
          luminanceThreshold={0.84}
          luminanceSmoothing={0.38}
          mipmapBlur
        />
      </EffectComposer>
    </>
  );
}

export function App() {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: '#030614' }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 50, near: 0.1, far: 300, position: [10, 12, 18] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <Suspense fallback={null}>
          <ObservatoryScene />
        </Suspense>
      </Canvas>

      <ConstellationAnimator />
      <AudioManager />
      <TelescopeCamera />
      <TelescopeInteraction />
      <CinematicOverlays />
    </div>
  );
}

export default App;
