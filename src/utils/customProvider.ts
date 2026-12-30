import { getAuthIdToken } from "../firebase";
import type {
  CustomApiFormat,
  CustomApiPresetId,
  EngineConfig,
  TokenUsageRecord,
} from "../types/app";
import { cleanTranscriptText } from "./persianText";

async function authenticatedProxyFetch(payload: Record<string, unknown>): Promise<Response> {
  const token = await getAuthIdToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch("/api/proxy/request", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

export interface ActiveEngineBadge {
  shortLabel: string;
  detailLabel: string;
  tone: "emerald" | "sky" | "violet" | "amber";
}

export function getActiveEngineBadge(config: EngineConfig): ActiveEngineBadge {
  if (config.activeEngine === "whisper-api") {
    const model = (config.customModel || "").trim();
    let host = "";
    try {
      if (config.customEndpoint) {
        host = new URL(config.customEndpoint).hostname.replace(/^api\./i, "");
      }
    } catch {
      host = "";
    }
    const detail = [model, host].filter(Boolean).join(" · ") || "تنظیم‌نشده";
    return {
      shortLabel: "API شخصی",
      detailLabel: detail,
      tone: "sky",
    };
  }
  if (config.activeEngine === "local-server") {
    const model = (config.localModelId || "").trim() || "مدل لوکال";
    return {
      shortLabel: "مدل لوکال",
      detailLabel: model,
      tone: "emerald",
    };
  }
  if (config.activeEngine === "browser-live") {
    return {
      shortLabel: "زنده مرورگر",
      detailLabel:
        config.language === "en-US"
          ? "English"
          : config.language === "fa-IR"
            ? "فارسی"
            : "هوشمند",
      tone: "amber",
    };
  }
  return {
    shortLabel: "سرویس ابری",
    detailLabel: "Gemini Transcribe",
    tone: "violet",
  };
}

export interface TranscriptionResult {
  text: string;
  latencyMs: number;
  engine: EngineConfig["activeEngine"];
  model: string;
  usage: TokenUsageRecord;
}

export interface ApiPreset {
  id: CustomApiPresetId;
  label: string;
  badge: string;
  endpoint: string;
  model: string;
  format: CustomApiFormat;
  authHeader: string;
  authPrefix: string;
  audioField: string;
  responsePath: string;
  bodyTemplate: string;
  note: string;
}

export const API_PRESETS: ApiPreset[] = [
  {
    id: "custom",
    label: "شخصی / ایرانی",
    badge: "همه‌کاره",
    endpoint: "",
    model: "",
    format: "multipart-audio",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "text",
    bodyTemplate: "",
    note: "مناسب هر سرویس شخصی، گیت‌وی ایرانی یا سرور REST دلخواه.",
  },
  {
    id: "groq",
    label: "Groq",
    badge: "دارای پلن رایگان",
    endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo",
    format: "multipart-audio",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "text",
    bodyTemplate: "",
    note: "فوق‌سریع با سقف رایگان روزانه؛ نیازمند کلید رایگان از console.groq.com.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    badge: "مدل‌های متنوع و رایگان",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "openai/gpt-4o-mini-audio-preview",
    format: "json-base64-chat",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "choices.0.message.content",
    bodyTemplate: "",
    note: "پشتیبانی از صدها مدل مختلف و مدل‌های دارای برچسب :free از openrouter.ai.",
  },
  {
    id: "avalai",
    label: "AvalAI (ایران)",
    badge: "پرداخت ریالی",
    endpoint: "https://api.avalai.ir/v1/audio/transcriptions",
    model: "whisper-1",
    format: "multipart-audio",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "text",
    bodyTemplate: "",
    note: "گیت‌وی ایرانی سازگار با فرمت صوتی استاندارد بدون نیاز به تغییر IP.",
  },
  {
    id: "gapgpt",
    label: "GapGPT (ایران)",
    badge: "پرداخت ریالی",
    endpoint: "https://api.gapgpt.ir/v1/audio/transcriptions",
    model: "gapgpt/whisper-1",
    format: "multipart-audio",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "text",
    bodyTemplate: "",
    note: "سازگار با گیت‌وی ایرانی GapGPT؛ اگر فقط https://api.gapgpt.ir/v1 وارد شود مسیر صوتی خودکار تکمیل می‌شود.",
  },
  {
    id: "deepgram",
    label: "Deepgram",
    badge: "اعتبار رایگان",
    endpoint: "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&detect_language=true",
    model: "nova-2",
    format: "raw-binary",
    authHeader: "Authorization",
    authPrefix: "Token",
    audioField: "file",
    responsePath: "results.channels.0.alternatives.0.transcript",
    bodyTemplate: "",
    note: "ارسال باینری خام صوت با هدر Token و دقت بسیار بالا روی مکالمات.",
  },
  {
    id: "huggingface",
    label: "HuggingFace",
    badge: "دارای پلن رایگان",
    endpoint: "https://api-inference.huggingface.co/models/openai/whisper-large-v3-turbo",
    model: "openai/whisper-large-v3-turbo",
    format: "raw-binary",
    authHeader: "Authorization",
    authPrefix: "Bearer",
    audioField: "file",
    responsePath: "text",
    bodyTemplate: "",
    note: "اجرای مستقیم مدل‌های متن‌باز Whisper روی HuggingFace با توکن رایگان.",
  },
];

export function stripBase64Prefix(raw: string): string {
  const trimmed = (raw || "").trim();
  if (/^data:/i.test(trimmed)) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx !== -1) {
      return trimmed.slice(commaIdx + 1).replace(/\s+/g, "");
    }
  }
  return trimmed.replace(/\s+/g, "");
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function convertBlobToWav(blob: Blob): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error("AudioContext unavailable");
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const targetRate = 16000;
    const sampleCount = Math.max(1, Math.round(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, sampleCount, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const pcm = rendered.getChannelData(0);

    const buffer = new ArrayBuffer(44 + pcm.length * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + pcm.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([buffer], { type: "audio/wav" });
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function estimateTokensFromText(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  // Rough multilingual estimate (Persian/Arabic ~2.6 chars/token, Latin ~4 chars/token)
  const hasPersian = /[\u0600-\u06FF]/.test(clean);
  return Math.max(1, Math.ceil(clean.length / (hasPersian ? 2.6 : 4)));
}

export function estimateAudioPromptTokens(durationSec: number): number {
  // Audio models commonly bill ~25-32 tokens/sec
  return Math.max(10, Math.round(Math.max(1, durationSec) * 28));
}

export function extractUsageFromJson(
  json: unknown,
  outputText: string,
  durationSec = 0,
): TokenUsageRecord {
  if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    const u = (obj.usage || obj.token_usage || obj.usageMetadata) as Record<string, unknown> | undefined;
    if (u && typeof u === "object") {
      const p = Number(
        u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount ?? u.total_input_tokens ?? 0,
      );
      const c = Number(
        u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount ?? u.total_output_tokens ?? 0,
      );
      const total = Number(u.total_tokens ?? u.totalTokenCount ?? p + c);
      if (total > 0 || p > 0 || c > 0) {
        return {
          promptTokens: Math.max(0, Math.round(p)),
          completionTokens: Math.max(0, Math.round(c)),
          totalTokens: Math.max(0, Math.round(total || p + c)),
          estimated: false,
        };
      }
    }
  }
  const promptTokens = durationSec > 0 ? estimateAudioPromptTokens(durationSec) : 0;
  const completionTokens = estimateTokensFromText(outputText);
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimated: true,
  };
}

export function parseExtraHeaders(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const trimmed = (raw || "").trim();
  if (!trimmed) return result;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (k && v !== undefined && v !== null) {
          result[String(k).trim()] = String(v).trim();
        }
      }
      return result;
    } catch {
      // fall through to line parser
    }
  }

  for (const line of trimmed.split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key && val) result[key] = val;
  }
  return result;
}

