import type { FaceEmotion, SoundPackId } from "../types/app";

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let delayBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudioGraph(): {
  ctx: AudioContext;
  master: GainNode;
  reverb: GainNode;
} | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();

    // Warm mastering chain: gentle compressor prevents clipping on rich chords
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.006;
    comp.release.value = 0.14;

    masterBus = audioCtx.createGain();
    masterBus.gain.value = 0.9;
    masterBus.connect(comp);
    comp.connect(audioCtx.destination);

    // Subtle stereo-like feedback echo tail for lush glass/heart/VPN/music chimes
    delayBus = audioCtx.createGain();
    delayBus.gain.value = 0.24;
    const delayL = audioCtx.createDelay(0.5);
    delayL.delayTime.value = 0.11;
    const delayFilter = audioCtx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.value = 3400;
    const fb = audioCtx.createGain();
    fb.gain.value = 0.28;

    delayBus.connect(delayL);
    delayL.connect(delayFilter);
    delayFilter.connect(fb);
    fb.connect(delayL);
    delayFilter.connect(masterBus);

    // Pre-generate 1.2s white noise buffer for airy whooshes, clicks, breath & static foley
    const length = Math.floor(audioCtx.sampleRate * 1.2);
    noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return { ctx: audioCtx, master: masterBus!, reverb: delayBus! };
}

interface PackProfile {
  primaryType: OscillatorType;
  harmonicType: OscillatorType;
  pitchMul: number;
  speedMul: number;
  volMul: number;
  harmonicRatio: number; // overtone gain multiplier
  reverbSend: number;
  filterHz: number;
  detuneCents: number;
}

function getPackProfile(pack: SoundPackId): PackProfile {
  switch (pack) {
    case "cute-robot":
      return {
        primaryType: "sine",
        harmonicType: "triangle",
        pitchMul: 1.14,
        speedMul: 0.92,
        volMul: 1.0,
        harmonicRatio: 0.24,
        reverbSend: 0.3,
        filterHz: 4600,
        detuneCents: 6,
      };
    case "soft-organic":
      return {
        primaryType: "triangle",
        harmonicType: "sine",
        pitchMul: 0.88,
        speedMul: 1.12,
        volMul: 0.96,
        harmonicRatio: 0.32,
        reverbSend: 0.42,
        filterHz: 2400,
        detuneCents: 9,
      };
    case "crisp-digital":
      return {
        primaryType: "sawtooth",
        harmonicType: "sine",
        pitchMul: 1.0,
        speedMul: 0.82,
        volMul: 0.65,
        harmonicRatio: 0.2,
        reverbSend: 0.16,
        filterHz: 3200,
        detuneCents: 4,
      };
    case "glass-minimal":
      return {
        primaryType: "sine",
        harmonicType: "sine",
        pitchMul: 1.28,
        speedMul: 1.08,
        volMul: 0.6,
        harmonicRatio: 0.36,
        reverbSend: 0.56,
        filterHz: 5600,
        detuneCents: 11,
      };
  }
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  dur: number;
  type?: OscillatorType;
  harmonicMul?: number; // e.g. 2 for octave shimmer, 1.5 for fifth
  harmonicLevel?: number;
  vol?: number;
  delay?: number;
  attack?: number;
  filterStartHz?: number;
  filterEndHz?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
  reverb?: number; // 0..1 override
  sub?: boolean; // adds soft sub-octave body
}

