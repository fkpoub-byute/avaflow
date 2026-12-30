export type FaceEmotion =
  | "idle"
  | "happy"
  | "listening"
  | "thinking"
  | "excited"
  | "love"
  | "laugh"
  | "curious"
  | "wink"
  | "shy"
  | "speaking"
  | "surprised"
  | "sleepy"
  | "error"
  | "proud"
  | "starry"
  | "pout"
  | "silly"
  | "music"
  | "offline"
  | "online";

export type EyeStyle =
  | "classic"
  | "dots"
  | "lines"
  | "robot"
  | "pixel"
  | "googly"
  | "cat"
  | "visor"
  | "clock"
  | "dual";

export const EYE_STYLE_LIST: { id: Exclude<EyeStyle, "dual">; label: string; desc: string }[] = [
  { id: "dots", label: "نقطه‌ای", desc: "چهره ماتریسی زنده با هماهنگی کامل با تم روشن و تیره" },
  { id: "pixel", label: "پیکسلی", desc: "چشم‌های مربعی و رترو با تمام ۲۱ حالت" },
  { id: "clock", label: "ساعت", desc: "نمایش تمیز و مینیمال ساعت دیجیتال" },
];

export type DotShape = "circle" | "squircle" | "diamond";

export type LedColorId = "ice" | "amber" | "emerald" | "nordic" | "rose" | "lavender" | "crimson" | "turquoise";

export type MatrixDensity = "classic" | "fine" | "bold";

export type IslandPosition = "top-center" | "top-right" | "top-left" | "bottom-center";

export type IslandScale = "compact" | "standard" | "large";

export type ThemeCategory = "minimal" | "animated" | "event" | "seasonal";

export type SeasonalThemeId =
  | "obsidian"
  | "graphite"
  | "paper"
  | "sand"
  | "slate"
  | "midnight"
  | "pureSilver"
  | "nebula"
  | "crystal"
  | "ember"
  | "reactor"
  | "venom"
  | "aurora"
  | "neon"
  | "snow"
  | "christmas"
  | "yalda"
  | "nowruz"
  | "springRain"
  | "chaharshanbe"
  | "autumn"
  | "summer"
  | "ramadan"
  | "ocean"
  | "sunset"
  | "retro";

export type SoundPackId = "cute-robot" | "soft-organic" | "crisp-digital" | "glass-minimal";

export type IslandTab =
  | "studio"
  | "tools"
  | "tts"
  | "engine"
  | "models"
  | "history"
  | "appearance"
  | "windows"
  | "account"
  | "pricing"
  | "admin"
  | "info";

export type EngineType =
  | "cloud-default"
  | "whisper-api"
  | "local-server"
  | "browser-live";

export type CustomApiFormat =
  | "multipart-audio"
  | "json-base64-chat"
  | "raw-binary"
  | "custom-json";

export type CustomApiPresetId =
  | "custom"
  | "groq"
  | "openrouter"
  | "avalai"
  | "gapgpt"
  | "deepgram"
  | "huggingface";

export type TtsEngineType =
  | "cloud-default"
  | "browser-speech"
  | "openai-tts"
  | "custom-tts";

export type OutputFormat = "plain" | "timestamps" | "srt" | "vtt";

export type LanguageCode = "auto" | "fa-IR" | "en-US";

export type TransformTask =
  | "cleanup"
  | "punctuation"
  | "formal"
  | "bullets"
  | "summarize"
  | "translate";

export interface TokenUsageRecord {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimated: boolean;
}

export interface TokenUsageEvent {
  id: string;
  at: string;
  kind: "stt" | "transform" | "tts";
  engine: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  audioSec: number;
  estimated: boolean;
}

export interface TokenUsageStats {
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalAudioSec: number;
  totalRequests: number;
  byKind: Record<"stt" | "transform" | "tts", number>;
  recent: TokenUsageEvent[];
}

export interface EngineConfig {
  activeEngine: EngineType;
  language: LanguageCode;
  outputFormat: OutputFormat;
  autoPunctuate: boolean;
  stripFillers: boolean;
  diarize: boolean;
  glossary: string;

  // Universal Custom / External STT API
  customPreset: CustomApiPresetId;
  customFormat: CustomApiFormat;
  customEndpoint: string;
  customModel: string;
  customAuthHeader: string;
  customAuthPrefix: string;
  customBearerToken: string;
  customAudioField: string;
  customExtraHeaders: string;
  customBodyTemplate: string;
  customResponsePath: string;
  useCorsProxy: boolean;

  // Local Whisper Server
  localServerUrl: string;
  localModelId: string;

  // General behaviors
  autoCopyToClipboard: boolean;
  autoReadAloud: boolean;

  // Dedicated TTS API settings
  ttsEngine: TtsEngineType;
  ttsEndpoint: string;
  ttsModel: string;
  ttsVoice: string;
  ttsAuthHeader: string;
  ttsAuthPrefix: string;
  ttsToken: string;
  ttsExtraHeaders: string;
  ttsResponseMode: "binary" | "json-base64";
  ttsResponsePath: string;
  ttsUseCorsProxy: boolean;
}

