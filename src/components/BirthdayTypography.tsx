
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperienceStore } from '../store/useExperienceStore';

interface LineConfig {
  id: number;
  text: string;
  font: string;
  strokeWidth: number;
  yOffset: number;
  widthWorld: number;
  heightWorld: number;
  color: string;
  particleCount: number;
  starScale: number;
  hasHeartAndOrbit?: boolean;
  hasDividerRule?: boolean;
}

const LINES: LineConfig[] = [
  {
    id: 1,
    text: 'Happy Birthday',
    font: '400 200px "Great Vibes", "Cormorant Garamond", cursive',
    strokeWidth: 5,
    yOffset: 5.5,
    widthWorld: 16.5,
    heightWorld: 4.1,
    color: '#ffe4a6',
    particleCount: 820,
    starScale: 0.85,
  },
  {
    id: 2,
    text: 'Sania',
    font: '400 270px "Great Vibes", "Cormorant Garamond", cursive',
    strokeWidth: 6,
    yOffset: 2.35,
    widthWorld: 17.2,
    heightWorld: 5.2,
    color: '#fff2cc',
    particleCount: 1050,
    starScale: 0.92,
    hasHeartAndOrbit: true,
  },
  {
    id: 3,
    text: 'A little universe, just for you.',
    font: 'italic 600 100px "Cormorant Garamond", Georgia, serif',
    strokeWidth: 3,
    yOffset: -0.95,
    widthWorld: 15.8,
    heightWorld: 3.2,
    color: '#f5f5ff',
    particleCount: 420,
    starScale: 0.72,
  },
  {
    id: 4,
    text: '16 JANUARY 2027',
    font: '600 100px "Cormorant Garamond", Georgia, serif',
    strokeWidth: 3,
    yOffset: -2.85,
    widthWorld: 14.5,
    heightWorld: 2.6,
    color: '#ffd994',
    particleCount: 300,
    starScale: 0.7,
    hasDividerRule: true,
  },
  {
    id: 5,
    text: 'May you always find beautiful places,',
    font: '500 100px "Cormorant Garamond", Georgia, serif',
    strokeWidth: 2.5,
    yOffset: -5,
    widthWorld: 15.4,
    heightWorld: 2.5,
    color: '#f3f4ff',
    particleCount: 180,
    starScale: 0.62,
  },
  {
    id: 6,
    text: 'chase your dreams, and never stop smiling.',
    font: '500 100px "Cormorant Garamond", Georgia, serif',
    strokeWidth: 2.5,
    yOffset: -6.2,
    widthWorld: 16,
    heightWorld: 2.5,
    color: '#f3f4ff',
    particleCount: 180,
    starScale: 0.62,
  },
  {
    id: 7,
    text: 'From Praneeth',
    font: 'italic 600 100px "Cormorant Garamond", Georgia, serif',
    strokeWidth: 3,
    yOffset: -7.95,
    widthWorld: 13.8,
    heightWorld: 2.6,
    color: '#ffe0a3',
    particleCount: 180,
    starScale: 0.68,
  },
];

// --------------------------------------------------
// STAR PARTICLE VERTEX SHADER
// --------------------------------------------------

const TEXT_STAR_VERT = /* glsl */ `
  attribute vec3 aStartPos;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSparkle;

  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vSparkle;

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - p, 3.0);

    vec3 cur = mix(aStartPos, position, ease);

    float arc = sin(ease * 3.14159265) * 1.35;

    cur.y += arc * 0.45;
    cur.z += arc * 0.7;

    float twinkle =
      0.78 + 0.22 * sin(uTime * 2.8 + aPhase);

    vAlpha =
      smoothstep(0.02, 0.22, p) * twinkle;

    vSparkle = aSparkle;

    vec4 mvPos = modelViewMatrix * vec4(cur, 1.0);

    gl_PointSize = clamp(
      aSize * uPixelRatio *
      (82.0 / max(18.0, -mvPos.z)),
      1.4,
      6.0
    );

    gl_Position = projectionMatrix * mvPos;
  }
`;

// --------------------------------------------------
// STAR PARTICLE FRAGMENT SHADER
// --------------------------------------------------