export function getByPath(obj: unknown, dotPath: string): unknown {
  if (!obj || !dotPath.trim()) return undefined;
  const parts = dotPath
    .trim()
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      if (Number.isNaN(idx)) return undefined;
      cur = cur[idx];
    } else if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function extractTranscriptText(json: unknown, preferredPath = ""): string {
  if (typeof json === "string") return json.trim();
  if (!json || typeof json !== "object") return "";

  if (preferredPath.trim()) {
    const hit = getByPath(json, preferredPath);
    if (typeof hit === "string" && hit.trim()) return hit.trim();
  }

  const fallbacks = [
    "text",
    "transcript",
    "result",
    "output",
    "output_text",
    "data.text",
    "data.transcript",
    "choices.0.message.content",
    "results.channels.0.alternatives.0.transcript",
    "results.0.text",
    "segments.0.text",
  ];
  for (const p of fallbacks) {
    const v = getByPath(json, p);
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function cleanMimeType(raw: string): string {
  const base = (raw || "audio/webm").split(";")[0].trim().toLowerCase();
  if (base === "video/webm") return "audio/webm";
  return base || "audio/webm";
}

function getAudioExt(mimeType: string): string {
  const clean = cleanMimeType(mimeType);
  if (clean.includes("wav")) return "wav";
  if (clean.includes("mp3") || clean.includes("mpeg")) return "mp3";
  if (clean.includes("ogg")) return "ogg";
  if (clean.includes("m4a") || clean.includes("mp4")) return "mp4";
  if (clean.includes("flac")) return "flac";
  return "webm";
}

export function normalizeSttEndpoint(rawUrl: string, format: CustomApiFormat = "multipart-audio"): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return trimmed;
  if (format === "raw-binary" || format === "custom-json") return trimmed;
  try {
    const u = new URL(trimmed);
    const p = u.pathname.replace(/\/+$/, "");
    if (format === "json-base64-chat") {
      if (p.endsWith("/chat/completions")) return trimmed;
      if (p === "" || p === "/") {
        u.pathname = "/v1/chat/completions";
        return u.toString();
      }
      if (/\/v1$/i.test(p)) {
        u.pathname = `${p}/chat/completions`;
        return u.toString();
      }
      return trimmed;
    }
    // multipart-audio (OpenAI, Groq, AvalAI, GapGPT, OneAPI/NewAPI gateways)
    if (p.endsWith("/audio/transcriptions") || p.endsWith("/audio/translations") || p.endsWith("/inference")) {
      return trimmed;
    }
    if (p === "" || p === "/") {
      u.pathname = "/v1/audio/transcriptions";
      return u.toString();
    }
    if (/\/v1$/i.test(p)) {
      u.pathname = `${p}/audio/transcriptions`;
      return u.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function normalizeTtsEndpoint(rawUrl: string, engine: EngineConfig["ttsEngine"]): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return trimmed;
  if (engine !== "openai-tts") return trimmed;
  try {
    const u = new URL(trimmed);
    const p = u.pathname.replace(/\/+$/, "");
    if (p.endsWith("/audio/speech")) return trimmed;
    if (p === "" || p === "/") {
      u.pathname = "/v1/audio/speech";
      return u.toString();
    }
    if (/\/v1$/i.test(p)) {
      u.pathname = `${p}/audio/speech`;
      return u.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function deriveModelsEndpoint(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return "";
  try {
    const u = new URL(trimmed);
    const p = u.pathname.replace(/\/+$/, "");
    const stripped = p
      .replace(/\/audio\/transcriptions$/i, "")
      .replace(/\/audio\/translations$/i, "")
      .replace(/\/audio\/speech$/i, "")
      .replace(/\/chat\/completions$/i, "")
      .replace(/\/models$/i, "");
    if (stripped === "" || stripped === "/") {
      u.pathname = "/v1/models";
      u.search = "";
      return u.toString();
    }
    if (/\/v1$/i.test(stripped)) {
      u.pathname = `${stripped}/models`;
      u.search = "";
      return u.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function formatHttpError(status: number, rawBody: string, prefix = "خطای Endpoint"): string {
  let detail = "";
  const trimmed = (rawBody || "").trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string; code?: string } | string;
        detail?: string;
        message?: string;
      };
      if (typeof parsed.error === "string") detail = parsed.error;
      else if (parsed.error && typeof parsed.error === "object" && parsed.error.message) {
        detail = String(parsed.error.message);
      } else if (parsed.detail) detail = String(parsed.detail);
      else if (parsed.message) detail = String(parsed.message);
    } catch {
      // ignore json parse error
    }
  }
  const cleanDetail = (detail || trimmed).replace(/\s+/g, " ").slice(0, 180);
  if (status === 401 || status === 403) {
    return `کلید API رد شد یا دسترسی مجاز نیست (${status})${cleanDetail ? `: ${cleanDetail}` : ""}`;
  }
  if (status === 404) {
    return `آدرس Endpoint یا نام مدل پیدا نشد (404)${cleanDetail ? `: ${cleanDetail}` : ""}`;
  }
  if (status === 429) {
    return `سقف درخواست یا اعتبار API پر شده است (429)${cleanDetail ? `: ${cleanDetail}` : ""}`;
  }
  return `${prefix} (${status}): ${cleanDetail || "پاسخ نامعتبر"}`;
}

function buildAuthHeader(
  headers: Record<string, string>,
  headerName: string,
  prefix: string,
  token: string,
) {
  let cleanTok = (token || "").trim().replace(/^["']|["']$/g, "");
  const cleanName = (headerName || "").trim();
  if (!cleanTok || !cleanName) return;
  const cleanPrefix = (prefix || "").trim();
  // Strip duplicated prefix if user pasted e.g. "Bearer sk-..." into token box
  if (cleanPrefix && new RegExp(`^${cleanPrefix}\\s+`, "i").test(cleanTok)) {
    cleanTok = cleanTok.replace(new RegExp(`^${cleanPrefix}\\s+`, "i"), "").trim();
  }
  headers[cleanName] = cleanPrefix ? `${cleanPrefix} ${cleanTok}` : cleanTok;
}

async function fetchWithAutoProxy(
  directFn: () => Promise<Response>,
  proxyFn: () => Promise<Response>,
  preferProxy: boolean,
): Promise<Response> {
  if (preferProxy) {
    return proxyFn();
  }
  try {
    return await directFn();
  } catch (err) {
    // Retry transparently via backend/local proxy on CORS or network failure
    if (err instanceof TypeError) {
      return await proxyFn();
    }
    throw err;
  }
}

export async function transcribeWithCloudDefault(
  blob: Blob,
  config: EngineConfig,
  durationSec = 0,
): Promise<TranscriptionResult> {
  const audioBase64 = await blobToBase64(blob);
  const token = await getAuthIdToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers,
    body: JSON.stringify({
      audioBase64,
      mimeType: blob.type || "audio/webm",
      language: config.language,
      format: config.outputFormat,
      autoPunctuate: config.autoPunctuate,
      stripFillers: config.stripFillers,
      diarize: config.diarize,
      glossary: config.glossary,
      durationSec: durationSec > 0 ? Math.ceil(durationSec) : undefined,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `خطای سرور (${res.status})`);
  }

  const text = cleanTranscriptText(String(data.text || ""));
  const usage: TokenUsageRecord = data.usage
    ? {
        promptTokens: Number(data.usage.promptTokens || 0),
        completionTokens: Number(data.usage.completionTokens || 0),
        totalTokens: Number(data.usage.totalTokens || 0),
        estimated: Boolean(data.usage.estimated),
      }
    : extractUsageFromJson(data, text, durationSec);

  return {
    text,
    latencyMs: Number(data.latencyMs || 0),
    engine: "cloud-default",
    model: String(data.model || "gemini-3.5-transcribe"),
    usage,
  };
}

export async function transcribeWithLocalDesktop(
  blob: Blob,
  config: EngineConfig,
  durationSec = 0,
): Promise<TranscriptionResult> {
  const audioBase64 = await blobToBase64(blob);
  const token = await getAuthIdToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers,
    body: JSON.stringify({
      audioBase64,
      mimeType: cleanMimeType(blob.type),
      language: config.language,
      format: config.outputFormat,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `خطای اجرای مدل لوکال (${res.status})`);
  }
  const text = cleanTranscriptText(String(data.text || ""));
  return {
    text,
    latencyMs: Number(data.latencyMs || 0),
    engine: "local-server",
    model: String(data.model || "local-whisper"),
    usage: data.usage || extractUsageFromJson(data, text, durationSec),
  };
}

export async function transcribeWithUniversalEndpoint(
  blob: Blob,
  config: EngineConfig,
  engineId: "whisper-api" | "local-server",
  durationSec = 0,
): Promise<TranscriptionResult> {
  const formatMode: CustomApiFormat =
    engineId === "local-server" ? "multipart-audio" : config.customFormat || "multipart-audio";
  const rawEndpoint = (
    engineId === "local-server" ? config.localServerUrl : config.customEndpoint
  ).trim();
  if (!rawEndpoint || !/^https?:\/\//i.test(rawEndpoint)) {
    throw new Error("آدرس Endpoint معتبر نیست. با http:// یا https:// وارد کنید.");
  }
  const endpointUrl =
    engineId === "whisper-api" ? normalizeSttEndpoint(rawEndpoint, formatMode) : rawEndpoint;

  const modelName = (
    engineId === "local-server" ? config.localModelId : config.customModel
  ).trim();
  const safeMime = cleanMimeType(blob.type);
  const ext = getAudioExt(safeMime);

  const startedAt = performance.now();
  const headers: Record<string, string> = {
    ...(engineId === "whisper-api" ? parseExtraHeaders(config.customExtraHeaders) : {}),
  };
  if (engineId === "whisper-api") {
    buildAuthHeader(
      headers,
      config.customAuthHeader || "Authorization",
      config.customAuthPrefix ?? "Bearer",
      config.customBearerToken,
    );
  }

  const preferProxy = engineId === "whisper-api" && config.useCorsProxy;

  let res: Response;

  if (formatMode === "json-base64-chat") {
    let chatBlob = blob;
    let audioFormat: "mp3" | "wav" = ext === "mp3" ? "mp3" : "wav";
    if (ext !== "mp3" && ext !== "wav") {
      try {
        chatBlob = await convertBlobToWav(blob);
        audioFormat = "wav";
      } catch {
        chatBlob = blob;
      }
    }
    const base64 = stripBase64Prefix(await blobToBase64(chatBlob));
    const langHint =
      config.language === "en-US"
        ? "Primary language: English. Write spoken numbers as digits (e.g., 123, 2026, 15%)."
        : config.language === "fa-IR"
          ? "Primary language: Persian (Farsi). Keep any English words/terms in Latin script and write spoken numbers as digits."
          : "Auto-detect spoken language (Persian or English). If speech mixes Persian and English, keep English terms/brands/technical words in Latin script and write all spoken numbers as digits (e.g., 123, 2026, 15%).";
    const jsonPayload = {
      model: modelName || "openai/gpt-4o-mini-audio-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Transcribe this audio accurately and return ONLY the transcript. ${langHint}`.trim(),
            },
            {
              type: "input_audio",
              input_audio: {
                data: base64,
                format: audioFormat,
              },
            },
          ],
        },
      ],
    };
    const jsonHeaders = { ...headers, "Content-Type": "application/json" };
    res = await fetchWithAutoProxy(
      () =>
        fetch(endpointUrl, {
          method: "POST",
          headers: jsonHeaders,
          body: JSON.stringify(jsonPayload),
        }),
      () =>
        authenticatedProxyFetch({
          url: endpointUrl,
          method: "POST",
          headers: jsonHeaders,
          bodyType: "json",
          body: jsonPayload,
        }),
      preferProxy,
    );
  } else if (formatMode === "raw-binary") {
    const binHeaders = { ...headers, "Content-Type": safeMime };
    res = await fetchWithAutoProxy(
      () =>
        fetch(endpointUrl, {
          method: "POST",
          headers: binHeaders,
          body: blob,
        }),
      async () => {
        const base64 = await blobToBase64(blob);
        return authenticatedProxyFetch({
          url: endpointUrl,
          method: "POST",
          headers: binHeaders,
          bodyType: "binary-base64",
          bodyBase64: base64,
          contentType: safeMime,
        });
      },
      preferProxy,
    );
  } else if (formatMode === "custom-json") {
    const base64 = await blobToBase64(blob);
    const tpl =
      config.customBodyTemplate.trim() ||
      JSON.stringify({
        model: "{{model}}",
        audio: "{{audioBase64}}",
        mime_type: "{{mimeType}}",
        language: "{{language}}",
      });
    const replaced = tpl
      .replace(/\{\{audioBase64\}\}/g, base64)
      .replace(/\{\{mimeType\}\}/g, safeMime)
      .replace(/\{\{model\}\}/g, modelName)
      .replace(/\{\{language\}\}/g, config.language || "auto")
      .replace(/\{\{format\}\}/g, config.outputFormat || "plain");

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(replaced);
    } catch {
      throw new Error("قالب JSON سفارشی معتبر نیست. ساختار گیومه‌ها و کاماها را بررسی کنید.");
    }
    const jsonHeaders = { ...headers, "Content-Type": "application/json" };
    res = await fetchWithAutoProxy(
      () =>
        fetch(endpointUrl, {
          method: "POST",
          headers: jsonHeaders,
          body: JSON.stringify(parsedBody),
        }),
      () =>
        authenticatedProxyFetch({
          url: endpointUrl,
          method: "POST",
          headers: jsonHeaders,
          bodyType: "json",
          body: parsedBody,
        }),
      preferProxy,
    );
  } else {
    // Standard multipart-audio (OpenAI / Groq / AvalAI / GapGPT / local whisper.cpp / Faster-Whisper)
    const fieldName = (config.customAudioField || "file").trim() || "file";
    const fields: Record<string, string> = {};
    if (modelName) fields.model = modelName;
    if (config.language && config.language !== "auto") {
      fields.language = config.language === "en-US" ? "en" : "fa";
    }
    if (config.outputFormat === "srt") fields.response_format = "srt";
    else if (config.outputFormat === "vtt") fields.response_format = "vtt";
    else fields.response_format = "json";

    res = await fetchWithAutoProxy(
      () => {
        const form = new FormData();
        form.append(
          fieldName,
          new File([blob], `ava-audio.${ext}`, { type: safeMime }),
        );
        for (const [k, v] of Object.entries(fields)) {
          form.append(k, v);
        }
        return fetch(endpointUrl, {
          method: "POST",
          headers,
          body: form,
        });
      },
      async () => {
        const base64 = await blobToBase64(blob);
        return authenticatedProxyFetch({
          url: endpointUrl,
          method: "POST",
          headers,
          bodyType: "multipart",
          audioField: fieldName,
          fileName: `ava-audio.${ext}`,
          mimeType: safeMime,
          bodyBase64: base64,
          fields,
        });
      },
      preferProxy,
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(formatHttpError(res.status, errText));
  }

  const contentType = res.headers.get("content-type") || "";
  let text = "";
  let usage: TokenUsageRecord;
  if (contentType.includes("application/json")) {
    const json = await res.json();
    text = cleanTranscriptText(extractTranscriptText(json, config.customResponsePath));
    usage = extractUsageFromJson(json, text, durationSec);
  } else {
    text = cleanTranscriptText(await res.text());
    usage = extractUsageFromJson(null, text, durationSec);
  }

  return {
    text,
    latencyMs: Math.round(performance.now() - startedAt),
    engine: engineId,
    model: modelName || (engineId === "local-server" ? "local-whisper" : "custom-stt"),
    usage,
  };
}

export async function testCustomApiConnection(
  endpointUrl: string,
  authHeader: string,
  authPrefix: string,
  token: string,
  extraHeadersRaw: string,
  useCorsProxy: boolean,
  format: CustomApiFormat = "multipart-audio",
): Promise<{ ok: boolean; status: number; latencyMs: number; message: string }> {
  const cleanRaw = endpointUrl.trim();
  if (!cleanRaw || !/^https?:\/\//i.test(cleanRaw)) {
    return { ok: false, status: 0, latencyMs: 0, message: "آدرس باید با http:// یا https:// شروع شود." };
  }

  const normalizedTarget = normalizeSttEndpoint(cleanRaw, format);
  const modelsProbe = format === "raw-binary" || format === "custom-json" ? "" : deriveModelsEndpoint(normalizedTarget);
  const probeUrl = modelsProbe || normalizedTarget;

  const headers: Record<string, string> = parseExtraHeaders(extraHeadersRaw);
  buildAuthHeader(headers, authHeader, authPrefix, token);
  const start = performance.now();

  const runProbe = (url: string) =>
    fetchWithAutoProxy(
      () => fetch(url, { method: "GET", headers }),
      () =>
        authenticatedProxyFetch({
          url,
          method: "GET",
          headers,
          bodyType: "none",
        }),
      useCorsProxy,
    );

  try {
    let res = await runProbe(probeUrl);
    if (res.status === 404 && probeUrl !== normalizedTarget) {
      res = await runProbe(normalizedTarget);
    }

    const latencyMs = Math.round(performance.now() - start);
    if (res.ok) {
      return {
        ok: true,
        status: res.status,
        latencyMs,
        message: `اتصال موفق و کلید معتبر است (${res.status}) · ${latencyMs}ms`,
      };
    }
    if (res.status === 405 || res.status === 400 || res.status === 422) {
      return {
        ok: true,
        status: res.status,
        latencyMs,
        message: `سرور در دسترس است (${res.status}) · ${latencyMs}ms`,
      };
    }
    if (res.status === 401 || res.status === 403) {
      const errBody = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        latencyMs,
        message: formatHttpError(res.status, errBody, "احراز هویت رد شد"),
      };
    }
    const errBody = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      latencyMs,
      message: formatHttpError(res.status, errBody, "کد پاسخ غیرمنتظره"),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "خطای شبکه";
    return {
      ok: false,
      status: 0,
      latencyMs: Math.round(performance.now() - start),
      message: `خطای اتصال: ${msg} — اگر از API ایرانی استفاده می‌کنید، پروکسی ضد-CORS را روشن نگه دارید.`,
    };
  }
}

export async function synthesizeSpeechWithConfig(
  text: string,
  config: EngineConfig,
): Promise<{
  mode: "audio" | "browser";
  audioBase64?: string;
  mimeType?: string;
  usage: TokenUsageRecord;
}> {
  const cleanText = text.trim();
  if (!cleanText) throw new Error("متنی برای تبدیل به صوت وجود ندارد.");

  if (config.ttsEngine === "browser-speech") {
    return {
      mode: "browser",
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimated: false },
    };
  }

  if (config.ttsEngine === "cloud-default") {
    const token = await getAuthIdToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/tts", {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: cleanText,
        language: config.language === "en-US" ? "en-US" : "fa-IR",
        voice: config.ttsVoice || "Kore",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.audioBase64) {
      throw new Error(data.error || "تولید صدا ناموفق بود.");
    }
    const usage: TokenUsageRecord = data.usage || {
      promptTokens: estimateTokensFromText(cleanText),
      completionTokens: 0,
      totalTokens: estimateTokensFromText(cleanText),
      estimated: true,
    };
    return {
      mode: "audio",
      audioBase64: data.audioBase64,
      mimeType: data.mimeType || "audio/wav",
      usage,
    };
  }

  // OpenAI-compatible or fully custom TTS API
  const rawUrl = config.ttsEndpoint.trim();
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    throw new Error("آدرس Endpoint تبدیل متن به صوت (TTS) معتبر نیست.");
  }
  const url = normalizeTtsEndpoint(rawUrl, config.ttsEngine);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...parseExtraHeaders(config.ttsExtraHeaders),
  };
  buildAuthHeader(
    headers,
    config.ttsAuthHeader || "Authorization",
    config.ttsAuthPrefix ?? "Bearer",
    config.ttsToken,
  );

  const payload =
    config.ttsEngine === "openai-tts"
      ? {
          model: config.ttsModel.trim() || "tts-1",
          voice: config.ttsVoice.trim() || "alloy",
          input: cleanText,
          response_format: "mp3",
        }
      : {
          model: config.ttsModel.trim() || undefined,
          voice: config.ttsVoice.trim() || undefined,
          input: cleanText,
          text: cleanText,
        };

  const res = await fetchWithAutoProxy(
    () =>
      fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      }),
    () =>
      authenticatedProxyFetch({
        url,
        method: "POST",
        headers,
        bodyType: "json",
        body: payload,
      }),
    config.ttsUseCorsProxy,
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(formatHttpError(res.status, errText, "خطای سرویس TTS"));
  }

  const promptTokens = estimateTokensFromText(cleanText);
  const ct = res.headers.get("content-type") || "";
  if (config.ttsResponseMode === "json-base64" || ct.includes("application/json")) {
    const json = await res.json();
    const raw =
      getByPath(json, config.ttsResponsePath || "audio") ||
      getByPath(json, "audio_base64") ||
      getByPath(json, "data.audio") ||
      getByPath(json, "audioContent");
    if (typeof raw !== "string" || !raw.trim()) {
      throw new Error("داده صوتی Base64 در پاسخ سرویس TTS پیدا نشد.");
    }
    return {
      mode: "audio",
      audioBase64: stripBase64Prefix(raw),
      mimeType: "audio/mp3",
      usage: extractUsageFromJson(json, cleanText, 0),
    };
  }

  const audioBlob = await res.blob();
  const base64 = await blobToBase64(audioBlob);
  return {
    mode: "audio",
    audioBase64: base64,
    mimeType: audioBlob.type || "audio/mpeg",
    usage: { promptTokens, completionTokens: 0, totalTokens: promptTokens, estimated: true },
  };
}