function playTone(opts: ToneOpts, pack: SoundPackId, masterVolume: number) {
  const graph = ensureAudioGraph();
  if (!graph || masterVolume <= 0) return;
  const { ctx, master, reverb } = graph;
  const profile = getPackProfile(pack);

  const now = ctx.currentTime + (opts.delay || 0) * profile.speedMul;
  const dur = Math.max(0.035, opts.dur * profile.speedMul);
  const f1 = Math.max(40, opts.freq * profile.pitchMul);
  const f2 = Math.max(40, (opts.endFreq ?? opts.freq) * profile.pitchMul);
  const peakVol = (opts.vol ?? 0.055) * profile.volMul * (masterVolume / 100);
  const attack = Math.min(dur * 0.45, opts.attack ?? 0.012);

  // Per-note resonant filter for silky warmth
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = opts.filterStartHz ? 2.2 : 0.8;
  const fStart = Math.max(180, (opts.filterStartHz ?? profile.filterHz) * (opts.filterStartHz ? 1 : 1));
  const fEnd = Math.max(180, opts.filterEndHz ?? fStart);
  filter.frequency.setValueAtTime(fStart, now);
  if (fEnd !== fStart) {
    filter.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(Math.max(0.0002, peakVol), now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  filter.connect(env);
  env.connect(master);

  const sendAmt = (opts.reverb ?? profile.reverbSend);
  if (sendAmt > 0.02) {
    const send = ctx.createGain();
    send.gain.value = sendAmt;
    env.connect(send);
    send.connect(reverb);
  }

  // Primary oscillator
  const osc = ctx.createOscillator();
  osc.type = opts.type || profile.primaryType;
  osc.frequency.setValueAtTime(f1, now);
  if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
  osc.connect(filter);

  // Subtle harmonic overtone / chorus shimmer
  const hLevel = (opts.harmonicLevel ?? profile.harmonicRatio);
  const hMul = opts.harmonicMul ?? 2;
  let oscH: OscillatorNode | null = null;
  if (hLevel > 0.04) {
    oscH = ctx.createOscillator();
    const hGain = ctx.createGain();
    oscH.type = profile.harmonicType;
    oscH.frequency.setValueAtTime(f1 * hMul, now);
    if (f2 !== f1) oscH.frequency.exponentialRampToValueAtTime(f2 * hMul, now + dur);
    oscH.detune.value = profile.detuneCents;
    hGain.gain.value = hLevel;
    oscH.connect(hGain);
    hGain.connect(filter);
  }

  // Optional warm sub-octave body
  let oscSub: OscillatorNode | null = null;
  if (opts.sub) {
    oscSub = ctx.createOscillator();
    const sGain = ctx.createGain();
    oscSub.type = "sine";
    oscSub.frequency.setValueAtTime(Math.max(36, f1 * 0.5), now);
    if (f2 !== f1) oscSub.frequency.exponentialRampToValueAtTime(Math.max(36, f2 * 0.5), now + dur);
    sGain.gain.value = 0.42;
    oscSub.connect(sGain);
    sGain.connect(filter);
  }

  // Expressive vibrato LFO
  if (opts.vibratoHz && opts.vibratoDepth) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = opts.vibratoHz;
    lfoGain.gain.value = opts.vibratoDepth * profile.pitchMul;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    if (oscH) lfoGain.connect(oscH.frequency);
    lfo.start(now);
    lfo.stop(now + dur + 0.04);
  }

  osc.start(now);
  osc.stop(now + dur + 0.04);
  if (oscH) {
    oscH.start(now);
    oscH.stop(now + dur + 0.04);
  }
  if (oscSub) {
    oscSub.start(now);
    oscSub.stop(now + dur + 0.04);
  }
}

interface NoiseOpts {
  dur: number;
  freq: number;
  endFreq?: number;
  q?: number;
  vol?: number;
  delay?: number;
  filterType?: BiquadFilterType;
  reverb?: number;
}

/** Synthesizes organic foley textures: whooshes, mechanical clicks, radio static, airy sighs */
function playNoise(opts: NoiseOpts, pack: SoundPackId, masterVolume: number) {
  const graph = ensureAudioGraph();
  if (!graph || !noiseBuffer || masterVolume <= 0) return;
  const { ctx, master, reverb } = graph;
  const profile = getPackProfile(pack);
  const now = ctx.currentTime + (opts.delay || 0) * profile.speedMul;
  const dur = Math.max(0.02, opts.dur * profile.speedMul);
  const peak = (opts.vol ?? 0.03) * profile.volMul * (masterVolume / 100);

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType || "bandpass";
  filter.Q.value = opts.q ?? 2.4;
  filter.frequency.setValueAtTime(Math.max(80, opts.freq), now);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.endFreq), now + dur);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(Math.max(0.0002, peak), now + Math.min(0.015, dur * 0.25));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(master);
  if ((opts.reverb ?? 0.15) > 0.02) {
    const send = ctx.createGain();
    send.gain.value = opts.reverb ?? 0.15;
    env.connect(send);
    send.connect(reverb);
  }
  src.start(now);
  src.stop(now + dur + 0.04);
}