const TEXT_STAR_FRAG = /* glsl */ `
  uniform vec3 uColor;

  varying float vAlpha;
  varying float vSparkle;

  void main() {
    if (vAlpha <= 0.01) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);

    if (d > 0.5) discard;

    float core = exp(-d * d * 56.0);
    float halo = exp(-d * 13.0) * 0.18;

    float flareX =
      exp(-abs(uv.y) * 28.0) *
      exp(-abs(uv.x) * 7.0);

    float flareY =
      exp(-abs(uv.x) * 28.0) *
      exp(-abs(uv.y) * 7.0);

    float flare =
      (flareX + flareY) * vSparkle * 0.8;

    vec3 col = mix(
      uColor,
      vec3(1.0, 0.99, 0.94),
      core
    );

    float alpha = clamp(
      (core + halo + flare) * vAlpha,
      0.0,
      1.0
    );

    gl_FragColor = vec4(col, alpha);
  }
`;

// --------------------------------------------------
// SOLID TYPOGRAPHY SHADERS
// --------------------------------------------------

const TEXT_CALLIGRAPHY_VERT = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const TEXT_CALLIGRAPHY_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uSweep;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);

    if (tex.a < 0.015) discard;

    // Correct left-to-right reveal.
    // At uSweep = 1.25, the entire text is visible.
    float reveal =
      1.0 - smoothstep(
        uSweep - 0.24,
        uSweep,
        vUv.x
      );

    float shimmer =
      1.0 +
      exp(-pow((vUv.x - uSweep) * 9.0, 2.0)) * 0.12;

    vec3 finalColor = tex.rgb * shimmer;

    gl_FragColor = vec4(
      finalColor,
      tex.a * uOpacity * reveal
    );
  }
