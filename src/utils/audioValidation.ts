export const MAX_AUDIO_FILE_SIZE_MB = 20;
export const MAX_AUDIO_FILE_SIZE_BYTES = MAX_AUDIO_FILE_SIZE_MB * 1024 * 1024;
export const MAX_AUDIO_DURATION_SEC = 600; // 10 minutes
export const MAX_AUDIO_DURATION_LABEL = "۱۰ دقیقه";

export const ALLOWED_AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "m4a",
  "ogg",
  "opus",
  "webm",
  "flac",
  "aac",
  "wma",
  "amr",
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
  "audio/opus",
  "audio/webm",
  "audio/flac",
  "audio/x-flac",
  "audio/aac",
  "audio/x-aac",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/x-ms-wma",
  "audio/amr",
] as const;

export const AUDIO_FILE_ACCEPT = [
  ...ALLOWED_AUDIO_EXTENSIONS.map((ext) => `.${ext}`),
  ...ALLOWED_AUDIO_MIME_TYPES,
].join(",");

export type AudioValidationResult =
  | { ok: true; durationSec: number }
  | { ok: false; error: string };

function getFileExtension(name: string): string {
  const clean = String(name || "").trim().toLowerCase();
  const idx = clean.lastIndexOf(".");
  return idx === -1 ? "" : clean.slice(idx + 1);
}

async function detectDisallowedMagicBytes(file: File): Promise<string | null> {
  try {
    const slice = file.slice(0, 32);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 4) return null;

    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return "image";
    }
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return "image";
    }
    // GIF: GIF8
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return "image";
    }
    // BMP: BM
    if (buf[0] === 0x42 && buf[1] === 0x4d) {
      return "image";
    }
    // TIFF: II*\0 or MM\0*
    if (
      (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
      (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
    ) {
      return "image";
    }
    // WEBP: RIFF....WEBP
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) {
      return "image";
    }
    // PDF: %PDF
    if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      return "document";
    }
    // SVG / XML / HTML text prefix
    const ascii = String.fromCharCode(...buf).trimStart().toLowerCase();
    if (
      ascii.startsWith("<?xml") ||
      ascii.startsWith("<svg") ||
      ascii.startsWith("<!doctype html") ||
      ascii.startsWith("<html")
    ) {
      return "document";
    }
    // ZIP / DOCX / XLSX / PPTX
    if (buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05)) {
      return "document";
    }
  } catch {
    // ignore read error; metadata decode will still verify
  }
  return null;
}

function probeAudioDuration(file: File): Promise<{ ok: true; durationSec: number } | { ok: false }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement("audio");
    audio.preload = "metadata";

    let settled = false;
    const finish = (res: { ok: true; durationSec: number } | { ok: false }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      try {
        audio.load();
      } catch {
        // ignore
      }
      URL.revokeObjectURL(url);
      resolve(res);
    };

    const timer = window.setTimeout(() => finish({ ok: false }), 6000);

    audio.onloadedmetadata = () => {
      const dur = audio.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finish({ ok: true, durationSec: dur });
      } else {
        // Some recorded webm streams report Infinity duration; allow only if valid audio loaded
        finish({ ok: true, durationSec: 0 });
      }
    };

    audio.onerror = () => finish({ ok: false });
    audio.src = url;
  });
}

export async function validateAudioFile(file: File): Promise<AudioValidationResult> {
  if (!file || file.size === 0) {
    return { ok: false, error: "فایل انتخاب‌شده خالی است." };
  }

  const rawMime = String(file.type || "").split(";")[0].trim().toLowerCase();
  const ext = getFileExtension(file.name);

  if (rawMime.startsWith("image/")) {
    return {
      ok: false,
      error: "فقط فایل‌های صوتی مجاز هستند. امکان بارگذاری عکس یا تصویر وجود ندارد.",
    };
  }
  if (rawMime.startsWith("video/")) {
    return {
      ok: false,
      error: "فایل‌های ویدیویی مجاز نیستند. لطفاً فقط فایل صوتی انتخاب کنید.",
    };
  }
  if (rawMime && !ALLOWED_AUDIO_MIME_TYPES.includes(rawMime as (typeof ALLOWED_AUDIO_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: `فرمت «${rawMime}» مجاز نیست. فرمت‌های صوتی مجاز: MP3، WAV، M4A، OGG، OPUS، WEBM، FLAC و AAC.`,
    };
  }
  if (!ext || !ALLOWED_AUDIO_EXTENSIONS.includes(ext as (typeof ALLOWED_AUDIO_EXTENSIONS)[number])) {
    return {
      ok: false,
      error: "فقط فایل‌های صوتی با پسوندهای مجاز (MP3، WAV، M4A، OGG، OPUS، WEBM، FLAC، AAC) پذیرفته می‌شوند.",
    };
  }

  if (file.size > MAX_AUDIO_FILE_SIZE_BYTES) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `حجم فایل (${sizeMB} مگابایت) بیشتر از حد مجاز است. حداکثر حجم مجاز: ${MAX_AUDIO_FILE_SIZE_MB} مگابایت.`,
    };
  }

  const disguised = await detectDisallowedMagicBytes(file);
  if (disguised === "image") {
    return {
      ok: false,
      error: "محتوای این فایل تصویر است، نه صوت. تغییر پسوند تصویر به صوت مجاز نیست.",
    };
  }
  if (disguised === "document") {
    return {
      ok: false,
      error: "محتوای این فایل سند یا صفحه وب است، نه فایل صوتی معتبر.",
    };
  }

  const probed = await probeAudioDuration(file);
  if (!probed.ok) {
    return {
      ok: false,
      error: "این فایل به‌عنوان صوت معتبر قابل خواندن نیست. لطفاً یک فایل صوتی سالم انتخاب کنید.",
    };
  }

  if (probed.durationSec > MAX_AUDIO_DURATION_SEC) {
    const mins = (probed.durationSec / 60).toFixed(1);
    return {
      ok: false,
      error: `مدت زمان فایل صوتی (${mins} دقیقه) بیشتر از حد مجاز است. حداکثر زمان مجاز: ${MAX_AUDIO_DURATION_LABEL}.`,
    };
  }

  return { ok: true, durationSec: Math.round(probed.durationSec) };
}
