import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

    // Linear-space values calibrated for ACESFilmic + sRGB output -> deep velvety midnight blue
    vec3 nadir = vec3(0.0005, 0.001, 0.004);
    vec3 horizon = vec3(0.007, 0.018, 0.072);
    vec3 midSky = vec3(0.0022, 0.0065, 0.030);
    vec3 zenith = vec3(0.0006, 0.0018, 0.009);

    vec3 col = mix(nadir, horizon, smoothstep(0.32, 0.52, h));
    col = mix(col, midSky, smoothstep(0.50, 0.68, h));
    col = mix(col, zenith, smoothstep(0.66, 0.96, h));

    // Subtle galactic nebula band arcing through the northern sky
    float band = exp(-pow((d.y - 0.34 + d.x * 0.25) * 3.1, 2.0));
    float neb = fbm(d * 3.4 + vec3(uTime * 0.004, 0.0, 0.0));
    float neb2 = fbm(d * 6.5 - vec3(0.0, uTime * 0.003, 0.0));
    vec3 nebViolet = vec3(0.025, 0.012, 0.078);
    vec3 nebCyan = vec3(0.010, 0.032, 0.088);
    vec3 nebGold = vec3(0.055, 0.028, 0.018);

    col += nebViolet * band * smoothstep(0.40, 0.85, neb) * 0.45;
    col += nebCyan * band * smoothstep(0.48, 0.90, neb2) * 0.32;
    col += nebGold * band * smoothstep(0.65, 0.95, neb * neb2 * 1.8) * 0.25;

    // Soft subtle glow near distant moon direction (-0.32, 0.28, -0.90)
    vec3 moonDir = normalize(vec3(-0.32, 0.28, -0.90));
    float moonHalo = pow(max(0.0, dot(d, moonDir)), 28.0);
    col += vec3(0.025, 0.042, 0.095) * moonHalo * 0.45;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function buildMountainGeometry(seed: number, width: number, depth: number, amp: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 96, 28);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nz = (z + depth * 0.5) / depth; // 0..1 back-to-front
    const ridge =
      Math.sin(x * 0.048 + seed) * 0.55 +
      Math.sin(x * 0.115 + seed * 2.1) * 0.32 +
      Math.cos(x * 0.24 - z * 0.09 + seed) * 0.16;
    const envelope = Math.sin(Math.min(1, Math.max(0, nz)) * Math.PI);
    const height = Math.max(0, (ridge * 0.5 + 0.55) * amp * envelope);
    pos.setY(i, height);

    // Subtle mist-to-ridge gradient
    const t = Math.min(1, height / (amp * 0.85));
    const c = new THREE.Color().setRGB(
      0.03 + t * 0.06,
      0.055 + t * 0.09,
      0.16 + t * 0.16,
    );
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function Lantern({
  position,
  scale = 1,
  phase = 0,
  lightIntensity = 1.6,
}: {
  position: [number, number, number];
  scale?: number;
  phase?: number;
  lightIntensity?: number;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker =
      1 +
      Math.sin(t * 5.2 + phase) * 0.06 +
      Math.sin(t * 11.7 + phase * 1.9) * 0.035;
    if (lightRef.current) {
      lightRef.current.intensity = lightIntensity * flicker;
    }
    if (flameRef.current) {
      flameRef.current.scale.setScalar(0.95 + flicker * 0.08);
    }
  });

  return (
    <group position={position} scale={scale}>
      {/* Brass base & cap */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.14, 0.17, 0.07, 8]} />
        <meshStandardMaterial color="#3c2a1d" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <coneGeometry args={[0.17, 0.14, 8]} />
        <meshStandardMaterial color="#3c2a1d" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Glowing glass cage */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.11, 0.095, 0.28, 6]} />
        <meshStandardMaterial
          color="#ffcf7d"
          emissive="#ff9c38"
          emissiveIntensity={2.1}
          transparent
          opacity={0.9}
          roughness={0.2}
        />
      </mesh>
      {/* Inner warm flame core */}
      <mesh ref={flameRef} position={[0, 0.21, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color="#fff3cf" />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, 0.24, 0]}
        color="#ffaa52"
        intensity={lightIntensity}
        distance={8.5}
        decay={1.8}
      />
    </group>
  );
}