`;

// --------------------------------------------------
// INDIVIDUAL ANIMATED TEXT LINE
// --------------------------------------------------

function StarWrittenLine({
  config,
  active,
}: {
  config: LineConfig;
  active: boolean;
}) {
  const progressRef = useRef(0);

  const starMatRef =
    useRef<THREE.ShaderMaterial>(null);

  const calliMatRef =
    useRef<THREE.ShaderMaterial>(null);

  const [fontsEpoch, setFontsEpoch] = useState(0);

  const starUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: {
        value: Math.min(
          window.devicePixelRatio || 1,
          2
        ),
      },
      uColor: {
        value: new THREE.Color(config.color),
      },
    }),
    [config.color],
  );

  const calliUniforms = useMemo(
    () => ({
      uMap: {
        value: null as THREE.Texture | null,
      },
      uOpacity: { value: 0 },
      uSweep: { value: 0 },
    }),
    [],
  );

  // Load fonts before generating canvas lettering.
  useEffect(() => {
    let alive = true;

    const loadFonts = async () => {
      try {
        if (document.fonts) {
          await Promise.all([
            document.fonts.load(
              '400 270px "Great Vibes"'
            ),
            document.fonts.load(
              '600 100px "Cormorant Garamond"'
            ),
            document.fonts.load(
              'italic 600 100px "Cormorant Garamond"'
            ),
            document.fonts.ready,
          ]);
        }
      } catch {
        // Fallback fonts remain available.
      }

      if (alive) {
        setFontsEpoch((n) => n + 1);
      }
    };

    loadFonts();

    return () => {
      alive = false;
    };
  }, []);

  // ------------------------------------------------
  // CREATE CANVAS TEXTURE AND STAR GEOMETRY
  // ------------------------------------------------

  const { calliTex, starGeo } = useMemo(() => {
    const cw = 2048;
    const ch = 512;

    const canvas = document.createElement('canvas');

    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, cw, ch);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = config.font;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const textCenterX =
      config.hasHeartAndOrbit
        ? cw * 0.45
        : cw * 0.5;

    // Main solid lettering.
    ctx.save();

    ctx.shadowColor = 'rgba(255, 190, 80, 0.85)';
    ctx.shadowBlur = 24;

    ctx.strokeStyle = config.color;
    ctx.lineWidth = config.strokeWidth;

    ctx.strokeText(
      config.text,
      textCenterX,
      ch * 0.5
    );

    ctx.fillStyle = config.color;

    ctx.fillText(
      config.text,
      textCenterX,
      ch * 0.5
    );

    // Bright inner layer for readability.
    ctx.shadowColor = 'rgba(255,255,255,0.35)';
    ctx.shadowBlur = 5;

    ctx.fillStyle = '#fffdf5';

    ctx.fillText(
      config.text,
      textCenterX,
      ch * 0.5
    );

    ctx.restore();

    // Decorative heart.
    if (config.hasHeartAndOrbit) {
      ctx.save();

      ctx.strokeStyle = '#ffe7ad';
      ctx.shadowColor = 'rgba(255, 200, 100, 0.9)';
      ctx.shadowBlur = 18;

      ctx.translate(cw * 0.69, ch * 0.34);

      ctx.lineWidth = 7.5;

      ctx.beginPath();

      ctx.moveTo(0, 42);

      ctx.bezierCurveTo(
        -52, -8,
        -64, -64,
        -26, -72
      );

      ctx.bezierCurveTo(
        -4, -76,
        0, -44,
        0, -34
      );

      ctx.bezierCurveTo(
        0, -44,
        4, -76,
        26, -72
      );

      ctx.bezierCurveTo(
        64, -64,
        52, -8,
        0, 42
      );

      ctx.stroke();

      ctx.restore();
    }

    // Date divider.
    if (config.hasDividerRule) {
      ctx.save();

      ctx.strokeStyle = 'rgba(255, 218, 148, 0.9)';
      ctx.lineWidth = 4;

      ctx.beginPath();

      ctx.moveTo(cw * 0.14, ch * 0.5);
      ctx.lineTo(cw * 0.29, ch * 0.5);

      ctx.moveTo(cw * 0.71, ch * 0.5);
      ctx.lineTo(cw * 0.86, ch * 0.5);

      ctx.stroke();

      ctx.restore();
    }

    // Sample text pixels for particle formation.
    const imgData = ctx.getImageData(
      0,
      0,
      cw,
      ch
    ).data;

    const hitPixels: Array<[number, number]> = [];

    for (let y = 0; y < ch; y += 4) {
      for (let x = 0; x < cw; x += 4) {
        const alpha =
          imgData[(y * cw + x) * 4 + 3];

        if (alpha > 120) {
          hitPixels.push([x, y]);
        }
      }
    }

    // Create texture.
    const tex = new THREE.CanvasTexture(canvas);

    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    // Deterministic random generator.
    let seed = config.id * 9973 + 2027;

    const rand = () => {
      seed =
        (seed * 1664525 + 1013904223) >>> 0;

      return seed / 0xffffffff;
    };

    const orbitCount =
      config.hasHeartAndOrbit ? 68 : 0;

    const count =
      config.particleCount + orbitCount;

    const targetPos =
      new Float32Array(count * 3);

    const startPos =
      new Float32Array(count * 3);

    const sizes =
      new Float32Array(count);

    const phases =
      new Float32Array(count);

    const sparkles =
      new Float32Array(count);

    // Generate lettering stars.
    for (
      let i = 0;
      i < config.particleCount;
      i++
    ) {
      let lx =
        (rand() - 0.5) * config.widthWorld;

      let ly =
        (rand() - 0.5) * config.heightWorld;

      if (hitPixels.length > 0) {
        const [px, py] =
          hitPixels[
            Math.floor(rand() * hitPixels.length)
          ];

        lx =
          (px / cw - 0.5) *
          config.widthWorld;

        ly =
          (0.5 - py / ch) *
          config.heightWorld;
      }

      targetPos[i * 3] = lx;

      targetPos[i * 3 + 1] = ly;

      targetPos[i * 3 + 2] =
        0.05 + (rand() - 0.5) * 0.06;

      // Stars arrive from outside the lettering.
      startPos[i * 3] =
        lx - 10 + (rand() - 0.4) * 14;

      startPos[i * 3 + 1] =
        ly + (rand() - 0.4) * 10;

      startPos[i * 3 + 2] =
        (rand() - 0.5) * 8;

      const hero = rand() > 0.89;

      sizes[i] = (
        hero
          ? 1.85 + rand() * 0.95
          : 0.8 + rand() * 0.55
      ) * config.starScale;

      phases[i] = rand() * Math.PI * 2;

      sparkles[i] = hero ? 1 : 0;
    }

    // Decorative orbit around Sania's name.
    for (let j = 0; j < orbitCount; j++) {
      const idx = config.particleCount + j;

      const t = j / (orbitCount - 1);

      const ang =
        0.35 + t * (Math.PI * 1.25);

      const rx = 4.6;
      const ry = 1.25;
      const tilt = -0.11;

      const ox = Math.cos(ang) * rx;
      const oy = Math.sin(ang) * ry;

      const lx =
        ox * Math.cos(tilt) -
        oy * Math.sin(tilt) -
        0.25;

      const ly =
        ox * Math.sin(tilt) +
        oy * Math.cos(tilt) -
        0.18;

      targetPos[idx * 3] = lx;
      targetPos[idx * 3 + 1] = ly;
      targetPos[idx * 3 + 2] = 0.08;

      startPos[idx * 3] = lx - 12;
      startPos[idx * 3 + 1] = ly + 4;
      startPos[idx * 3 + 2] = 3;

      const hero = j % 9 === 0;

      sizes[idx] = hero
        ? 2.2
        : 0.78 + (j % 3) * 0.25;

      phases[idx] = j * 0.4;

      sparkles[idx] = hero ? 1 : 0;
    }

    // Create GPU geometry.
    const sGeo = new THREE.BufferGeometry();

    sGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(targetPos, 3)
    );

    sGeo.setAttribute(
      'aStartPos',
      new THREE.BufferAttribute(startPos, 3)
    );

    sGeo.setAttribute(
      'aSize',
      new THREE.BufferAttribute(sizes, 1)
    );

    sGeo.setAttribute(
      'aPhase',
      new THREE.BufferAttribute(phases, 1)
    );

    sGeo.setAttribute(
      'aSparkle',
      new THREE.BufferAttribute(sparkles, 1)
    );

    return {
      calliTex: tex,
      starGeo: sGeo,
    };
  }, [config, fontsEpoch]);

  // ------------------------------------------------
  // CONNECT TEXTURE TO SHADER
  // ------------------------------------------------

  useEffect(() => {
    calliUniforms.uMap.value = calliTex;

    if (calliMatRef.current) {
      calliMatRef.current.uniforms.uMap.value =
        calliTex;

      calliMatRef.current.needsUpdate = true;
    }

    return () => {
      calliTex.dispose();
      starGeo.dispose();
    };
  }, [calliTex, starGeo, calliUniforms]);

  // ------------------------------------------------
  // ANIMATION
  // ------------------------------------------------

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);

    const target = active ? 1 : 0;

    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      target,
      Math.min(
        1,
        dt * (active ? 3.6 : 2.5)
      )
    );

    const p = progressRef.current;

    if (starMatRef.current) {
      starMatRef.current.uniforms.uProgress.value =
        p;

      starMatRef.current.uniforms.uTime.value =
        clock.getElapsedTime();
    }

    if (calliMatRef.current) {
      // Reveal the solid lettering.
      calliMatRef.current.uniforms.uOpacity.value =
        THREE.MathUtils.smoothstep(
          p,
          0.05,
          0.65
        );

      // Sweep from left to right.
      calliMatRef.current.uniforms.uSweep.value =
        p * 1.25;
    }
  });

  return (
    <group position={[0, config.yOffset, 0]}>
      {/* SOLID, READABLE TEXT LAYER */}
      <mesh
        position={[0, 0, 0.12]}
        renderOrder={10}
        frustumCulled={false}
      >
        <planeGeometry
          args={[
            config.widthWorld,
            config.heightWorld,
          ]}
        />

        <shaderMaterial
          ref={calliMatRef}
          vertexShader={TEXT_CALLIGRAPHY_VERT}
          fragmentShader={TEXT_CALLIGRAPHY_FRAG}
          uniforms={calliUniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.NormalBlending}
          toneMapped={false}
        />
      </mesh>

      {/* ANIMATED STAR LETTERING */}
      <points
        geometry={starGeo}
        frustumCulled={false}
        renderOrder={11}
      >
        <shaderMaterial
          ref={starMatRef}
          vertexShader={TEXT_STAR_VERT}
          fragmentShader={TEXT_STAR_FRAG}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

// --------------------------------------------------
// MAIN BIRTHDAY TYPOGRAPHY COMPONENT
// --------------------------------------------------

export function BirthdayTypography() {
  const phase = useExperienceStore(
    (s) => s.phase
  );

  const birthdayStage = useExperienceStore(
    (s) => s.birthdayStage
  );

  const visible =
    phase === 'birthday_message' ||
    phase === 'celebration_finale';

  if (!visible) return null;

  return (
    <group
      position={[17.8, 22.8, -50]}
      rotation={[0.14, -0.24, 0]}
      scale={1.36}
    >
      {LINES.map((line) => (
        <StarWrittenLine
          key={line.id}
          config={line}
          active={
            phase === 'celebration_finale' ||
            birthdayStage >= (
              line.id <= 4 ? line.id : 4
            )
          }
        />
      ))}
    </group>
  );
}
