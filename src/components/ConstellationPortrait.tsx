import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import portraitAsset from '../assets/constellationPortrait.json';
import { useExperienceStore } from '../store/useExperienceStore';
import type { ConstellationPortraitData } from '../types/experience';

const PORTRAIT_STAR_VERT = /* glsl */ `
  attribute vec3 aStartPos;
  attribute float aSize;
  attribute float aBrightness;
  attribute float aColorTemp;
  attribute float aRevealTime;
  attribute float aTwinklePhase;
  attribute float aTwinkleSpeed;
  attribute float aLayerId; // 0=anchor, 1=facial, 2=silhouette

  uniform float uTime;
  uniform float uRevealProgress;
  uniform float uGoldenWave;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vColorTemp;
  varying float vWaveBoost;
  varying float vIsAnchor;

  void main() {
    vColorTemp = aColorTemp;
    vIsAnchor = aLayerId < 0.5 ? 1.0 : 0.0;

    float travelT = smoothstep(aRevealTime * 0.45, min(0.92, aRevealTime + 0.24), uRevealProgress);
    float easeTravel = 1.0 - pow(1.0 - travelT, 3.0);
    vec3 curPos = mix(aStartPos, position, easeTravel);
    float arc = sin(easeTravel * 3.14159265) * 0.14;
    curPos.z += arc;

    curPos.y += sin(uTime * 0.6 + aTwinklePhase) * 0.002 * easeTravel;

    float localReveal = smoothstep(max(0.0, aRevealTime - 0.14), aRevealTime + 0.12, uRevealProgress);
    float twinkle = 0.86 + 0.14 * sin(uTime * aTwinkleSpeed + aTwinklePhase);

    float diag = (position.x * 0.45 - position.y * 0.55) * 0.5 + 0.5;
    float waveDist = abs(diag - uGoldenWave);
    vWaveBoost = exp(-waveDist * waveDist * 26.0) * smoothstep(0.62, 0.90, uRevealProgress);

    vAlpha = localReveal * aBrightness * twinkle;

    float pop = 1.0 + exp(-pow((uRevealProgress - aRevealTime) * 8.5, 2.0)) * 0.25;
    float sizeScale = aLayerId > 0.5 && aLayerId < 1.5 ? 1.70 : aLayerId < 0.5 ? 2.95 : 1.95;

    vec4 mvPos = modelViewMatrix * vec4(curPos, 1.0);
    float basePoint = aSize * sizeScale * pop * (1.0 + vWaveBoost * 0.24);
    gl_PointSize = clamp(basePoint * uPixelRatio * (185.0 / max(15.0, -mvPos.z)), 1.5, 8.2);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PORTRAIT_STAR_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vColorTemp;
  varying float vWaveBoost;
  varying float vIsAnchor;

  void main() {
    if (vAlpha <= 0.01) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Ultra-crisp pinpoint core & minimal halo -> maximum facial clarity without muddy glare
    float core = exp(-d * d * 64.0);
    float halo = exp(-d * 15.0) * 0.09;
    float flareX = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 8.0);
    float flareY = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 8.0);
    float flare = (flareX + flareY) * (vIsAnchor * 0.85 + vWaveBoost * 0.28);

    vec3 coolStar = vec3(0.88, 0.93, 1.0);
    vec3 warmGold = vec3(1.0, 0.86, 0.58);
    vec3 col = mix(coolStar, warmGold, clamp(vColorTemp + vWaveBoost * 0.35, 0.0, 1.0));
    col = mix(col, vec3(1.0, 0.99, 0.96), core);

    float finalAlpha = clamp((core + halo + flare) * vAlpha * 0.88, 0.0, 1.0);
    gl_FragColor = vec4(col * (1.08 + vWaveBoost * 0.38), finalAlpha);
  }
`;

const LAYER_INDEX: Record<string, number> = {
  anchor: 0,
  facial: 1,
  silhouette: 2,
};

export function ConstellationPortrait() {
  const starMatRef = useRef<THREE.ShaderMaterial>(null);

  const data = portraitAsset as ConstellationPortraitData;

  const { starGeo, starUniforms } = useMemo(() => {
    const nStars = data.stars.length;
    const positions = new Float32Array(nStars * 3);
    const startPos = new Float32Array(nStars * 3);
    const sizes = new Float32Array(nStars);
    const brightness = new Float32Array(nStars);
    const colorTemp = new Float32Array(nStars);
    const revealTime = new Float32Array(nStars);
    const twinklePhase = new Float32Array(nStars);
    const twinkleSpeed = new Float32Array(nStars);
    const layerId = new Float32Array(nStars);

    let seed = 20270116;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < nStars; i++) {
      const s = data.stars[i];
      positions[i * 3] = s.x;
      positions[i * 3 + 1] = s.y;
      positions[i * 3 + 2] = s.z;

      const angle = rand() * Math.PI * 2;
      const spread = 0.45 + rand() * 1.15;
      startPos[i * 3] = s.x + Math.cos(angle) * spread;
      startPos[i * 3 + 1] = s.y + Math.sin(angle) * spread;
      startPos[i * 3 + 2] = s.z + (rand() - 0.5) * 0.8;

      sizes[i] = s.size;
      brightness[i] = s.brightness;
      colorTemp[i] = s.colorTemp;
      revealTime[i] = s.revealTime;
      twinklePhase[i] = s.twinklePhase;
      twinkleSpeed[i] = s.twinkleSpeed;
      layerId[i] = LAYER_INDEX[s.layer] ?? 2;
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sGeo.setAttribute('aStartPos', new THREE.BufferAttribute(startPos, 3));
    sGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    sGeo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
    sGeo.setAttribute('aColorTemp', new THREE.BufferAttribute(colorTemp, 1));
    sGeo.setAttribute('aRevealTime', new THREE.BufferAttribute(revealTime, 1));
    sGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(twinklePhase, 1));
    sGeo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(twinkleSpeed, 1));
    sGeo.setAttribute('aLayerId', new THREE.BufferAttribute(layerId, 1));

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    return {
      starGeo: sGeo,
      starUniforms: {
        uTime: { value: 0 },
        uRevealProgress: { value: 0 },
        uGoldenWave: { value: -0.25 },
        uPixelRatio: { value: pixelRatio },
      },
    };
  }, [data]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { constellationProgress, goldenWaveProgress } = useExperienceStore.getState();

    if (starMatRef.current) {
      starMatRef.current.uniforms.uTime.value = t;
      starMatRef.current.uniforms.uRevealProgress.value = constellationProgress;
      starMatRef.current.uniforms.uGoldenWave.value = goldenWaveProgress;
    }
  });

  // Positioned centre-left in the northern sky matching Reference Image 1 composition
  return (
    <group position={[-3.2, 22.2, -52]} rotation={[0.16, 0.04, 0]} scale={17.5}>
      <points geometry={starGeo} frustumCulled={false}>
        <shaderMaterial
          ref={starMatRef}
          vertexShader={PORTRAIT_STAR_VERT}
          fragmentShader={PORTRAIT_STAR_FRAG}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