export type CapsuleMaterial = "glass" | "matte" | "metallic" | "aurora-rim";

export interface AppearanceConfig {
  themeId: SeasonalThemeId;
  eyeStyle: EyeStyle;
  dotShape: DotShape;
  ledColor: LedColorId;
  density: MatrixDensity;
  scale: IslandScale;
  position: IslandPosition;
  topXPercent: number; // 0..100 draggable horizontal position along top bar
  blushEnabled: boolean;
  glowIntensity: number; // 0..100
  particleIntensity: number; // 0..100
  islandEffects: boolean; // seasonal snow/petals/sparkles right around capsule
  idlePeekEnabled: boolean; // autonomous cute peek-down when tucked & idle
  hoverToExpand: boolean;
  autoHideTop: boolean;
  hoverOpenDelayMs: number; // 0..1200
  hoverCloseDelayMs: number; // 150..1400
  soundEffects: boolean;
  emotionSounds: boolean;
  soundPack: SoundPackId;
  soundVolume: number; // 0..100
  followCursor: boolean;
  idleSleepSeconds: number;
  hotkeyLabel: string;
  desktopTheme: "dark" | "light";
  islandOpacity: number; // 75..100
  ecoMode: boolean; // ultra-low CPU/GPU battery-saver rendering
  capsuleMaterial?: CapsuleMaterial;
  ambientRimGlow?: boolean;
  // Direct dictation / auto-type into Word or any active Windows app
  autoTypeEnabled?: boolean;
  liveStreamInjectEnabled?: boolean;
  autoTypeRestoreClipboard?: boolean;
  autoTypeTrailingSpace?: boolean;
  // Spoken punctuation conversion (e.g. «نقطه» -> «.»)
  voicePunctuationEnabled?: boolean;
  // Game Mode / App exclusion auto-hide rules
  excludedApps?: string[];
  autoHideFullscreen?: boolean;
  islandPaused?: boolean;
  // Jalali calendar automatic seasonal/event theme sync
  autoCalendarTheme?: boolean;
  // Customizable global hotkey accelerator (Electron)
  hotkeyAccelerator?: string;
  // Multi-monitor target ("primary" | "cursor" | displayId string)
  targetDisplayId?: string;
  // Auto-updater & download bandwidth limit
  autoUpdateEnabled?: boolean;
  maxBandwidthKBps?: number; // 0 = unlimited
  // First-run onboarding completion flag
  onboardingDone?: boolean;
  // Live ambient system states (music playback, internet drop/restore)
  detectMusic?: boolean;
  detectNetworkVpn?: boolean;
}

export interface TranscriptEntry {
  id: string;
  text: string;
  createdAt: string;
  durationSec: number;
  latencyMs: number;
  engine: EngineType;
  model: string;
  language: LanguageCode;
  format: OutputFormat;
  source: "mic" | "file" | "live";
  fileName?: string;
  pinned?: boolean;
  totalTokens?: number;
  estimatedTokens?: boolean;
}

export interface LocalModelSpec {
  id: string;
  name: string;
  family: "whisper.cpp" | "faster-whisper" | "persian-tuned";
  sizeLabel: string;
  sizeBytesMB: number;
  totalPackMB: number;
  minRamGB: number;
  recommendedVramGB: number;
  speedLabel: string;
  accuracyLabel: string;
  persianQuality: "متوسط" | "خوب" | "عالی" | "فوق‌العاده";
  description: string;
  hfRepo: string;
  downloadUrl: string;
  mirrorUrl: string;
  cliCommand: string;
  tier: "light" | "balanced" | "pro" | "ultra";
}

export interface LocalTtsModelSpec {
  id: string;
  name: string;
  engine: "piper" | "mms-tts" | "kokoro" | "xtts";
  languageLabel: string;
  voiceLabel: string;
  sizeLabel: string;
  sizeBytesMB: number;
  totalPackMB: number;
  minRamGB: number;
  recommendedVramGB: number;
  speedLabel: string;
  qualityLabel: "خوب" | "عالی" | "استودیویی";
  persianSupport: boolean;
  description: string;
  hfRepo: string;
  fileName: string;
  downloadUrl: string;
  mirrorUrl: string;
  configFileName?: string;
  configUrl?: string;
  configMirrorUrl?: string;
  cliCommand: string;
  tier: "light" | "balanced" | "pro" | "ultra";
}

export interface RegisteredLocalModel {
  id: string;
  name: string;
  pathOrFile: string;
  sizeBytes: number;
  addedAt: string;
  source: "manual-file" | "downloaded" | "detected-server";
}

export interface HardwareProfile {
  cpuCores: number;
  ramGB: number | null;
  ramFreeGB?: number | null;
  vramMB?: number | null;
  diskFreeGB?: number | null;
  gpuRenderer: string;
  isIntegratedGpu?: boolean;
  hasWebGPU: boolean;
  platform: string;
  hardwareScore: number;
  scoreBreakdown: string[];
  estimatedTier: "light" | "balanced" | "pro" | "ultra";
  tierReason: string;
  recommendedModelId: string;
  scannedAt: string;
}

