/**
 * Procedural WAV Audio Synthesizer for Howler.js
 * Produces 100% original, royalty-free cinematic night ambience, atmospheric
 * felt-piano/pad music, telescope foley, star-reveal shimmer, and finale soundscape.
 */

function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): string {
  const length = left.length;
  const buffer = new ArrayBuffer(44 + length * 4);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length * 4, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 2, true); // Stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length * 4, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

/** Simple deterministic PRNG so audio buffers are reproducible. */
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** Apply short crossfade wrap at edges so loops are clickless. */
function crossfadeLoop(left: Float32Array, right: Float32Array, fadeSamples: number) {
  const n = left.length;
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    const wIn = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const wOut = 1 - wIn;
    const j = n - fadeSamples + i;
    const lMix = left[i] * wIn + left[j] * wOut;
    const rMix = right[i] * wIn + right[j] * wOut;
    left[i] = lMix;
    right[i] = rMix;
    left[j] = lMix;
    right[j] = rMix;
  }
}

export function createNightAmbienceWav(): string {
  const sr = 22050;
  const dur = 12;
  const n = sr * dur;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const rng = makeRng(101);

  // Soft brown/pink breeze
  let lpL = 0;
  let lpR = 0;
  let prevL = 0;
  let prevR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const windSwellL = 0.55 + 0.45 * Math.sin(t * 0.52 + 0.3) * Math.sin(t * 0.21);
    const windSwellR = 0.55 + 0.45 * Math.sin(t * 0.48 + 1.4) * Math.sin(t * 0.19);
    const wL = rng() * 2 - 1;
    const wR = rng() * 2 - 1;
    lpL = lpL * 0.985 + wL * 0.015;
    lpR = lpR * 0.985 + wR * 0.015;
    // Gentle high-pass to remove sub-rumble
    const breezeL = (lpL - prevL * 0.85) * 0.42 * windSwellL;
    const breezeR = (lpR - prevR * 0.85) * 0.42 * windSwellR;
    prevL = lpL;
    prevR = lpR;
    L[i] = breezeL;
    R[i] = breezeR;
  }

  // Distant crickets in soft stereo bursts
  const addCricketBurst = (startSec: number, pan: number, freq: number) => {
    const panL = Math.cos((pan + 1) * 0.25 * Math.PI);
    const panR = Math.sin((pan + 1) * 0.25 * Math.PI);
    for (let p = 0; p < 4; p++) {
      const pulseStart = Math.floor((startSec + p * 0.048) * sr);
      const pulseLen = Math.floor(0.026 * sr);
      for (let k = 0; k < pulseLen; k++) {
        const idx = (pulseStart + k) % n;
        const env = Math.sin((Math.PI * k) / pulseLen);
        const sig =
          (Math.sin(2 * Math.PI * freq * (k / sr)) +
            0.35 * Math.sin(2 * Math.PI * (freq * 1.03) * (k / sr))) *
          env *
          0.014;
        L[idx] += sig * panL;
        R[idx] += sig * panR;
      }
    }
  };

  const bursts = [
    [0.8, -0.55, 4180],
    [2.1, 0.65, 4340],
    [3.9, -0.45, 4190],
    [5.6, 0.58, 4320],
    [7.4, -0.62, 4170],
    [9.2, 0.5, 4350],
    [10.7, -0.35, 4210],
  ];
  for (const [s, p, f] of bursts) {
    addCricketBurst(s, p, f);
  }

  crossfadeLoop(L, R, Math.floor(sr * 0.8));
  return encodeWavStereo(L, R, sr);
}

function addSoftBellNote(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  freq: number,
  amp: number,
  durSec: number,
  pan: number,
) {
  const n = L.length;
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  const panL = Math.cos((pan + 1) * 0.25 * Math.PI);
  const panR = Math.sin((pan + 1) * 0.25 * Math.PI);

  for (let k = 0; k < len; k++) {
    const idx = (startIdx + k) % n;
    const t = k / sr;
    const attack = Math.min(1, t / 0.045);
    const decay = Math.exp(-t * (2.6 / durSec));
    const env = attack * decay;
    const tone =
      Math.sin(2 * Math.PI * freq * t) +
      0.24 * Math.sin(2 * Math.PI * freq * 2.0 * t) * Math.exp(-t * 1.6) +
      0.08 * Math.sin(2 * Math.PI * freq * 3.0 * t) * Math.exp(-t * 2.5);
    const sample = tone * env * amp;
    L[idx] += sample * panL;
    R[idx] += sample * panR;
  }
}

