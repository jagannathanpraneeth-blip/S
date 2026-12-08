import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperienceStore } from '../store/useExperienceStore';

const FIREWORK_VERT = /* glsl */ `
  attribute vec3 aVel;
  attribute vec3 aColor;
  attribute float aDelay;
  attribute float aDuration;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uActive;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    if (uActive < 0.01) {
      vAlpha = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }

    float cycle = aDuration + 3.2;
    float localT = mod(max(0.0, uTime - aDelay), cycle);
    float normT = clamp(localT / aDuration, 0.0, 1.0);

    // Ballistic expansion with gentle air drag & gravity
    float drag = 1.0 - exp(-localT * 1.85);
    vec3 pos = position + aVel * drag * 2.4;
    pos.y -= 1.35 * localT * localT;

    float fadeIn = smoothstep(0.0, 0.08, normT);
    float fadeOut = 1.0 - smoothstep(0.45, 1.0, normT);
    float inBurst = localT < aDuration ? 1.0 : 0.0;
    vAlpha = fadeIn * fadeOut * inBurst * uActive;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * (1.0 - normT * 0.4) * uPixelRatio * (185.0 / max(18.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FIREWORK_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 28.0) + exp(-d * 6.5) * 0.45;
    gl_FragColor = vec4(vColor * 1.25, glow * vAlpha);
  }
`;

const WAVE_VERT = /* glsl */ `
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;

  varying float vAlpha;

  void main() {
    vec3 p = position;
    float rise = mod(uTime * aSpeed + aPhase * 3.0, 14.0);
    p.y += rise;
    p.x += sin(uTime * 0.9 + aPhase) * 0.65;
    p.z += cos(uTime * 0.7 + aPhase * 1.3) * 0.55;

    float env = sin((rise / 14.0) * 3.14159265);
    vAlpha = env * uOpacity * (0.65 + 0.35 * sin(uTime * 3.0 + aPhase));

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * uPixelRatio * (120.0 / max(8.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WAVE_FRAG = /* glsl */ `
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 24.0);
    gl_FragColor = vec4(1.0, 0.85, 0.52, glow * vAlpha);
  }
`;

export function FireworksSystem() {
  const fwMatRef = useRef<THREE.ShaderMaterial>(null);
  const waveMatRef = useRef<THREE.ShaderMaterial>(null);
  const activeRef = useRef(0);
  const startTimeRef = useRef<number | null>(null);

  const phase = useExperienceStore((s) => s.phase);
  const isFinale = phase === 'celebration_finale';

  const { fwGeo, fwUniforms, waveGeo, waveUniforms } = useMemo(() => {
    let seed = 771601;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // 6 distant graceful firework bursts
    const bursts = [
      { center: [-22, 16, -66], delay: 0.4, color: new THREE.Color('#ffd37a') },
      { center: [24, 18, -68], delay: 1.7, color: new THREE.Color('#ff94c8') },
      { center: [-10, 22, -72], delay: 3.1, color: new THREE.Color('#9cd1ff') },
      { center: [16, 15, -64], delay: 4.5, color: new THREE.Color('#ffe8a3') },
      { center: [-28, 20, -70], delay: 5.8, color: new THREE.Color('#d2a8ff') },
      { center: [8, 24, -74], delay: 7.0, color: new THREE.Color('#ffb870') },
    ];

    const perBurst = 85;
    const total = bursts.length * perBurst;
    const pos = new Float32Array(total * 3);
    const vel = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const delay = new Float32Array(total);
    const dur = new Float32Array(total);
    const size = new Float32Array(total);

    let idx = 0;
    for (const b of bursts) {
      for (let k = 0; k < perBurst; k++) {
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const speed = 2.6 + rand() * 2.4;

        pos[idx * 3] = b.center[0];
        pos[idx * 3 + 1] = b.center[1];
        pos[idx * 3 + 2] = b.center[2];

        vel[idx * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        vel[idx * 3 + 1] = Math.cos(phi) * speed + 0.6;
        vel[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

        col[idx * 3] = b.color.r;
        col[idx * 3 + 1] = b.color.g;
        col[idx * 3 + 2] = b.color.b;

        delay[idx] = b.delay;
        dur[idx] = 2.6 + rand() * 0.7;
        size[idx] = 2.6 + rand() * 2.2;
        idx++;
      }
    }

    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    fGeo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
    fGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    fGeo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    fGeo.setAttribute('aDuration', new THREE.BufferAttribute(dur, 1));
    fGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    // Observatory celebration particle wave (220 golden rising motes)
    const waveCount = 220;
    const wPos = new Float32Array(waveCount * 3);
    const wPhase = new Float32Array(waveCount);
    const wSpeed = new Float32Array(waveCount);
    const wSize = new Float32Array(waveCount);

    for (let i = 0; i < waveCount; i++) {
      const angle = rand() * Math.PI * 2;
      const r = 1.5 + rand() * 7.5;
      wPos[i * 3] = Math.cos(angle) * r;
      wPos[i * 3 + 1] = -0.3 + rand() * 2.0;
      wPos[i * 3 + 2] = Math.sin(angle) * r - 1.5;
      wPhase[i] = rand() * Math.PI * 2;
      wSpeed[i] = 0.65 + rand() * 0.9;
      wSize[i] = 2.2 + rand() * 2.6;
    }

    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    wGeo.setAttribute('aPhase', new THREE.BufferAttribute(wPhase, 1));
    wGeo.setAttribute('aSpeed', new THREE.BufferAttribute(wSpeed, 1));
    wGeo.setAttribute('aSize', new THREE.BufferAttribute(wSize, 1));

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    return {
      fwGeo: fGeo,
      fwUniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uActive: { value: 0 },
      },
      waveGeo: wGeo,
      waveUniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uOpacity: { value: 0 },
      },
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (isFinale) {
      if (startTimeRef.current === null) startTimeRef.current = t;
      activeRef.current = THREE.MathUtils.lerp(activeRef.current, 1.0, dt * 2.0);
    } else {
      startTimeRef.current = null;
      activeRef.current = THREE.MathUtils.lerp(activeRef.current, 0.0, dt * 4.0);
    }

    const localTime = startTimeRef.current !== null ? t - startTimeRef.current : 0;

    if (fwMatRef.current) {
      fwMatRef.current.uniforms.uTime.value = localTime;
      fwMatRef.current.uniforms.uActive.value = activeRef.current;
    }
    if (waveMatRef.current) {
      waveMatRef.current.uniforms.uTime.value = t;
      waveMatRef.current.uniforms.uOpacity.value = activeRef.current * 0.9;
    }
  });

  return (
    <group>
      <points geometry={fwGeo} frustumCulled={false}>
        <shaderMaterial
          ref={fwMatRef}
          vertexShader={FIREWORK_VERT}
          fragmentShader={FIREWORK_FRAG}
          uniforms={fwUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <points geometry={waveGeo} frustumCulled={false}>
        <shaderMaterial
          ref={waveMatRef}
          vertexShader={WAVE_VERT}
          fragmentShader={WAVE_FRAG}
          uniforms={waveUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