export interface LocalServerProbe {
  url: string;
  label: string;
  reachable: boolean;
  latencyMs?: number;
  detail?: string;
}

export interface FreeEndpointCheck {
  id: string;
  label: string;
  endpoint: string;
  model: string;
  preset: CustomApiPresetId | "cloud-default" | "local-server" | "browser-live";
  needsKey: boolean;
  reachable: boolean;
  latencyMs?: number;
  note: string;
  freeModelsCount?: number;
}

export interface LedPalette {
  id: LedColorId;
  label: string;
  primary: string;
  secondary: string;
  glow: string;
  dim: string;
}

export const LED_PALETTES: Record<LedColorId, LedPalette> = {
  ice: {
    id: "ice",
    label: "سفید یخی",
    primary: "#F4F7FB",
    secondary: "#BAE6FD",
    glow: "rgba(226, 232, 240, 0.55)",
    dim: "rgba(255, 255, 255, 0.055)",
  },
  amber: {
    id: "amber",
    label: "کهربایی",
    primary: "#FBBF24",
    secondary: "#FDE68A",
    glow: "rgba(251, 191, 36, 0.55)",
    dim: "rgba(251, 191, 36, 0.06)",
  },
  emerald: {
    id: "emerald",
    label: "زمردی",
    primary: "#34D399",
    secondary: "#A7F3D0",
    glow: "rgba(52, 211, 153, 0.52)",
    dim: "rgba(52, 211, 153, 0.055)",
  },
  nordic: {
    id: "nordic",
    label: "آبی یخی",
    primary: "#7DD3FC",
    secondary: "#E0F2FE",
    glow: "rgba(125, 211, 252, 0.55)",
    dim: "rgba(125, 211, 252, 0.06)",
  },
  rose: {
    id: "rose",
    label: "رز گلد",
    primary: "#FB7185",
    secondary: "#FECDD3",
    glow: "rgba(251, 113, 133, 0.52)",
    dim: "rgba(251, 113, 133, 0.055)",
  },
  lavender: {
    id: "lavender",
    label: "یاسی ملایم",
    primary: "#C4B5FD",
    secondary: "#EDE9FE",
    glow: "rgba(196, 181, 253, 0.52)",
    dim: "rgba(196, 181, 253, 0.06)",
  },
  crimson: {
    id: "crimson",
    label: "یاقوت یلدا",
    primary: "#F43F5E",
    secondary: "#34D399",
    glow: "rgba(244, 63, 94, 0.58)",
    dim: "rgba(244, 63, 94, 0.065)",
  },
  turquoise: {
    id: "turquoise",
    label: "فیروزه نوروز",
    primary: "#2DD4BF",
    secondary: "#FDA4AF",
    glow: "rgba(45, 212, 191, 0.55)",
    dim: "rgba(45, 212, 191, 0.06)",
  },
};

export const EMOTION_LABELS: { id: FaceEmotion; label: string }[] = [
  { id: "idle", label: "آرام" },
  { id: "happy", label: "خوشحال" },
  { id: "love", label: "عاشقانه" },
  { id: "laugh", label: "خنده‌رو" },
  { id: "listening", label: "گوش دادن" },
  { id: "thinking", label: "پردازش" },
  { id: "excited", label: "هیجان‌زده" },
  { id: "curious", label: "کنجکاو" },
  { id: "wink", label: "چشمک" },
  { id: "shy", label: "خجالتی" },
  { id: "speaking", label: "صحبت" },
  { id: "surprised", label: "متعجب" },
  { id: "sleepy", label: "خواب‌آلود" },
  { id: "proud", label: "مغرور بامزه" },
  { id: "starry", label: "ستاره‌ای" },
  { id: "pout", label: "قهر بامزه" },
  { id: "silly", label: "شیطون" },
  { id: "error", label: "نگران" },
  { id: "music", label: "موسیقی" },
  { id: "offline", label: "قطع اینترنت" },
  { id: "online", label: "وصل اینترنت" },
];

export const SOUND_PACK_LABELS: { id: SoundPackId; label: string; desc: string }[] = [
  { id: "cute-robot", label: "رباتی بامزه", desc: "جیرجیر و بوق‌های زنده و گوگولی" },
  { id: "soft-organic", label: "نرم و گرم", desc: "نت‌های چوبی و آرام کالیمبا" },
  { id: "crisp-digital", label: "دیجیتال مدرن", desc: "صدای دقیق، سریع و شیک" },
  { id: "glass-minimal", label: "شیشه‌ای مینیمال", desc: "زنگ‌های بسیار لطیف و کم‌صدا" },
];

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: "auto", label: "هوشمند (فارسی + English + اعداد)" },
  { code: "fa-IR", label: "فارسی" },
  { code: "en-US", label: "English" },
];
