import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const STARFIELD_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vTwinkle = 0.58 + 0.42 * sin(uTime * aSpeed + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (155.0 / max(20.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STARFIELD_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 36.0);
    float halo = exp(-d * 6.5) * 0.45;
    float alpha = (core + halo) * vTwinkle;

    gl_FragColor = vec4(vColor * (0.9 + core * 0.6), alpha);
  }
`;

function ShootingStar({ delay, startPos, vel }: { delay: number; startPos: [number, number, number]; vel: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const cycle = 9.5;
    const t = (clock.getElapsedTime() + delay) % cycle;
    if (t < 1.35) {
      const p = t / 1.35;
      ref.current.visible = true;
      ref.current.position.set(
        startPos[0] + vel[0] * p,
        startPos[1] + vel[1] * p,
        startPos[2] + vel[2] * p,
      );
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(p * Math.PI) * 0.85;
    } else {
      ref.current.visible = false;
    }
  });

  return (
    <mesh ref={ref} rotation={[0, 0, 0.58]}>
      <boxGeometry args={[2.8, 0.045, 0.045]} />
      <meshBasicMaterial color="#ffe9bc" transparent opacity={0} />
    </mesh>
  );
}

export function Starfield({ count = 2600 }: { count?: number }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    // Deterministic seeded LCG
    let seed = 16012027;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const palette = [
      new THREE.Color('#fff4dc'),
      new THREE.Color('#dbe8ff'),
      new THREE.Color('#ffe0a8'),
      new THREE.Color('#c4d9ff'),
      new THREE.Color('#ffccd9'),
    ];

    for (let i = 0; i < count; i++) {
      // Distribute across upper celestial hemisphere
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(1 - v * 0.88); // mostly above horizon
      const radius = 85 + rand() * 55;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) - 6;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      const isBright = rand() > 0.91;
      sizes[i] = isBright ? 2.8 + rand() * 2.4 : 0.9 + rand() * 1.6;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.8 + rand() * 2.5;

      const c = palette[Math.floor(rand() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    return {
      geometry: geo,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    };
  }, [count]);

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <group>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          vertexShader={STARFIELD_VERT}
          fragmentShader={STARFIELD_FRAG}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <ShootingStar delay={1.2} startPos={[-28, 34, -74]} vel={[26, -12, 2]} />
      <ShootingStar delay={5.8} startPos={[22, 38, -78]} vel={[-24, -10, 3]} />
    </group>
  );
}