function GlowingFlowers() {
  const flowerCount = 86;
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const blossomRef = useRef<THREE.InstancedMesh>(null);

  const flowerData = useMemo(() => {
    const items: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      phase: number;
      color: THREE.Color;
    }> = [];
    const palette = ['#ff74b5', '#e57cff', '#ffa2cd', '#ff87c2', '#d688ff'];
    for (let i = 0; i < flowerCount; i++) {
      let x = 0;
      let y = 0.04;
      let z = 0;
      if (i < 52) {
        // Lush flower border along the curved stone parapet (visible right beside Cherry & lanterns!)
        const angle = -Math.PI * 0.86 + (i / 51) * Math.PI * 0.72;
        const r = 5.15 + ((i * 29) % 10) * 0.055;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = 0.22 + ((i * 11) % 5) * 0.06;
      } else {
        // Along stone walking path flanks
        const side = i % 2 === 0 ? -1 : 1;
        const t = (i - 52) / 33;
        z = 5.4 + t * 6.0;
        x = side * (1.18 + ((i * 17) % 7) * 0.14) - t * 0.4;
        y = -t * 0.24;
      }
      items.push({
        x,
        y,
        z,
        scale: 0.85 + ((i * 13) % 7) * 0.09,
        phase: i * 0.63,
        color: new THREE.Color(palette[i % palette.length]),
      });
    }
    return items;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    if (!leafRef.current || !blossomRef.current) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < flowerData.length; i++) {
      const f = flowerData[i];
      const sway = Math.sin(t * 1.45 + f.phase) * 0.07;
      dummy.position.set(f.x, f.y + 0.08 * f.scale, f.z);
      dummy.rotation.set(sway * 0.4, f.phase, sway * 0.5);
      dummy.scale.set(1.3 * f.scale, 0.75 * f.scale, 1.3 * f.scale);
      dummy.updateMatrix();
      leafRef.current.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        f.x + sway * 0.14,
        f.y + 0.22 * f.scale,
        f.z + sway * 0.08,
      );
      dummy.rotation.set(sway * 0.5, f.phase, sway);
      dummy.scale.set(1.15 * f.scale, 0.55 * f.scale, 1.15 * f.scale);
      dummy.updateMatrix();
      blossomRef.current.setMatrixAt(i, dummy.matrix);
      blossomRef.current.setColorAt(i, f.color);
    }
    leafRef.current.instanceMatrix.needsUpdate = true;
    blossomRef.current.instanceMatrix.needsUpdate = true;
    if (blossomRef.current.instanceColor) blossomRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={leafRef} args={[undefined, undefined, flowerCount]}>
        <dodecahedronGeometry args={[0.14, 1]} />
        <meshStandardMaterial color="#193b2e" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={blossomRef} args={[undefined, undefined, flowerCount]}>
        <torusKnotGeometry args={[0.075, 0.032, 24, 6, 2, 3]} />
        <meshStandardMaterial
          color="#ffb7dc"
          emissive="#ff6bb5"
          emissiveIntensity={1.15}
          roughness={0.38}
        />
      </instancedMesh>
    </group>
  );
}

