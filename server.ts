import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createZipBuffer, type ZipEntry } from "./server/zip.js";
import { getElectronPackageFiles } from "./server/electronPackage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "microphone=(self)");
  next();
});

// Allow larger payloads for audio clips (base64 up to ~35MB) and form-based file downloads
app.use(express.json({ limit: "40mb" }));
app.use(express.urlencoded({ extended: false, limit: "10mb" }));

// Shared standard client for text post-processing (gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for audio transcription & TTS (gemini-3.5-transcribe / gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB strict limit

const ALLOWED_AUDIO_MIME_PREFIXES = [
  "audio/webm",
  "audio/mp3",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/x-aac",
  "audio/flac",
  "audio/x-flac",
  "audio/x-ms-wma",
  "audio/amr",
];

function isDisallowedNonAudioBuffer(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true; // GIF
  if (buf[0] === 0x42 && buf[1] === 0x4d) return true; // BMP
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return true; // PDF
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return true; // WEBP
  }
  const head = buf.subarray(0, 32).toString("utf8").trimStart().toLowerCase();
  if (head.startsWith("<?xml") || head.startsWith("<svg") || head.startsWith("<!doctype html") || head.startsWith("<html")) {
    return true;
  }
  return false;
}

function normalizeMimeType(raw: string): string {
  const base = raw.split(";")[0].trim().toLowerCase();
  if (base === "audio/mpeg" || base === "audio/mp3") return "audio/mp3";
  if (base === "audio/x-wav" || base === "audio/wave") return "audio/wav";
  if (base === "audio/m4a" || base === "audio/x-m4a") return "audio/mp4";
  if (base === "audio/x-flac") return "audio/flac";
  if (base === "audio/x-aac") return "audio/aac";
  return base;
}