export interface SoundSettings {
  enabled: boolean;
  emotionSounds: boolean;
  pack: SoundPackId;
  volume: number; // 0..100
}

export function playSound(
  kind: "start" | "stop" | "success" | "error" | "click" | "wink" | "hover",
  settings: SoundSettings,
) {
  if (!settings.enabled || settings.volume <= 0) return;
  const { pack, volume } = settings;
  switch (kind) {
    case "start":
      // Tactile mic-open click + ascending warm pair
      playNoise({ dur: 0.035, freq: 2400, endFreq: 4200, q: 3, vol: 0.028 }, pack, volume);
      playTone({ freq: 440, endFreq: 587, dur: 0.11, harmonicMul: 2, vol: 0.056, sub: true }, pack, volume);
      playTone({ freq: 659, endFreq: 880, dur: 0.14, delay: 0.06, harmonicMul: 1.5, vol: 0.048, reverb: 0.35 }, pack, volume);
      break;
    case "stop":
      // Crisp closing shutter transient + calm settling drop
      playNoise({ dur: 0.03, freq: 1800, endFreq: 800, q: 2.5, vol: 0.024 }, pack, volume);
      playTone({ freq: 620, endFreq: 440, dur: 0.11, vol: 0.048 }, pack, volume);
      playTone({ freq: 440, endFreq: 294, dur: 0.16, delay: 0.055, vol: 0.042, sub: true }, pack, volume);
      break;
    case "success":
      // Lush Cmaj9 sparkle resolution
      playTone({ freq: 523.25, dur: 0.22, vol: 0.046, sub: true, reverb: 0.42 }, pack, volume);
      playTone({ freq: 659.25, dur: 0.22, delay: 0.065, vol: 0.046, reverb: 0.44 }, pack, volume);
      playTone({ freq: 783.99, dur: 0.24, delay: 0.125, vol: 0.048, reverb: 0.46 }, pack, volume);
      playTone({ freq: 1174.66, endFreq: 1046.5, dur: 0.32, delay: 0.185, harmonicMul: 2, vol: 0.04, reverb: 0.55 }, pack, volume);
      break;
    case "error":
      playEmotionSound("error", settings, true);
      break;
    case "wink":
      playEmotionSound("wink", settings, true);
      break;
    case "hover":
      // Whisper-light glass air-tap
      playNoise({ dur: 0.02, freq: 4800, q: 5, vol: 0.008, reverb: 0.08 }, pack, volume);
      playTone({ freq: 720, endFreq: 860, dur: 0.035, vol: 0.015, harmonicLevel: 0.15, reverb: 0.18 }, pack, volume);
      break;
    case "click":
      // Crisp micro-switch pop
      playNoise({ dur: 0.018, freq: 3200, endFreq: 1400, q: 3.2, vol: 0.018, reverb: 0.04 }, pack, volume);
      playTone({ freq: 520, endFreq: 340, dur: 0.042, vol: 0.026, harmonicLevel: 0.1 }, pack, volume);
      break;
  }
}

