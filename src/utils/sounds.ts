import type { FaceEmotion, SoundPackId } from "../types/app";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
}

function getPackProfile(pack: SoundPackId): {
  type: OscillatorType;
  pitchMul: number;
  speedMul: number;
  volMul: number;
} {
  switch (pack) {
    case "cute-robot":
      return { type: "sine", pitchMul: 1.18, speedMul: 0.9, volMul: 1.0 };
    case "soft-organic":
      return { type: "triangle", pitchMul: 0.88, speedMul: 1.12, volMul: 0.95 };
    case "crisp-digital":
      return { type: "sine", pitchMul: 1.0, speedMul: 0.84, volMul: 0.8 };
    case "glass-minimal":
      return { type: "sine", pitchMul: 1.32, speedMul: 1.08, volMul: 0.55 };
  }
}

function playTone(opts: ToneOpts, pack: SoundPackId, masterVolume: number) {
  const ctx = getCtx();
  if (!ctx || masterVolume <= 0) return;

  const profile = getPackProfile(pack);
  const now = ctx.currentTime + (opts.delay || 0) * profile.speedMul;
  const dur = Math.max(0.03, opts.dur * profile.speedMul);
  const f1 = Math.max(40, opts.freq * profile.pitchMul);
  const f2 = Math.max(40, (opts.endFreq ?? opts.freq) * profile.pitchMul);
  const peakVol = (opts.vol ?? 0.05) * profile.volMul * (masterVolume / 100);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type || profile.type;
  osc.frequency.setValueAtTime(f1, now);
  if (f2 !== f1) {
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
  }

  // Optional cute vocal vibrato
  if (opts.vibratoHz && opts.vibratoDepth) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = opts.vibratoHz;
    lfoGain.gain.value = opts.vibratoDepth * profile.pitchMul;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(now + dur + 0.02);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakVol), now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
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
      playTone({ freq: 440, endFreq: 660, dur: 0.1, vol: 0.055 }, pack, volume);
      playTone({ freq: 660, endFreq: 920, dur: 0.09, delay: 0.065, vol: 0.04 }, pack, volume);
      break;
    case "stop":
      playTone({ freq: 620, endFreq: 350, dur: 0.13, vol: 0.05 }, pack, volume);
      break;
    case "success":
      playTone({ freq: 523.25, dur: 0.09, vol: 0.045 }, pack, volume);
      playTone({ freq: 659.25, dur: 0.09, delay: 0.075, vol: 0.045 }, pack, volume);
      playTone({ freq: 783.99, endFreq: 1046.5, dur: 0.19, delay: 0.15, vol: 0.05 }, pack, volume);
      break;
    case "error":
      playTone({ freq: 290, endFreq: 205, dur: 0.18, type: "triangle", vol: 0.05 }, pack, volume);
      playTone({ freq: 225, endFreq: 155, dur: 0.24, delay: 0.12, type: "triangle", vol: 0.042 }, pack, volume);
      break;
    case "wink":
      playEmotionSound("wink", settings, true);
      break;
    case "hover":
      playTone({ freq: 560, endFreq: 640, dur: 0.032, vol: 0.015 }, pack, volume);
      break;
    case "click":
      playTone({ freq: 480, endFreq: 380, dur: 0.038, vol: 0.022 }, pack, volume);
      break;
  }
}

/**
 * Plays a distinct, adorable synthesized robotic voice/foley signature
 * matched to every single emotion state.
 */