function getApiErrorPayload(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = e?.message || "خطای غیرمنتظره در ارتباط با سرویس تبدیل صوت.";
  const status = e?.status || e?.statusCode || 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: "سرویس ابری پیش‌فرض در این محیط پیکربندی نشده است. از پنل Secrets یا یک موتور جایگزین استفاده کنید.",
    };
  }
  if (status === 400 && /API_KEY_INVALID/i.test(rawMessage)) {
    return { status: 400, message: "کلید سرویس در پنل Settings > Secrets معتبر نیست." };
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
    return { status: 403, message: "دسترسی به سرویس رد شد. تنظیمات Settings > Secrets را بررسی کنید." };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return { status: 429, message: "محدودیت تعداد درخواست موقتاً پر شده است. چند لحظه بعد دوباره تلاش کنید." };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    cloudAvailable: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

const IGNORED_EXPORT_NAMES = new Set([
  "node_modules",
  ".git",
  ".aistudio",
  "src",
  "server",
  "dist",
  "server.mjs",
  "server.js",
  "package.json",
  "package-lock.json",
  "bun.lock",
  "tsconfig.json",
  "vite.config.ts",
  "metadata.json",
]);

function collectStaticFiles(dir: string, prefix = ""): ZipEntry[] {
  const entries: ZipEntry[] = [];
  if (!fs.existsSync(dir)) return entries;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_EXPORT_NAMES.has(dirent.name) || dirent.name.startsWith(".env")) {
      continue;
    }
    const fullPath = path.join(dir, dirent.name);
    const relName = prefix ? `${prefix}/${dirent.name}` : dirent.name;
    if (dirent.isDirectory()) {
      entries.push(...collectStaticFiles(fullPath, relName));
    } else if (dirent.isFile()) {
      if (
        dirent.name.endsWith(".map") ||
        dirent.name.endsWith(".ts") ||
        dirent.name.endsWith(".tsx")
      ) {
        continue;
      }
      entries.push({
        name: `renderer/${relName}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }
  return entries;
}

let pendingClientBuild: Promise<string> | null = null;
let cachedZip: { mtimeMs: number; buffer: Buffer } | null = null;

function findBuiltDistDir(): string | null {
  const candidates = [
    path.join(__dirname, "dist"),
    path.resolve(process.cwd(), "dist"),
  ];
  if (path.basename(__dirname) === "dist") {
    candidates.unshift(__dirname);
  }
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "index.html")) &&
      fs.existsSync(path.join(dir, "assets"))
    ) {
      return dir;
    }
  }
  return null;
}

async function ensureBuiltDistDir(): Promise<string> {
  const existing = findBuiltDistDir();
  if (existing) return existing;

  if (!pendingClientBuild) {
    pendingClientBuild = (async () => {
      const { build } = await import("vite");
      await build({
        root: process.cwd(),
        logLevel: "error",
      });
      const built = findBuiltDistDir();
      if (!built) {
        throw new Error("خروجی بیلد رابط کاربری (dist/index.html) ساخته نشد.");
      }
      return built;
    })().finally(() => {
      pendingClientBuild = null;
    });
  }
  return pendingClientBuild;
}

app.get("/api/export/windows-package", async (_req, res) => {
  try {
    const distDir = await ensureBuiltDistDir();
    const indexStat = fs.statSync(path.join(distDir, "index.html"));

    let zipBuf: Buffer;
    if (cachedZip && cachedZip.mtimeMs === indexStat.mtimeMs) {
      zipBuf = cachedZip.buffer;
    } else {
      const rendererEntries = collectStaticFiles(distDir);
      const electronEntries = getElectronPackageFiles();
      zipBuf = createZipBuffer([...electronEntries, ...rendererEntries]);
      cachedZip = { mtimeMs: indexStat.mtimeMs, buffer: zipBuf };
    }

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="AvaFlow-Windows-Desktop.zip"');
    res.setHeader("Content-Length", String(zipBuf.length));
    res.setHeader("Cache-Control", "no-store");
    return res.send(zipBuf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "خطا در ساخت پکیج دسکتاپ ویندوز.";
    console.error("[export/windows-package] error:", msg);
    return res.status(500).json({ error: msg });
  }
});

app.post("/api/export/text", (req, res) => {
  try {
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    if (content.length > 5 * 1024 * 1024) {
      return res.status(413).json({ error: "حجم فایل خروجی بیشتر از حد مجاز (۵ مگابایت) است." });
    }
    const rawName = typeof req.body?.filename === "string" ? req.body.filename : "ava-output.txt";
    const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 100) || "ava-output.txt";
    const rawMime = typeof req.body?.mime === "string" ? req.body.mime : "text/plain;charset=utf-8";
    const allowedMimes = [
      "text/plain;charset=utf-8",
      "text/markdown;charset=utf-8",
      "text/vtt;charset=utf-8",
      "application/json",
      "application/json;charset=utf-8",
    ];
    const safeMime = allowedMimes.includes(rawMime.toLowerCase()) ? rawMime : "text/plain;charset=utf-8";
    const needsBom = safeMime.startsWith("text/");
    const payload = Buffer.from((needsBom ? "\uFEFF" : "") + content, "utf8");
    res.setHeader("Content-Type", safeMime);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("Content-Length", String(payload.length));
    res.setHeader("Cache-Control", "no-store");
    return res.send(payload);
  } catch {
    return res.status(500).json({ error: "خطا در آماده‌سازی فایل خروجی." });
  }
});

function extractInteractionUsage(
  interaction: unknown,
  fallbackPromptTokens: number,
  fallbackOutputText: string,
): { promptTokens: number; completionTokens: number; totalTokens: number; estimated: boolean } {
  const obj = interaction as {
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_tokens?: number;
      input_tokens?: number;
      output_tokens?: number;
    };
  };
  const u = obj?.usage;
  if (u) {
    const p = Number(u.total_input_tokens ?? u.input_tokens ?? 0);
    const c = Number(u.total_output_tokens ?? u.output_tokens ?? 0);
    const total = Number(u.total_tokens ?? p + c);
    if (total > 0 || p > 0 || c > 0) {
      return {
        promptTokens: Math.max(0, Math.round(p)),
        completionTokens: Math.max(0, Math.round(c)),
        totalTokens: Math.max(0, Math.round(total || p + c)),
        estimated: false,
      };
    }
  }
  const hasPersian = /[\u0600-\u06FF]/.test(fallbackOutputText);
  const comp = fallbackOutputText.trim()
    ? Math.max(1, Math.ceil(fallbackOutputText.trim().length / (hasPersian ? 2.6 : 4)))
    : 0;
  return {
    promptTokens: Math.max(0, Math.round(fallbackPromptTokens)),
    completionTokens: comp,
    totalTokens: Math.max(0, Math.round(fallbackPromptTokens)) + comp,
    estimated: true,
  };
}

function isBlockedPrivateHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "::" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost")
    ) {
      return true;
    }
    if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
    if (host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("::ffff:")) {
      return true;
    }
    if (/^127\./.test(host)) return true;
    if (/^0\./.test(host)) return true;
    if (/^10\./.test(host)) return true;
    if (/^192\.168\./.test(host)) return true;
    if (/^169\.254\./.test(host)) return true;
    const m100 = host.match(/^100\.(\d+)\./);
    if (m100 && Number(m100[1]) >= 64 && Number(m100[1]) <= 127) return true;
    const m172 = host.match(/^172\.(\d+)\./);
    if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
    return false;
  } catch {
    return true;
  }
}

function stripBase64Prefix(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (/^data:/i.test(trimmed)) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx !== -1) {
      return trimmed.slice(commaIdx + 1).replace(/\s+/g, "");
    }
  }
  return trimmed.replace(/\s+/g, "");
}

function cleanTranscriptText(raw: string): string {
  let out = String(raw || "");
  if (!out) return "";
  const asrIdx = out.toLowerCase().lastIndexOf("<asr_text>");
  if (asrIdx !== -1) {
    out = out.slice(asrIdx + "<asr_text>".length);
  }
  return out
    .replace(/<\/?asr_text>/gi, "")
    .replace(/<\|[^|]*\|>/g, "")
    .replace(/^\s*(?:detected\s+)?language\s*[:=]?\s*[A-Za-z_-]+\s*(?:<[^>]+>)?\s*[:\-]?\s*/i, "")
    .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER|NOISE)\]/gi, "")
    .replace(/\((?:music|silence|applause|laughter|noise)\)/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

app.post("/api/proxy/request", async (req, res) => {
  try {
    const {
      url,
      method = "POST",
      headers = {},
      bodyType = "none",
      body,
      bodyBase64,
      audioField = "file",
      fileName = "ava-audio.webm",
      mimeType = "audio/webm",
      contentType,
      fields = {},
    } = req.body ?? {};

    if (!url || typeof url !== "string" || isBlockedPrivateHost(url)) {
      return res.status(400).json({ error: "آدرس مقصد نامعتبر یا محدود شده است." });
    }

    const safeMethod = ["GET", "POST", "HEAD"].includes(String(method).toUpperCase())
      ? String(method).toUpperCase()
      : "POST";

    const outHeaders: Record<string, string> = {};
    if (headers && typeof headers === "object") {
      for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
        const cleanKey = k.replace(/[\r\n:]/g, "").trim();
        const lk = cleanKey.toLowerCase();
        if (!cleanKey || ["host", "content-length", "connection", "cookie"].includes(lk)) continue;
        if (v !== undefined && v !== null) {
          outHeaders[cleanKey] = String(v).replace(/[\r\n]/g, "");
        }
      }
    }
    const lowerKeys = new Set(Object.keys(outHeaders).map((k) => k.toLowerCase()));
    if (!lowerKeys.has("user-agent")) outHeaders["User-Agent"] = "AvaFlow/2.2";
    if (!lowerKeys.has("accept")) outHeaders["Accept"] = "application/json, */*";

    let fetchBody: BodyInit | undefined;
    if (safeMethod !== "GET" && safeMethod !== "HEAD") {
      if (bodyType === "json") {
        outHeaders["Content-Type"] = outHeaders["Content-Type"] || "application/json";
        fetchBody = JSON.stringify(body ?? {});
      } else if (bodyType === "binary-base64" && typeof bodyBase64 === "string") {
        const cleanCt = String(contentType || mimeType || "application/octet-stream").split(";")[0].trim();
        const raw = Buffer.from(stripBase64Prefix(bodyBase64), "base64");
        outHeaders["Content-Type"] = cleanCt || "application/octet-stream";
        fetchBody = raw;
      } else if (bodyType === "multipart" && typeof bodyBase64 === "string") {
        delete outHeaders["Content-Type"];
        delete outHeaders["content-type"];
        const form = new FormData();
        const raw = Buffer.from(stripBase64Prefix(bodyBase64), "base64");
        const cleanMime = String(mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
        const safeFileName = String(fileName || "ava-audio.webm").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "ava-audio.webm";
        const blob = new Blob([raw], { type: cleanMime });
        form.append(String(audioField || "file").replace(/[\r\n"]/g, ""), blob, safeFileName);
        if (fields && typeof fields === "object") {
          for (const [fk, fv] of Object.entries(fields as Record<string, unknown>)) {
            if (fv !== undefined && fv !== null) {
              form.append(fk, String(fv));
            }
          }
        }
        fetchBody = form;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    let upstream: Response;
    try {
      upstream = await fetch(url, {
        method: safeMethod,
        headers: outHeaders,
        body: fetchBody,
        redirect: "error",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const upstreamCt = upstream.headers.get("content-type") || "application/octet-stream";
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status);
    res.setHeader("Content-Type", upstreamCt);
    res.setHeader("Cache-Control", "no-store");
    return res.send(buf);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return res.status(504).json({ error: "زمان انتظار برای پاسخ سرور مقصد به پایان رسید." });
    }
    const msg = err instanceof Error ? err.message : "خطا در ارتباط پروکسی با سرور مقصد.";
    return res.status(502).json({ error: msg });
  }
});

app.post("/api/transcribe", async (req, res) => {
  const startedAt = Date.now();
  try {
    const {
      audioBase64,
      mimeType,
      language = "auto",
      format = "plain",
      autoPunctuate = true,
      glossary = "",
      diarize = false,
      stripFillers = false,
    } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== "string") {
      return res.status(400).json({ error: "داده صوتی دریافت نشد." });
    }
    if (!mimeType || typeof mimeType !== "string") {
      return res.status(400).json({ error: "نوع فایل صوتی مشخص نیست." });
    }

    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_MIME_PREFIXES.includes(baseMime)) {
      return res.status(400).json({ error: `فقط فایل صوتی مجاز است. فرمت پشتیبانی نمی‌شود: ${baseMime}` });
    }

    const normalizedMime = normalizeMimeType(baseMime);
    const cleanedBase64 = stripBase64Prefix(audioBase64);

    if (cleanedBase64.length < 100) {
      return res.status(400).json({ error: "فایل صوتی خیلی کوتاه یا خالی است." });
    }

    const decodedBuf = Buffer.from(cleanedBase64, "base64");
    if (decodedBuf.length > MAX_AUDIO_BYTES) {
      return res.status(413).json({ error: "حجم فایل صوتی نباید بیشتر از ۲۰ مگابایت باشد." });
    }
    if (isDisallowedNonAudioBuffer(decodedBuf)) {
      return res.status(400).json({ error: "محتوای فایل ارسالی صوت معتبر نیست (تصویر یا سند شناسایی شد)." });
    }

    const safeLang = language === "en-US" ? "en-US" : "fa-IR";
    const instructions: string[] = [
      "Transcribe this audio accurately in its spoken language (Persian or English).",
      "Output ONLY the raw spoken transcript text. Never include tags like <asr_text>, language names, headers, commentary, preamble, or markdown code fences.",
      `Expected language: ${safeLang === "en-US" ? "English" : "Persian (Farsi)"}.`,
    ];
    if (autoPunctuate) {
      instructions.push("Include proper natural punctuation and paragraph breaks.");
    } else {
      instructions.push("Keep punctuation minimal and raw.");
    }
    if (stripFillers) {
      instructions.push("Remove filler words, stutters, and vocal hesitations (like um, uh, ام، آها، چیزه).");
    }
    if (diarize) {
      instructions.push("If multiple speakers exist, label them cleanly (e.g., گوینده ۱: / Speaker 1:).");
    }
    if (format === "srt") {
      instructions.push("Format the output strictly as valid SRT subtitles with sequential numbers and HH:MM:SS,mmm --> HH:MM:SS,mmm timestamps.");
    } else if (format === "vtt") {
      instructions.push("Format the output strictly as valid WebVTT subtitles starting with WEBVTT.");
    } else if (format === "timestamps") {
      instructions.push("Prefix each sentence or segment with [MM:SS] timestamps.");
    }
    if (typeof glossary === "string" && glossary.trim().length > 0) {
      instructions.push(`Pay special attention to spelling these custom terms accurately: ${glossary.trim().slice(0, 600)}.`);
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: cleanedBase64,
          mime_type: normalizedMime,
        },
        {
          type: "text",
          text: instructions.join(" "),
        },
      ],
      store: false,
    });

    const text = cleanTranscriptText(interaction.output_text || "");
    const latencyMs = Date.now() - startedAt;
    const estAudioTokens = Math.max(15, Math.round((cleanedBase64.length * 0.75) / 600));
    const usage = extractInteractionUsage(interaction, estAudioTokens, text);

    return res.json({
      text,
      latencyMs,
      engine: "cloud-default",
      model: "gemini-3.5-transcribe",
      usage,
    });
  } catch (err) {
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  }
});

app.post("/api/transform", async (req, res) => {
  try {
    const { text, task, targetLang = "English" } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "متنی برای پردازش وجود ندارد." });
    }

    const safeTask = String(task || "cleanup");
    const safeLang = String(targetLang || "English").slice(0, 40);

    const promptMap: Record<string, string> = {
      cleanup: "Clean up this speech transcript: remove filler words, repetitions, and transcription slips while keeping the exact original meaning and language. Output only the cleaned text.",
      punctuation: "Fix punctuation, spacing, Persian half-spaces (نیم‌فاصله) if Persian, and paragraph structure in this transcript without changing the wording. Output only the corrected text.",
      formal: "Rewrite this transcript in a clear, polite, formal tone keeping the same language and all facts. Output only the rewritten text.",
      bullets: "Convert this transcript into crisp, concise bullet points in the same language. Output only the bullet list.",
      summarize: "Summarize the key message of this transcript in 2 to 4 clear sentences in the same language. Output only the summary.",
      translate: `Translate this transcript accurately and naturally into ${safeLang}. Output only the translation.`,
    };

    const instruction = promptMap[safeTask] || promptMap.cleanup;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: instruction,
      input: text.slice(0, 20000),
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

    const outText = (interaction.output_text || "").trim();
    const usage = extractInteractionUsage(
      interaction,
      Math.max(5, Math.ceil(text.length / 3)),
      outText,
    );

    return res.json({
      text: outText,
      task: safeTask,
      usage,
    });
  } catch (err) {
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  }
});

app.post("/api/tts", async (req, res) => {
  try {
    const { text, voice = "Kore", language = "fa-IR" } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "متنی برای خواندن صوتی وجود ندارد." });
    }

    const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
    const chosenVoice = allowedVoices.includes(voice) ? voice : "Kore";
    const allowedLanguages = ["fa-IR", "en-US", "ar-SA", "tr-TR", "de-DE", "fr-FR"];
    const chosenLang =
      typeof language === "string" && allowedLanguages.includes(language) ? language : "fa-IR";

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: text.trim().slice(0, 3000),
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: chosenLang,
            voice: chosenVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: "خروجی صوتی تولید نشد." });
    }

    const usage = extractInteractionUsage(
      interaction,
      Math.max(5, Math.ceil(text.trim().length / 3)),
      "",
    );

    return res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      usage,
    });
  } catch (err) {
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Ava Island server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