export function createAtmosphericMusicWav(): string {
  const sr = 22050;
  const dur = 24;
  const n = sr * dur;
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  // Warm celestial string-pad chords (Dmaj7 -> Bm9 -> Gmaj7 -> A6) over 24s
  const chords: Array<[number, number, number[]]> = [
    [0, 6, [146.83, 220.0, 277.18, 329.63, 369.99]], // Dmaj7
    [6, 6, [123.47, 185.0, 246.94, 293.66, 369.99]], // Bm9
    [12, 6, [98.0, 196.0, 246.94, 293.66, 369.99]], // Gmaj7
    [18, 6, [110.0, 220.0, 277.18, 329.63, 440.0]], // A6
  ];

  for (const [cStart, cDur, freqs] of chords) {
    const startIdx = Math.floor(cStart * sr);
    const len = Math.floor(cDur * sr);
    for (let k = 0; k < len; k++) {
      const idx = (startIdx + k) % n;
      const t = k / sr;
      const env = Math.sin((Math.PI * k) / len);
      let sL = 0;
      let sR = 0;
      for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
        const f = freqs[fIdx];
        // Subtle warm chorus detune
        sL += Math.sin(2 * Math.PI * (f * 0.9985) * t + fIdx);
        sR += Math.sin(2 * Math.PI * (f * 1.0015) * t + fIdx * 1.3);
      }
      const scale = (env * 0.042) / freqs.length;
      L[idx] += sL * scale;
      R[idx] += sR * scale;
    }
  }

  // Delicate felt-piano / celesta arpeggio melody
  const melody: Array<[number, number, number, number]> = [
    // Bar 1 (Dmaj7)
    [0.2, 587.33, 3.2, -0.25],
    [1.0, 739.99, 3.0, 0.15],
    [1.8, 880.0, 3.4, 0.3],
    [3.0, 659.25, 3.2, -0.1],
    [4.4, 554.37, 3.4, 0.2],
    // Bar 2 (Bm9)
    [6.2, 587.33, 3.2, -0.2],
    [7.2, 739.99, 3.0, 0.25],
    [8.2, 1108.73, 3.5, -0.15],
    [9.6, 880.0, 3.2, 0.1],
    [10.8, 739.99, 3.0, -0.25],
    // Bar 3 (Gmaj7)
    [12.2, 493.88, 3.4, 0.2],
    [13.2, 587.33, 3.0, -0.2],
    [14.2, 739.99, 3.4, 0.25],
    [15.6, 987.77, 3.5, -0.1],
    [17.0, 880.0, 3.0, 0.15],
    // Bar 4 (A6)
    [18.2, 659.25, 3.4, -0.2],
    [19.4, 739.99, 3.0, 0.2],
    [20.6, 880.0, 3.6, -0.1],
    [22.2, 659.25, 3.2, 0.25],
  ];

  for (const [start, freq, d, pan] of melody) {
    addSoftBellNote(L, R, sr, start, freq, 0.085, d, pan);
  }

  crossfadeLoop(L, R, Math.floor(sr * 1.2));
  return encodeWavStereo(L, R, sr);
}

export function createTelescopeClickWav(): string {
  const sr = 22050;
  const dur = 1.1;
  const n = Math.floor(sr * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const rng = makeRng(42);

  // Brass mechanical latch click + smooth optical focus hum
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let sig = 0;
    if (t < 0.09) {
      const clickEnv = Math.exp(-t * 55);
      sig += (Math.sin(2 * Math.PI * 320 * t) + 0.5 * (rng() * 2 - 1)) * clickEnv * 0.22;
    }
    if (t > 0.12 && t < 0.36) {
      const gearT = t - 0.12;
      sig += Math.sin(2 * Math.PI * 520 * gearT) * Math.exp(-gearT * 28) * 0.09;
    }
    L[i] = sig;
    R[i] = sig;
  }
  addSoftBellNote(L, R, sr, 0.18, 587.33, 0.06, 0.85, 0.0);
  addSoftBellNote(L, R, sr, 0.34, 880.0, 0.045, 0.72, 0.18);

  return encodeWavStereo(L, R, sr);
}