function SwayingTrees() {
  const treePositions = useMemo(
    () =>
      [
        [-8.2, -0.4, 3.8, 1.1],
        [-9.4, -0.6, -1.5, 1.3],
        [-7.8, -0.7, -5.8, 1.0],
        [8.4, -0.4, 2.5, 1.2],
        [9.5, -0.6, -2.8, 1.35],
        [7.6, -0.7, -6.2, 0.95],
        [-4.9, -0.5, 9.2, 1.15],
        [4.6, -0.5, 9.5, 1.2],
      ] as Array<[number, number, number, number]>,
    [],
  );

  const foliageRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    foliageRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      grp.rotation.z = Math.sin(t * 0.9 + idx * 1.1) * 0.035;
      grp.rotation.x = Math.cos(t * 0.7 + idx * 0.7) * 0.02;
    });
  });

  return (
    <group>
      {treePositions.map(([x, y, z, sc], idx) => (
        <group key={idx} position={[x, y, z]} scale={sc}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.1, 0.18, 1.8, 7]} />
            <meshStandardMaterial color="#211828" roughness={0.92} />
          </mesh>
          <group
            ref={(el) => {
              foliageRefs.current[idx] = el;
            }}
            position={[0, 1.6, 0]}
          >
            <mesh position={[0, 0.5, 0]}>
              <coneGeometry args={[1.05, 2.1, 8]} />
              <meshStandardMaterial color="#10253a" roughness={0.88} />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <coneGeometry args={[0.8, 1.7, 8]} />
              <meshStandardMaterial color="#142d46" roughness={0.86} />
            </mesh>
            <mesh position={[0, 2.25, 0]}>
              <coneGeometry args={[0.52, 1.3, 8]} />
              <meshStandardMaterial color="#183755" roughness={0.85} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function DriftingClouds() {
  const cloudGroupRef = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () => [
      { pos: [-26, -2.5, -48] as [number, number, number], scale: [18, 4.5, 6] as [number, number, number], op: 0.22 },
      { pos: [18, -3.2, -52] as [number, number, number], scale: [22, 5.2, 7] as [number, number, number], op: 0.2 },
      { pos: [-6, -5.0, -64] as [number, number, number], scale: [28, 6.0, 8] as [number, number, number], op: 0.17 },
      { pos: [34, -1.5, -58] as [number, number, number], scale: [16, 4.0, 5] as [number, number, number], op: 0.19 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    if (!cloudGroupRef.current) return;
    const t = clock.getElapsedTime();
    cloudGroupRef.current.children.forEach((child, idx) => {
      child.position.x += Math.sin(t * 0.08 + idx) * 0.004;
      child.position.y += Math.cos(t * 0.12 + idx) * 0.0015;
    });
  });

  return (
    <group ref={cloudGroupRef}>
      {clouds.map((c, idx) => (
        <group key={idx} position={c.pos}>
          <mesh scale={c.scale}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#3c4678" transparent opacity={c.op} depthWrite={false} />
          </mesh>
          <mesh position={[c.scale[0] * 0.4, -0.4, 0.5]} scale={[c.scale[0] * 0.6, c.scale[1] * 0.75, c.scale[2] * 0.7]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshBasicMaterial color="#594a85" transparent opacity={c.op * 0.85} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function ObservatoryEnvironment() {
  const skyMatRef = useRef<THREE.ShaderMaterial>(null);

  const skyUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const ridgeNear = useMemo(() => buildMountainGeometry(1.4, 180, 38, 12.5), []);
  const ridgeFar = useMemo(() => buildMountainGeometry(4.8, 260, 52, 22.0), []);

  // Balustrade pillars along north curved wall
  const pillars = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI * 0.88 + (i / 8) * Math.PI * 0.76;
      pts.push([Math.cos(a) * 5.65, 0.55, Math.sin(a) * 5.65]);
    }
    return pts;
  }, []);

  // Stone path slabs leading from south up to platform
  const pathSlabs = useMemo(() => {
    const slabs: Array<{ pos: [number, number, number]; rotY: number; w: number; d: number }> = [];
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      slabs.push({
        pos: [Math.sin(t * 1.4) * -0.45, -t * 0.38 - 0.02, 5.8 + t * 6.0],
        rotY: (i % 2 === 0 ? 1 : -1) * 0.06,
        w: 1.55 + (i % 3) * 0.14,
        d: 0.72,
      });
    }
    return slabs;
  }, []);

  useFrame(({ clock }) => {
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <group>
      {/* Night atmospheric fog */}
      <fog attach="fog" args={['#020618', 56, 185]} />

      {/* Global moonlight + warm fill */}
      <ambientLight intensity={0.28} color="#4d68a8" />
      <hemisphereLight args={['#4664a8', '#151226', 0.45]} />
      <directionalLight
        position={[-28, 30, -65]}
        intensity={0.95}
        color="#a7c4ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />

      {/* Sky Dome */}
      <mesh scale={190}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_VERTEX_SHADER}
          fragmentShader={SKY_FRAGMENT_SHADER}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle Distant Moon tucked softly to upper-left */}
      <group position={[-46, 31, -110]}>
        <mesh>
          <sphereGeometry args={[2.6, 32, 32]} />
          <meshBasicMaterial color="#dce8ff" />
        </mesh>
        <mesh position={[0, 0, -0.5]}>
          <planeGeometry args={[12, 12]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
            fragmentShader={`varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float g = exp(-d * d * 5.0) * smoothstep(1.0, 0.25, d); gl_FragColor = vec4(0.35, 0.55, 0.95, g * 0.26); }`}
          />
        </mesh>
      </group>

      {/* Rolling Distant Mountain Ridges */}
      <mesh geometry={ridgeNear} position={[0, -9.5, -56]}>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh geometry={ridgeFar} position={[6, -12.0, -96]}>
        <meshStandardMaterial vertexColors roughness={0.95} metalness={0.02} />
      </mesh>

      {/* Distant Citadel Observatory Silhouette on Far Right Ridge */}
      <group position={[46, -2.5, -82]} scale={1.15}>
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[3.4, 4.0, 4.4, 12]} />
          <meshStandardMaterial color="#182246" roughness={0.85} />
        </mesh>
        <mesh position={[0, 5.2, 0]}>
          <sphereGeometry args={[3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#223060" roughness={0.75} />
        </mesh>
        <mesh position={[-4.5, 1.8, 0.8]}>
          <cylinderGeometry args={[1.1, 1.3, 4.0, 10]} />
          <meshStandardMaterial color="#182246" roughness={0.85} />
        </mesh>
        <mesh position={[4.2, 1.5, 1.0]}>
          <cylinderGeometry args={[1.2, 1.4, 3.6, 10]} />
          <meshStandardMaterial color="#182246" roughness={0.85} />
        </mesh>
        <pointLight position={[0, 3.5, 2.5]} color="#ffbe6e" intensity={4.0} distance={22} />
      </group>

      {/* Drifting Clouds */}
      <DriftingClouds />

      {/* Hilltop Mound Base */}
      <mesh position={[0, -2.4, 1.5]} receiveShadow>
        <cylinderGeometry args={[8.4, 15.5, 4.8, 40]} />
        <meshStandardMaterial color="#141e33" roughness={0.95} />
      </mesh>

      {/* Stone Observatory Platform */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <cylinderGeometry args={[6.1, 6.4, 0.28, 48]} />
        <meshStandardMaterial color="#2a2d42" roughness={0.88} />
      </mesh>

      {/* Warm Wooden Observatory Deck */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[5.05, 5.1, 0.08, 40]} />
        <meshStandardMaterial color="#3c261c" roughness={0.78} />
      </mesh>
      {/* Subtle brass inlay ring */}
      <mesh position={[0, 0.082, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.45, 3.54, 48]} />
        <meshStandardMaterial color="#b48a46" metalness={0.75} roughness={0.32} />
      </mesh>

      {/* Curved Stone Parapet & Pillars along North Rim */}
      <mesh position={[0, 0.42, 0]} rotation={[0, Math.PI * 0.12, 0]}>
        <cylinderGeometry args={[5.68, 5.75, 0.72, 36, 1, true, Math.PI * 0.56, Math.PI * 0.88]} />
        <meshStandardMaterial color="#30324a" roughness={0.86} side={THREE.DoubleSide} />
      </mesh>
      {pillars.map(([px, py, pz], idx) => (
        <group key={idx} position={[px, py, pz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.42, 1.05, 0.42]} />
            <meshStandardMaterial color="#363952" roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.5, 0.1, 0.5]} />
            <meshStandardMaterial color="#464968" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Warm Lanterns on Key Pillars & Path */}
      <Lantern position={[-2.95, 1.12, -4.85]} phase={0.4} lightIntensity={2.3} />
      <Lantern position={[2.95, 1.12, -4.85]} phase={1.7} lightIntensity={2.3} />
      <Lantern position={[-5.35, 1.12, -1.8]} phase={2.9} lightIntensity={1.6} />
      <Lantern position={[5.35, 1.12, -1.8]} phase={4.1} lightIntensity={1.6} />
      <Lantern position={[-1.4, 0.02, 6.2]} scale={0.82} phase={0.9} lightIntensity={1.3} />
      <Lantern position={[1.4, 0.02, 6.2]} scale={0.82} phase={3.3} lightIntensity={1.3} />

      {/* Left Observatory Balcony Arch, Hanging Lantern, Bookshelf & Glowing Star Lamp (Framed in Finale!) */}
      <group position={[-2.95, 0.04, -1.75]} rotation={[0, 0.55, 0]}>
        <mesh position={[0, 1.55, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.28, 3.1, 14]} />
          <meshStandardMaterial color="#383952" roughness={0.82} />
        </mesh>
        {/* Solid horizontal beam connecting column to arch */}
        <mesh position={[0.42, 2.95, 0]} castShadow>
          <boxGeometry args={[1.05, 0.16, 0.24]} />
          <meshStandardMaterial color="#443235" roughness={0.78} />
        </mesh>
        {/* Curved upper balcony arch anchored onto pillar & beam */}
        <mesh position={[0.88, 2.55, 0.04]} rotation={[0, 0, 0.15]}>
          <torusGeometry args={[0.72, 0.09, 10, 24, Math.PI * 0.58]} />
          <meshStandardMaterial color="#48363a" emissive="#6e421d" emissiveIntensity={0.4} roughness={0.75} />
        </mesh>
        <Lantern position={[0.92, 2.22, 0.1]} scale={0.95} phase={2.2} lightIntensity={2.5} />

        {/* Wooden bookshelf ledge with antique books & glowing 5-pointed star lamp */}
        <mesh position={[0.42, 0.54, 0.45]}>
          <boxGeometry args={[0.98, 0.08, 0.42]} />
          <meshStandardMaterial color="#4a2e1e" roughness={0.75} />
        </mesh>
        {/* Stacked books */}
        <mesh position={[0.2, 0.62, 0.45]} rotation={[0, 0.18, 0]}>
          <boxGeometry args={[0.28, 0.07, 0.22]} />
          <meshStandardMaterial color="#5c2832" roughness={0.75} />
        </mesh>
        <mesh position={[0.22, 0.68, 0.46]} rotation={[0, -0.1, 0]}>
          <boxGeometry args={[0.24, 0.06, 0.19]} />
          <meshStandardMaterial color="#2a4459" roughness={0.75} />
        </mesh>
        {/* Glowing golden star lamp */}
        <group position={[0.64, 0.72, 0.45]} rotation={[0, 0.3, 0]}>
          <mesh>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color="#ffe5a3"
              emissive="#ffb84d"
              emissiveIntensity={2.0}
              roughness={0.2}
            />
          </mesh>
          <mesh rotation={[0, 0, Math.PI * 0.25]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial
              color="#ffe5a3"
              emissive="#ffb84d"
              emissiveIntensity={2.0}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Warm golden rim light illuminating character & Cherry from the left balcony */}
        <pointLight position={[0.95, 1.35, 0.3]} color="#ffb35c" intensity={2.6} distance={7.5} decay={1.7} />
      </group>

      {/* Stone Walking Path */}
      {pathSlabs.map((slab, idx) => (
        <mesh key={idx} position={slab.pos} rotation={[0, slab.rotY, 0]} receiveShadow>
          <boxGeometry args={[slab.w, 0.1, slab.d]} />
          <meshStandardMaterial color="#2f334b" roughness={0.9} />
        </mesh>
      ))}

      {/* Glowing Flowers & Swaying Trees */}
      <GlowingFlowers />
      <SwayingTrees />
    </group>
  );
}