export function downloadTextFile(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  const isDesktop = typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);
  const safeName = filename.replace(/[^A-Za-z0-9._-]/g, "_") || "ava-output.txt";

  if (!isDesktop && typeof document !== "undefined") {
    try {
      const form = document.createElement("form");
      form.method = "POST";
      form.action = "/api/export/text";
      form.style.display = "none";

      const fields: Record<string, string> = {
        content,
        filename: safeName,
        mime,
      };
      for (const [k, v] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = v;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
      window.setTimeout(() => {
        try {
          form.remove();
        } catch {
          // ignore
        }
      }, 2000);
      return;
    } catch {
      // fall through to blob download
    }
  }

  const needsBom = mime.toLowerCase().startsWith("text/");
  const blob = new Blob([(needsBom ? "\uFEFF" : "") + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
  }, 60000);
}

export function formatAsSrt(text: string, durationSec: number): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (/^\d+\s*\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(trimmed)) return trimmed;
  const sentences = trimmed.split(/(?<=[.!؟\n])\s+/).filter(Boolean);
  const chunkCount = Math.max(1, sentences.length);
  const totalMs = Math.max(2000, Math.round((durationSec || chunkCount * 3) * 1000));
  const stepMs = Math.floor(totalMs / chunkCount);

  const fmt = (ms: number) => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const rem = ms % 1000;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rem).padStart(3, "0")}`;
  };

  return sentences
    .map((line, i) => `${i + 1}\n${fmt(i * stepMs)} --> ${fmt((i + 1) * stepMs)}\n${line.trim()}`)
    .join("\n\n");
}

export function formatAsVtt(text: string, durationSec: number): string {
  const srt = formatAsSrt(text, durationSec);
  if (!srt) return "WEBVTT\n\n";
  if (text.trim().startsWith("WEBVTT")) return text.trim();
  return `WEBVTT\n\n${srt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")}`;
}