export function createStarRevealWav(): string {
  const sr = 22050;
  const dur = 9.5;
  const n = Math.floor(sr * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  // Rising shimmering pad + crystalline constellation chimes timed to 8.5s reveal
  const shimmerNotes: Array<[number, number, number]> = [
    [0.4, 587.33, -0.4],
    [1.1, 739.99, 0.35],
    [1.9, 880.0, -0.25],
    [2.7, 1108.73, 0.4],
    [3.5, 1174.66, -0.35],
    [4.4, 1479.98, 0.3],
    [5.2, 1760.0, -0.2],
    [6.1, 1318.51, 0.35],
    [6.8, 1479.98, -0.3],
    [7.4, 1760.0, 0.2],
    [7.8, 2217.46, -0.15],
  ];

  for (const [st, f, pan] of shimmerNotes) {
    addSoftBellNote(L, R, sr, st, f, 0.062, 2.4, pan);
  }

  // Warm rising harmonic bloom wave peaking around 7.5s
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const swell = Math.pow(Math.sin((Math.PI * Math.min(t, 9.0)) / 9.0), 1.6);
    const pad =
      (Math.sin(2 * Math.PI * 293.66 * t) +
        0.7 * Math.sin(2 * Math.PI * 440.0 * t) +
        0.5 * Math.sin(2 * Math.PI * 554.37 * t)) *
      0.028 *
      swell;
    L[i] += pad;
    R[i] += pad;
  }

  return encodeWavStereo(L, R, sr);
}

export function createFinaleSoundscapeWav(): string {
  const sr = 22050;
  const dur = 14.0;
  const n = Math.floor(sr * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const rng = makeRng(2027);

  // Gentle distant firework blooms (warm soft low thump + sparkling tail)
  const bursts: Array<[number, number]> = [
    [0.6, -0.45],
    [2.3, 0.5],
    [4.1, -0.2],
    [6.2, 0.35],
    [8.5, -0.5],
    [10.8, 0.42],
  ];

  for (const [bTime, pan] of bursts) {
    const panL = Math.cos((pan + 1) * 0.25 * Math.PI);
    const panR = Math.sin((pan + 1) * 0.25 * Math.PI);
    const sIdx = Math.floor(bTime * sr);
    const burstLen = Math.floor(1.4 * sr);
    let lp = 0;
    for (let k = 0; k < burstLen && sIdx + k < n; k++) {
      const t = k / sr;
      const thump = Math.sin(2 * Math.PI * (95 - 45 * Math.min(1, t * 4)) * t) * Math.exp(-t * 12) * 0.14;
      const white = rng() * 2 - 1;
      lp = lp * 0.85 + white * 0.15;
      const crackle = lp * Math.exp(-t * 2.8) * 0.08 * (t > 0.04 ? 1 : 0);
      const val = thump + crackle;
      L[sIdx + k] += val * panL;
      R[sIdx + k] += val * panR;
    }
    // Sparkle chime accent
    addSoftBellNote(L, R, sr, bTime + 0.06, 1174.66 + rng() * 500, 0.045, 1.8, pan);
  }

  // Joyful warm chord progression swell
  const finaleChords: Array<[number, number[]]> = [
    [0.0, [146.83, 293.66, 369.99, 440.0, 554.37]],
    [4.5, [196.0, 293.66, 369.99, 493.88, 587.33]],
    [9.0, [220.0, 329.63, 440.0, 554.37, 659.25]],
  ];
  for (const [cStart, freqs] of finaleChords) {
    const startIdx = Math.floor(cStart * sr);
    const len = Math.floor(5.0 * sr);
    for (let k = 0; k < len && startIdx + k < n; k++) {
      const t = k / sr;
      const env = Math.sin((Math.PI * k) / len);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * t);
      const val = (s / freqs.length) * env * 0.055;
      L[startIdx + k] += val;
      R[startIdx + k] += val;
    }
  }

  return encodeWavStereo(L, R, sr);
}