/**
 * Studio-grade, deeply layered Web Audio foley & melodic signature
 * for all 22 distinct Ava Flow emotions and live system states.
 */
export function playEmotionSound(emotion: FaceEmotion, settings: SoundSettings, force = false) {
  if (!settings.enabled || settings.volume <= 0) return;
  if (!force && !settings.emotionSounds) return;
  const { pack, volume } = settings;

  switch (emotion) {
    case "idle":
      // Calm serene wind-chime exhale
      playNoise({ dur: 0.14, freq: 1200, endFreq: 680, q: 2, vol: 0.016, reverb: 0.35 }, pack, volume);
      playTone({ freq: 392, endFreq: 440, dur: 0.28, attack: 0.035, vol: 0.036, harmonicMul: 2, harmonicLevel: 0.28, reverb: 0.45 }, pack, volume);
      break;

    case "happy":
      // Bouncy joyful marimba-like triad hop with bright sparkle tail
      playTone({ freq: 523.25, endFreq: 659.25, dur: 0.11, vol: 0.052, harmonicMul: 2, sub: true }, pack, volume);
      playTone({ freq: 659.25, endFreq: 783.99, dur: 0.11, delay: 0.075, vol: 0.054 }, pack, volume);
      playTone({ freq: 783.99, endFreq: 1046.5, dur: 0.24, delay: 0.145, vol: 0.05, harmonicMul: 1.5, vibratoHz: 6.5, vibratoDepth: 8, reverb: 0.48 }, pack, volume);
      playNoise({ dur: 0.045, freq: 5200, endFreq: 7400, q: 4, delay: 0.15, vol: 0.012, reverb: 0.4 }, pack, volume);
      break;

    case "love":
      // Lush dreamy twin-heart harmonic swell with warm vibrato
      playTone({ freq: 440, dur: 0.38, attack: 0.045, vol: 0.036, sub: true, vibratoHz: 5.4, vibratoDepth: 7, reverb: 0.56 }, pack, volume);
      playTone({ freq: 554.37, endFreq: 659.25, dur: 0.34, delay: 0.08, attack: 0.035, vol: 0.04, vibratoHz: 6, vibratoDepth: 10, reverb: 0.56 }, pack, volume);
      playTone({ freq: 880, endFreq: 1108.73, dur: 0.36, delay: 0.16, attack: 0.03, vol: 0.036, harmonicMul: 1.5, vibratoHz: 6.2, vibratoDepth: 12, reverb: 0.62 }, pack, volume);
      break;

    case "laugh":
      // Rapid playful giggling pitch hops with soft breathy puffs
      for (let i = 0; i < 4; i++) {
        const d = i * 0.078;
        playNoise({ dur: 0.03, freq: 2600 + i * 350, q: 2.5, delay: d, vol: 0.018 }, pack, volume);
        playTone(
          {
            freq: 620 + i * 62,
            endFreq: 900 + i * 50,
            dur: 0.075,
            delay: d,
            vol: 0.046,
            harmonicMul: 2,
            reverb: 0.28,
          },
          pack,
          volume,
        );
      }
      playTone({ freq: 980, endFreq: 1180, dur: 0.16, delay: 0.32, vol: 0.038, reverb: 0.42 }, pack, volume);
      break;

    case "listening":
      // Crisp active sonar-wake chirp + soft mic breath transient
      playNoise({ dur: 0.04, freq: 3400, endFreq: 5200, q: 3.5, vol: 0.025 }, pack, volume);
      playTone({ freq: 440, endFreq: 698, dur: 0.11, vol: 0.054, sub: true }, pack, volume);
      playTone({ freq: 698, endFreq: 932, dur: 0.12, delay: 0.068, vol: 0.042, harmonicMul: 2, reverb: 0.36 }, pack, volume);
      break;

    case "thinking":
      // Subtle stereo-like crystalline telemetry pulse sequence
      playTone({ freq: 494, endFreq: 523, dur: 0.085, filterStartHz: 1800, filterEndHz: 3200, vol: 0.034, reverb: 0.38 }, pack, volume);
      playTone({ freq: 659, endFreq: 587, dur: 0.085, delay: 0.115, filterStartHz: 2600, filterEndHz: 1400, vol: 0.032, reverb: 0.42 }, pack, volume);
      playTone({ freq: 784, endFreq: 880, dur: 0.13, delay: 0.23, vol: 0.032, harmonicMul: 1.5, reverb: 0.5 }, pack, volume);
      playNoise({ dur: 0.02, freq: 4200, q: 5, delay: 0.23, vol: 0.01 }, pack, volume);
      break;

    case "excited":
      // Bright heroic rising arpeggio + glittering top shimmer
      playTone({ freq: 523.25, dur: 0.09, vol: 0.05, sub: true }, pack, volume);
      playTone({ freq: 659.25, dur: 0.09, delay: 0.055, vol: 0.052 }, pack, volume);
      playTone({ freq: 783.99, dur: 0.09, delay: 0.11, vol: 0.054 }, pack, volume);
      playTone({ freq: 1046.5, endFreq: 1318.5, dur: 0.28, delay: 0.165, vol: 0.054, vibratoHz: 9, vibratoDepth: 14, reverb: 0.58 }, pack, volume);
      playNoise({ dur: 0.14, freq: 6000, endFreq: 9000, q: 3.2, delay: 0.16, vol: 0.018, reverb: 0.55 }, pack, volume);
      break;

    case "curious":
      // Expressive inquisitive upward "hmm?" bend with gentle harmonic ring
      playTone({ freq: 370, endFreq: 760, dur: 0.2, vibratoHz: 7.5, vibratoDepth: 11, filterStartHz: 1200, filterEndHz: 4200, vol: 0.048, reverb: 0.34 }, pack, volume);
      playTone({ freq: 740, endFreq: 980, dur: 0.1, delay: 0.16, vol: 0.028, reverb: 0.42 }, pack, volume);
      break;

    case "wink":
      // Cheeky bubble-pop glide
      playNoise({ dur: 0.022, freq: 3800, endFreq: 1600, q: 4, vol: 0.02 }, pack, volume);
      playTone({ freq: 660, endFreq: 1120, dur: 0.085, vol: 0.048, harmonicMul: 2 }, pack, volume);
      playTone({ freq: 980, endFreq: 590, dur: 0.11, delay: 0.068, vol: 0.036, reverb: 0.32 }, pack, volume);
      break;

    case "shy":
      // Delicate soft tiptoe dip-and-peek harmonic squeak
      playTone({ freq: 640, endFreq: 490, dur: 0.11, attack: 0.02, vol: 0.034, reverb: 0.38 }, pack, volume);
      playTone({ freq: 510, endFreq: 610, dur: 0.15, delay: 0.11, attack: 0.025, vol: 0.032, vibratoHz: 6, vibratoDepth: 6, reverb: 0.45 }, pack, volume);
      break;

    case "speaking":
      // Expressive melodic micro-syllables (cute AI cadence)
      playTone({ freq: 510, endFreq: 620, dur: 0.075, filterStartHz: 1600, filterEndHz: 3400, vol: 0.042 }, pack, volume);
      playTone({ freq: 680, endFreq: 540, dur: 0.08, delay: 0.08, filterStartHz: 2800, filterEndHz: 1600, vol: 0.04 }, pack, volume);
      playTone({ freq: 590, endFreq: 740, dur: 0.11, delay: 0.165, vol: 0.038, reverb: 0.32 }, pack, volume);
      break;

    case "surprised":
      // Dramatic bright octave leap + crisp air pop
      playNoise({ dur: 0.035, freq: 2200, endFreq: 6400, q: 2.2, vol: 0.03 }, pack, volume);
      playTone({ freq: 340, endFreq: 1046, dur: 0.14, vol: 0.058, sub: true, harmonicMul: 1.5, reverb: 0.38 }, pack, volume);
      playTone({ freq: 1318, dur: 0.12, delay: 0.1, vol: 0.026, reverb: 0.45 }, pack, volume);
      break;

    case "sleepy":
      // Soft drowsy descending sigh with warm low-passed air
      playNoise({ dur: 0.36, freq: 920, endFreq: 320, q: 1.6, vol: 0.022, reverb: 0.48 }, pack, volume);
      playTone({ freq: 392, endFreq: 207, dur: 0.42, attack: 0.05, filterStartHz: 1400, filterEndHz: 520, vol: 0.036, sub: true, reverb: 0.52 }, pack, volume);
      playTone({ freq: 261, endFreq: 185, dur: 0.28, delay: 0.3, attack: 0.04, vol: 0.026, reverb: 0.52 }, pack, volume);
      break;

    case "proud":
      // Confident crisp brassy "ta-da!" fifth + octave resolution
      playTone({ freq: 523.25, dur: 0.1, vol: 0.048, sub: true, harmonicMul: 1.5 }, pack, volume);
      playTone({ freq: 783.99, endFreq: 1046.5, dur: 0.28, delay: 0.09, vol: 0.054, sub: true, harmonicMul: 2, reverb: 0.5 }, pack, volume);
      playTone({ freq: 1318.5, dur: 0.24, delay: 0.12, vol: 0.03, reverb: 0.55 }, pack, volume);
      break;

    case "starry":
      // Sparkling celestial celesta cascade
      [880, 1046.5, 1318.5, 1568, 1760].forEach((hz, idx) => {
        playTone(
          {
            freq: hz,
            endFreq: hz * 1.03,
            dur: 0.22,
            delay: idx * 0.055,
            vol: 0.034 - idx * 0.003,
            harmonicMul: 2,
            harmonicLevel: 0.4,
            reverb: 0.65,
          },
          pack,
          volume,
        );
      });
      playNoise({ dur: 0.18, freq: 7200, endFreq: 9600, q: 3.8, delay: 0.08, vol: 0.012, reverb: 0.6 }, pack, volume);
      break;

    case "pout":
      // Cute grumpy bass-wobble "hmph!" puff
      playNoise({ dur: 0.09, freq: 1100, endFreq: 420, q: 2.2, vol: 0.025 }, pack, volume);
      playTone({ freq: 350, endFreq: 245, dur: 0.14, type: "triangle", vol: 0.046, sub: true }, pack, volume);
      playTone({ freq: 270, endFreq: 205, dur: 0.15, delay: 0.1, type: "triangle", vol: 0.042 }, pack, volume);
      break;

    case "silly":
      // Rubber-spring boing + playful goofy tail
      playTone({ freq: 420, endFreq: 920, dur: 0.14, vibratoHz: 22, vibratoDepth: 34, vol: 0.048, harmonicMul: 2 }, pack, volume);
      playTone({ freq: 790, endFreq: 460, dur: 0.13, delay: 0.1, vibratoHz: 16, vibratoDepth: 18, vol: 0.042 }, pack, volume);
      playNoise({ dur: 0.03, freq: 3600, endFreq: 1800, q: 3, delay: 0.02, vol: 0.016 }, pack, volume);
      break;

    case "error":
      // Empathetic soft low "uh-oh" double wobble
      playTone({ freq: 311, endFreq: 233, dur: 0.19, type: "triangle", filterStartHz: 1200, filterEndHz: 600, vol: 0.052, sub: true }, pack, volume);
      playTone({ freq: 233, endFreq: 155, dur: 0.28, delay: 0.14, type: "triangle", filterStartHz: 900, filterEndHz: 420, vol: 0.046, sub: true, reverb: 0.32 }, pack, volume);
      break;

    // ===== NEW DEDICATED LIVE SYSTEM STATE SOUNDS =====
    case "music":
      // Groovy warm lo-fi kick thump + lush electric-piano maj7 chord stab + crisp hi-hat tick
      playTone({ freq: 118, endFreq: 52, dur: 0.16, type: "sine", harmonicLevel: 0, vol: 0.085, attack: 0.005, reverb: 0.08 }, pack, volume);
      playNoise({ dur: 0.032, freq: 7800, q: 2.2, delay: 0.095, vol: 0.018, reverb: 0.22 }, pack, volume);
      playTone({ freq: 349.23, dur: 0.34, delay: 0.095, attack: 0.016, vol: 0.034, filterStartHz: 2600, filterEndHz: 1200, reverb: 0.48 }, pack, volume);
      playTone({ freq: 440.0, dur: 0.34, delay: 0.11, attack: 0.016, vol: 0.032, reverb: 0.48 }, pack, volume);
      playTone({ freq: 523.25, dur: 0.36, delay: 0.125, attack: 0.016, vol: 0.032, reverb: 0.5 }, pack, volume);
      playTone({ freq: 659.25, dur: 0.42, delay: 0.14, attack: 0.02, vol: 0.03, vibratoHz: 4.5, vibratoDepth: 6, reverb: 0.55 }, pack, volume);
      break;

    case "offline":
      // Unmistakable radio signal drop: crisp static burst + power-down sweep + hollow minor tick
      playNoise({ dur: 0.14, freq: 3200, endFreq: 750, q: 1.4, vol: 0.036, filterType: "bandpass", reverb: 0.25 }, pack, volume);
      playTone({ freq: 560, endFreq: 210, dur: 0.24, type: "triangle", filterStartHz: 2400, filterEndHz: 380, vol: 0.048, sub: true, reverb: 0.22 }, pack, volume);
      playTone({ freq: 294, endFreq: 196, dur: 0.26, delay: 0.19, type: "sine", vol: 0.044, sub: true, reverb: 0.3 }, pack, volume);
      break;

    case "online":
      // Bright fresh reconnect pulse: ascending Wi-Fi wave triad + airy crystal ping
      playNoise({ dur: 0.06, freq: 2800, endFreq: 6800, q: 3.0, vol: 0.02, reverb: 0.38 }, pack, volume);
      playTone({ freq: 440, endFreq: 554.37, dur: 0.14, vol: 0.046, reverb: 0.38 }, pack, volume);
      playTone({ freq: 554.37, endFreq: 659.25, dur: 0.16, delay: 0.08, vol: 0.048, reverb: 0.42 }, pack, volume);
      playTone({ freq: 880, endFreq: 1318.5, dur: 0.34, delay: 0.155, harmonicMul: 2, vol: 0.046, reverb: 0.62 }, pack, volume);
      break;

    case "vpn":
      // Secure encrypted tunnel latch: low protective whoosh + crisp metallic lock click + cyan fifth chime
      playNoise({ dur: 0.19, freq: 380, endFreq: 2200, q: 1.8, vol: 0.034, filterType: "bandpass", reverb: 0.32 }, pack, volume);
      playTone({ freq: 140, endFreq: 88, dur: 0.22, type: "sine", vol: 0.06, harmonicLevel: 0.12, reverb: 0.18 }, pack, volume);
      playNoise({ dur: 0.022, freq: 4600, endFreq: 2100, q: 5.0, delay: 0.13, vol: 0.032, reverb: 0.12 }, pack, volume);
      playTone({ freq: 392, dur: 0.34, delay: 0.135, vol: 0.046, sub: true, harmonicMul: 1.5, reverb: 0.5 }, pack, volume);
      playTone({ freq: 587.33, endFreq: 783.99, dur: 0.38, delay: 0.18, vol: 0.044, harmonicMul: 2, reverb: 0.58 }, pack, volume);
      break;
  }
}
