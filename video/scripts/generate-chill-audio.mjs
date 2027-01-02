/**
 * Generates a warm, nocturnal lo-fi ambient stereo WAV soundtrack for NetLens (25.5s, 48kHz, 16-bit).
 * Layers: Rhodes-style electric piano arpeggios, breathing low-pass analog pad, deep sub-bass,
 * gentle muffled pulse (enters at scene 2), and stereo Schroeder-style reverb.
 * Zero external dependencies — pure Node.js.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../public/chill-ambient.wav");

const SAMPLE_RATE = 48_000;
const DURATION_SEC = 25.5;
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC);
const BPM = 76;
const BEAT_SEC = 60 / BPM; // ~0.7895s

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 4-bar chord progression repeated smoothly: Cmaj9 -> Am9 -> Fmaj9 -> G6/9 (1 bar = 4 beats = ~3.158s)
const CHORDS = [
  { root: 36, notes: [60, 64, 67, 71, 74] }, // Cmaj9
  { root: 33, notes: [57, 60, 64, 67, 71] }, // Am9
  { root: 29, notes: [53, 57, 60, 64, 67] }, // Fmaj9
  { root: 31, notes: [55, 59, 62, 64, 69] }, // G6/9
];

// Deterministic PRNG for warm vinyl/brush texture
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

// 1. Warm Rhodes-style chord strikes + gentle upper melody arpeggio
function addRhodesNote(startSec, durationSec, midi, velocity, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  const freq = midiToFreq(midi);
  const gainL = velocity * Math.cos(((pan + 1) * Math.PI) / 4);
  const gainR = velocity * Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;

    // Soft hammer attack + natural Rhodes exponential decay
    const attack = t < 0.014 ? t / 0.014 : 1;
    const release = t > durationSec - 0.35 ? Math.max(0, (durationSec - t) / 0.35) : 1;
    const env = attack * Math.exp(-t * 1.15) * release;

    // Subtle bell tine transient at strike
    const tine = Math.exp(-t * 18) * 0.22 * Math.sin(2 * Math.PI * freq * 3 * t);
    // Warm fundamental + soft 2nd harmonic + faint 3rd
    const body =
      Math.sin(2 * Math.PI * freq * t) +
      0.24 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 2.2) +
      0.06 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 3.5);

    // Gentle stereo autopan tremolo (1.8 Hz)
    const trem = 1 + 0.08 * Math.sin(2 * Math.PI * 1.8 * (startSec + t));
    const sample = (body + tine) * env * trem;

    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

const barSec = BEAT_SEC * 4;
const totalBars = Math.ceil(DURATION_SEC / barSec);

for (let bar = 0; bar < totalBars; bar++) {
  const chord = CHORDS[bar % CHORDS.length];
  const barStart = bar * barSec;

  // Rolled chord on beat 1 (humanized 35ms strum)
  chord.notes.forEach((midi, nIdx) => {
    const pan = -0.35 + (nIdx / (chord.notes.length - 1)) * 0.7;
    addRhodesNote(barStart + nIdx * 0.032, barSec * 1.08, midi, 0.125, pan);
  });

  // Gentle syncopated top sparkle notes on beats 2.5 and 3.75 (only bars 1..6 for breathing outro)
  if (bar >= 1 && bar <= 6) {
    const topA = chord.notes[chord.notes.length - 1] + 12;
    const topB = chord.notes[chord.notes.length - 2] + 12;
    addRhodesNote(barStart + BEAT_SEC * 2.5, BEAT_SEC * 1.8, topA, 0.055, 0.32);
    if (bar % 2 === 1) {
      addRhodesNote(barStart + BEAT_SEC * 3.5, BEAT_SEC * 1.4, topB, 0.045, -0.28);
    }
  }
}

// 2. Silky Analog Pad + Deep Sub-Bass Pillow
let padLpL = 0;
let padLpR = 0;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const barFloat = t / barSec;
  const barIdx = Math.floor(barFloat);
  const barPos = barFloat - barIdx;
  const chord = CHORDS[barIdx % CHORDS.length];
  const nextChord = CHORDS[(barIdx + 1) % CHORDS.length];

  // Smooth crossfade during last 12% of each bar
  const xfade = barPos > 0.88 ? (barPos - 0.88) / 0.12 : 0;
  const wCurr = Math.cos((xfade * Math.PI) / 2);
  const wNext = Math.sin((xfade * Math.PI) / 2);

  // Sub-bass sine
  const fRootA = midiToFreq(chord.root);
  const fRootB = midiToFreq(nextChord.root);
  const sub =
    (Math.sin(2 * Math.PI * fRootA * t) * wCurr +
      Math.sin(2 * Math.PI * fRootB * t) * wNext) *
    0.16;

  // Detuned warm pad across middle chord tones
  let padL = 0;
  let padR = 0;
  for (let k = 0; k < 3; k++) {
    const fA = midiToFreq(chord.notes[k] - 12);
    const fB = midiToFreq(nextChord.notes[k] - 12);
    const detune = 1 + (k - 1) * 0.0022;
    padL +=
      (Math.sin(2 * Math.PI * fA * detune * t) * wCurr +
        Math.sin(2 * Math.PI * fB * detune * t) * wNext) *
      0.065;
    padR +=
      (Math.sin(2 * Math.PI * fA * (2 - detune) * t) * wCurr +
        Math.sin(2 * Math.PI * fB * (2 - detune) * t) * wNext) *
      0.065;
  }

  // Slow breathing one-pole lowpass filter on pad
  const cutoff = 420 + 220 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.11 * t));
  const alpha = Math.min(0.95, (2 * Math.PI * cutoff) / SAMPLE_RATE);
  padLpL += alpha * (padL - padLpL);
  padLpR += alpha * (padR - padLpR);

  left[i] += padLpL + sub;
  right[i] += padLpR + sub;
}

// 3. Soft lo-fi pulse (muffled kick + whisper brush hats) active between 3.15s and 21.5s
const rng = createRng(20270102);

function addSoftKick(startSec, gain) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.24 * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const freq = 46 + 74 * Math.exp(-t * 28);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = (t < 0.005 ? t / 0.005 : 1) * Math.exp(-t * 14);
    const s = Math.sin(phase) * env * gain;
    left[idx] += s;
    right[idx] += s;
  }
}

function addSoftRim(startSec, gain, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.065 * SAMPLE_RATE);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const noise = (rng() * 2 - 1) * 0.5;
    // Simple high-pass-ish brush
    const hp = noise - prev * 0.72;
    prev = noise;
    const tone = Math.sin(2 * Math.PI * 520 * t) * Math.exp(-t * 48) * 0.4;
    const env = Math.exp(-t * 52) * gain;
    const s = (hp * 0.45 + tone) * env;
    left[idx] += s * (1 - pan * 0.35);
    right[idx] += s * (1 + pan * 0.35);
  }
}

function addBrushHat(startSec, gain, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.038 * SAMPLE_RATE);
  let lp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const n = rng() * 2 - 1;
    const hp = n - prev * 0.85;
    prev = n;
    lp += 0.38 * (hp - lp);
    const env = (t < 0.003 ? t / 0.003 : 1) * Math.exp(-t * 68) * gain;
    const s = lp * env;
    left[idx] += s * (1 - pan * 0.4);
    right[idx] += s * (1 + pan * 0.4);
  }
}

for (let bar = 1; bar <= 6; bar++) {
  const bs = bar * barSec;
  const barGain = bar === 1 ? 0.65 : bar === 6 ? 0.55 : 1.0;
  addSoftKick(bs, 0.19 * barGain);
  addSoftKick(bs + BEAT_SEC * 2.5, 0.13 * barGain);
  addSoftRim(bs + BEAT_SEC * 1.0, 0.095 * barGain, 0.18);
  addSoftRim(bs + BEAT_SEC * 3.0, 0.095 * barGain, -0.18);

  // Swung 8th-note whisper hats
  for (let step = 0; step < 8; step++) {
    const swing = step % 2 === 1 ? 0.024 : 0;
    const hatTime = bs + step * (BEAT_SEC / 2) + swing;
    const vel = step % 2 === 0 ? 0.032 : 0.018;
    addBrushHat(hatTime, vel * barGain, step % 2 === 0 ? 0.25 : -0.25);
  }
}

// 4. Stereo Schroeder-style velvet reverb (4 damped feedback comb filters per channel)
function applyReverb(buf, delays, feedback, wet) {
  const out = new Float32Array(buf.length);
  const combs = delays.map((d) => ({
    line: new Float32Array(d),
    idx: 0,
    lp: 0,
  }));

  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    let wetSum = 0;
    for (const c of combs) {
      const delayed = c.line[c.idx];
      // Low-pass damping in reverb tail for warm nocturnal shimmer
      c.lp += 0.34 * (delayed - c.lp);
      c.line[c.idx] = x + c.lp * feedback;
      c.idx = (c.idx + 1) % c.line.length;
      wetSum += delayed;
    }
    out[i] = x * (1 - wet * 0.35) + (wetSum / combs.length) * wet;
  }
  return out;
}

const wetL = applyReverb(left, [1687, 2137, 2671, 3191], 0.56, 0.34);
const wetR = applyReverb(right, [1753, 2207, 2749, 3259], 0.56, 0.34);

// 5. Soft fade-in (1.1s), smooth fade-out (2.6s), gentle warmth saturation & normalize to -1.5 dBFS
const fadeInSamples = Math.floor(1.1 * SAMPLE_RATE);
const fadeOutSamples = Math.floor(2.6 * SAMPLE_RATE);
let peak = 0;

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  let env = 1;
  if (i < fadeInSamples) {
    env = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeInSamples);
  } else if (i > TOTAL_SAMPLES - fadeOutSamples) {
    const rem = TOTAL_SAMPLES - i;
    env = 0.5 - 0.5 * Math.cos((Math.PI * rem) / fadeOutSamples);
  }
  wetL[i] = Math.tanh(wetL[i] * 1.18) * env;
  wetR[i] = Math.tanh(wetR[i] * 1.18) * env;
  const aL = Math.abs(wetL[i]);
  const aR = Math.abs(wetR[i]);
  if (aL > peak) peak = aL;
  if (aR > peak) peak = aR;
}

const targetPeak = 0.84; // -1.5 dBFS
const norm = peak > 0 ? targetPeak / peak : 1;

// Encode standard 16-bit PCM stereo WAV
const numChannels = 2;
const bitsPerSample = 16;
const blockAlign = (numChannels * bitsPerSample) / 8;
const byteRate = SAMPLE_RATE * blockAlign;
const dataSize = TOTAL_SAMPLES * blockAlign;
const buffer = Buffer.alloc(44 + dataSize);

buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(blockAlign, 32);
buffer.writeUInt16LE(bitsPerSample, 34);
buffer.write("data", 36);
buffer.writeUInt32LE(dataSize, 40);

let offset = 44;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const sL = Math.max(-1, Math.min(1, wetL[i] * norm));
  const sR = Math.max(-1, Math.min(1, wetR[i] * norm));
  buffer.writeInt16LE(Math.round(sL * 32767), offset);
  buffer.writeInt16LE(Math.round(sR * 32767), offset + 2);
  offset += 4;
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, buffer);
const backdropSrc = path.resolve(__dirname, "../../public/landing-backdrop.jpg");
const backdropDst = path.resolve(__dirname, "../public/landing-backdrop.jpg");
if (fs.existsSync(backdropSrc)) {
  fs.copyFileSync(backdropSrc, backdropDst);
}
console.log(
  `Generated ${OUT_PATH} (${(buffer.length / 1024 / 1024).toFixed(2)} MB, ${DURATION_SEC}s, 48kHz stereo)`
);