export function playEmotionSound(emotion: FaceEmotion, settings: SoundSettings, force = false) {
  if (!settings.enabled || settings.volume <= 0) return;
  if (!force && !settings.emotionSounds) return;
  const { pack, volume } = settings;

  switch (emotion) {
    case "idle":
      // Gentle calm exhale chime
      playTone({ freq: 420, endFreq: 460, dur: 0.14, vol: 0.03 }, pack, volume);
      break;
    case "happy":
      // Bouncy joyful chirp arpeggio
      playTone({ freq: 520, endFreq: 680, dur: 0.08, vol: 0.048 }, pack, volume);
      playTone({ freq: 740, endFreq: 980, dur: 0.11, delay: 0.075, vol: 0.052 }, pack, volume);
      break;
    case "love":
      // Sweet warm twin harmonic heart chime
      playTone({ freq: 587, endFreq: 740, dur: 0.18, vibratoHz: 6, vibratoDepth: 10, vol: 0.042 }, pack, volume);
      playTone({ freq: 880, endFreq: 1175, dur: 0.24, delay: 0.1, vibratoHz: 6, vibratoDepth: 12, vol: 0.038 }, pack, volume);
      break;
    case "laugh":
      // Cute giggling rapid pitch-hops
      for (let i = 0; i < 4; i++) {
        playTone(
          { freq: 620 + i * 55, endFreq: 860 + i * 45, dur: 0.065, delay: i * 0.075, vol: 0.042 },
          pack,
          volume,
        );
      }
      break;
    case "listening":
      // Attentive rising ready-chirp
      playTone({ freq: 460, endFreq: 690, dur: 0.085, vol: 0.048 }, pack, volume);
      playTone({ freq: 720, endFreq: 920, dur: 0.075, delay: 0.07, vol: 0.038 }, pack, volume);
      break;
    case "thinking":
      // Subtle sci-fi sonar processing blips
      playTone({ freq: 520, endFreq: 560, dur: 0.07, vol: 0.03 }, pack, volume);
      playTone({ freq: 640, endFreq: 600, dur: 0.07, delay: 0.11, vol: 0.028 }, pack, volume);
      playTone({ freq: 780, endFreq: 820, dur: 0.09, delay: 0.22, vol: 0.025 }, pack, volume);
      break;
    case "excited":
      // Sparkling cheerful rising fanfare
      playTone({ freq: 523, endFreq: 659, dur: 0.07, vol: 0.048 }, pack, volume);
      playTone({ freq: 659, endFreq: 784, dur: 0.07, delay: 0.06, vol: 0.05 }, pack, volume);
      playTone({ freq: 784, endFreq: 1175, dur: 0.18, delay: 0.12, vibratoHz: 9, vibratoDepth: 14, vol: 0.052 }, pack, volume);
      break;
    case "curious":
      // Playful rising "hmm?" chirp
      playTone({ freq: 410, endFreq: 760, dur: 0.16, vibratoHz: 7, vibratoDepth: 10, vol: 0.044 }, pack, volume);
      break;
    case "wink":
      // Cheeky slide-pop
      playTone({ freq: 700, endFreq: 1020, dur: 0.075, vol: 0.042 }, pack, volume);
      playTone({ freq: 920, endFreq: 620, dur: 0.085, delay: 0.06, vol: 0.032 }, pack, volume);
      break;
    case "shy":
      // Tiny soft dip-and-peek squeak
      playTone({ freq: 610, endFreq: 490, dur: 0.09, vol: 0.032 }, pack, volume);
      playTone({ freq: 510, endFreq: 590, dur: 0.11, delay: 0.1, vol: 0.028 }, pack, volume);
      break;
    case "speaking":
      // Gentle cute robotic babble syllables
      playTone({ freq: 520, endFreq: 620, dur: 0.06, vol: 0.036 }, pack, volume);
      playTone({ freq: 660, endFreq: 540, dur: 0.065, delay: 0.075, vol: 0.036 }, pack, volume);
      playTone({ freq: 590, endFreq: 710, dur: 0.08, delay: 0.15, vol: 0.034 }, pack, volume);
      break;
    case "surprised":
      // Crisp bright octave "oh!" pop
      playTone({ freq: 380, endFreq: 980, dur: 0.11, vol: 0.052 }, pack, volume);
      break;
    case "sleepy":
      // Drowsy descending yawn tone
      playTone({ freq: 420, endFreq: 210, dur: 0.34, vol: 0.032 }, pack, volume);
      playTone({ freq: 260, endFreq: 190, dur: 0.22, delay: 0.26, vol: 0.022 }, pack, volume);
      break;
    case "proud":
      // Confident cute "ta-da!" double pop
      playTone({ freq: 523, endFreq: 659, dur: 0.08, vol: 0.044 }, pack, volume);
      playTone({ freq: 784, endFreq: 1046, dur: 0.16, delay: 0.085, vol: 0.048 }, pack, volume);
      break;
    case "starry":
      // Sparkling fairy-chime twinkle cascade
      playTone({ freq: 880, endFreq: 1175, dur: 0.075, vol: 0.036 }, pack, volume);
      playTone({ freq: 1046, endFreq: 1397, dur: 0.085, delay: 0.06, vol: 0.038 }, pack, volume);
      playTone({ freq: 1318, endFreq: 1760, dur: 0.14, delay: 0.12, vibratoHz: 10, vibratoDepth: 12, vol: 0.035 }, pack, volume);
      break;
    case "pout":
      // Cute tiny grumpy "hmph!" dip
      playTone({ freq: 380, endFreq: 270, dur: 0.11, type: "triangle", vol: 0.042 }, pack, volume);
      playTone({ freq: 290, endFreq: 240, dur: 0.11, delay: 0.09, type: "triangle", vol: 0.036 }, pack, volume);
      break;
    case "silly":
      // Playful boing-wobble chirp
      playTone({ freq: 480, endFreq: 860, dur: 0.08, vibratoHz: 18, vibratoDepth: 28, vol: 0.042 }, pack, volume);
      playTone({ freq: 760, endFreq: 520, dur: 0.09, delay: 0.075, vol: 0.038 }, pack, volume);
      break;
    case "error":
      // Empathetic soft "uh-oh" wobble
      playTone({ freq: 310, endFreq: 230, dur: 0.15, type: "triangle", vol: 0.048 }, pack, volume);
      playTone({ freq: 240, endFreq: 160, dur: 0.24, delay: 0.12, type: "triangle", vol: 0.042 }, pack, volume);
      break;
  }
}
