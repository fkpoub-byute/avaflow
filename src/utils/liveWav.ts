/**
 * Ultra-fast in-browser PCM to 16kHz mono 16-bit WAV encoder + rolling chunk delta helper.
 * Produces standalone WAV chunks so whisper.cpp skips ffmpeg and cloud APIs upload minimal bytes.
 */

export function computeRms(frame: Float32Array): number {
  if (frame.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < frame.length; i++) {
    const s = frame[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / frame.length);
}

export function encodeFloat32ToWav16k(
  chunks: Float32Array[],
  inputSampleRate: number,
  targetRate = 16000,
): Blob {
  let totalInput = 0;
  for (let i = 0; i < chunks.length; i++) totalInput += chunks[i].length;
  if (totalInput === 0) {
    return new Blob([], { type: "audio/wav" });
  }

  const ratio = inputSampleRate / targetRate;
  const outputLength = Math.max(1, Math.floor(totalInput / ratio));

  // Flatten chunks once for fast linear interpolation
  let merged: Float32Array;
  if (chunks.length === 1) {
    merged = chunks[0];
  } else {
    merged = new Float32Array(totalInput);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }
  }

  const buffer = new ArrayBuffer(44 + outputLength * 2);
  const view = new DataView(buffer);

  const writeStr = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(pos + i, s.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + outputLength * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, outputLength * 2, true);

  let dataOffset = 44;
  if (Math.abs(ratio - 1) < 0.001) {
    for (let i = 0; i < outputLength; i++) {
      const s = Math.max(-1, Math.min(1, merged[i]));
      view.setInt16(dataOffset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      dataOffset += 2;
    }
  } else {
    for (let i = 0; i < outputLength; i++) {
      const srcIdx = i * ratio;
      const i0 = Math.floor(srcIdx);
      const i1 = Math.min(totalInput - 1, i0 + 1);
      const frac = srcIdx - i0;
      const sample = merged[i0] + (merged[i1] - merged[i0]) * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(dataOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      dataOffset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u200c\u200d\u200f]/g, "")
    .replace(/[.,،؛؟!:"'«»()[\]{}\-—…]/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .trim();
}

/**
 * Removes any small overlapping tail/head words between already-injected text
 * and a freshly transcribed rolling chunk so live dictation never repeats words.
 */
export function computeNonDuplicateDelta(alreadySent: string, nextChunk: string): string {
  const incoming = nextChunk.trim();
  if (!incoming) return "";
  const prev = alreadySent.trim();
  if (!prev) return incoming;

  const prevWords = prev.split(/\s+/);
  const nextWords = incoming.split(/\s+/);
  const maxOverlap = Math.min(6, prevWords.length, nextWords.length);

  for (let k = maxOverlap; k >= 1; k--) {
    let allMatch = true;
    for (let i = 0; i < k; i++) {
      const a = normalizeToken(prevWords[prevWords.length - k + i]);
      const b = normalizeToken(nextWords[i]);
      if (!a || !b || a !== b) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return nextWords.slice(k).join(" ").trim();
    }
  }

  return incoming;
}
