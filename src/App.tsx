import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { DynamicIsland } from "./components/DynamicIsland";
import { SeasonalCanvas } from "./components/SeasonalCanvas";
import { useAuth } from "./contexts/AuthContext";

const LandingSection = lazy(() =>
  import("./components/LandingSection").then((m) => ({ default: m.LandingSection })),
);
const OnboardingModal = lazy(() =>
  import("./components/OnboardingModal").then((m) => ({ default: m.OnboardingModal })),
);
import { SEASONAL_THEMES } from "./data/themes";
import {
  type AppearanceConfig,
  type EngineConfig,
  type FaceEmotion,
  type FreeEndpointCheck,
  type HardwareProfile,
  type IslandTab,
  type LocalServerProbe,
  type RegisteredLocalModel,
  type SeasonalThemeId,
  type SoundPackId,
  type TokenUsageRecord,
  type TokenUsageStats,
  type TranscriptEntry,
  type TransformTask,
} from "./types/app";
import {
  estimateTokensFromText,
  getActiveEngineBadge,
  synthesizeSpeechWithConfig,
  transcribeWithCloudDefault,
  transcribeWithLocalDesktop,
  transcribeWithUniversalEndpoint,
} from "./utils/customProvider";
import {
  probeFreeOnlineEndpoints,
  probeLocalServers,
  scanBrowserHardware,
} from "./utils/hardware";
import {
  computeNonDuplicateDelta,
  computeRms,
  encodeFloat32ToWav16k,
} from "./utils/liveWav";
import {
  AUDIO_FILE_ACCEPT,
  MAX_AUDIO_DURATION_LABEL,
  MAX_AUDIO_DURATION_SEC,
  MAX_AUDIO_FILE_SIZE_MB,
  validateAudioFile,
} from "./utils/audioValidation";
import { copyToClipboard } from "./utils/clipboard";
import { getJalaliCalendarState } from "./utils/jalaliCalendar";
import { applyVoicePunctuation, cleanTranscriptText } from "./utils/persianText";
import { playEmotionSound, playSound, type SoundSettings } from "./utils/sounds";

const STORAGE_KEYS = {
  appearance: "ava_island_appearance_v3",
  engine: "ava_island_engine_v2",
  history: "ava_island_history_v1",
  models: "ava_island_registered_models_v1",
  usage: "ava_island_usage_v1",
  pinned: "ava_island_pinned_v1",
};

const EMPTY_USAGE: TokenUsageStats = {
  totalPromptTokens: 0,
  totalCompletionTokens: 0,
  totalTokens: 0,
  totalAudioSec: 0,
  totalRequests: 0,
  byKind: { stt: 0, transform: 0, tts: 0 },
  recent: [],
};

const DEFAULT_APPEARANCE: AppearanceConfig = {
  themeId: "obsidian",
  eyeStyle: "dots",
  dotShape: "circle",
  ledColor: "ice",
  density: "classic",
  scale: "standard",
  position: "top-center",
  topXPercent: 50,
  blushEnabled: true,
  glowIntensity: 78,
  particleIntensity: 55,
  hoverToExpand: true,
  autoHideTop: false,
  hoverOpenDelayMs: 350,
  hoverCloseDelayMs: 2600,
  soundEffects: true,
  emotionSounds: true,
  soundPack: "cute-robot",
  soundVolume: 72,
  followCursor: true,
  idleSleepSeconds: 50,
  hotkeyLabel: "Ctrl + Space",
  desktopTheme: "dark",
  islandOpacity: 96,
  islandEffects: true,
  idlePeekEnabled: true,
  ecoMode: false,
  capsuleMaterial: "glass",
  ambientRimGlow: true,
  autoTypeEnabled: true,
  liveStreamInjectEnabled: true,
  autoTypeRestoreClipboard: true,
  autoTypeTrailingSpace: true,
  voicePunctuationEnabled: true,
  excludedApps: [],
  autoHideFullscreen: false,
  islandPaused: false,
  autoCalendarTheme: false,
  hotkeyAccelerator: "CommandOrControl+Space",
  targetDisplayId: "primary",
  autoUpdateEnabled: true,
  maxBandwidthKBps: 0,
  onboardingDone: false,
  detectMusic: true,
  detectNetworkVpn: true,
};

const DEFAULT_ENGINE: EngineConfig = {
  activeEngine: "cloud-default",
  language: "auto",
  outputFormat: "plain",
  autoPunctuate: true,
  stripFillers: false,
  diarize: false,
  glossary: "",
  customPreset: "custom",
  customFormat: "multipart-audio",
  customEndpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
  customModel: "whisper-large-v3-turbo",
  customAuthHeader: "Authorization",
  customAuthPrefix: "Bearer",
  customBearerToken: "",
  customAudioField: "file",
  customExtraHeaders: "",
  customBodyTemplate: "",
  customResponsePath: "text",
  useCorsProxy: true,
  localServerUrl: "http://127.0.0.1:8080/inference",
  localModelId: "whisper-large-v3-turbo",
  autoCopyToClipboard: true,
  autoReadAloud: false,
  ttsEngine: "browser-speech",
  ttsEndpoint: "https://api.openai.com/v1/audio/speech",
  ttsModel: "tts-1",
  ttsVoice: "alloy",
  ttsAuthHeader: "Authorization",
  ttsAuthPrefix: "Bearer",
  ttsToken: "",
  ttsExtraHeaders: "",
  ttsResponseMode: "binary",
  ttsResponsePath: "audio",
  ttsUseCorsProxy: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function readStorageArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [appearance, setAppearance] = useState<AppearanceConfig>(() => {
    const raw = readStorage(STORAGE_KEYS.appearance, DEFAULT_APPEARANCE);
    const normalizedEye =
      raw.eyeStyle === "pixel" ? "pixel" : raw.eyeStyle === "clock" ? "clock" : "dots";
    return {
      ...raw,
      eyeStyle: normalizedEye,
      hoverCloseDelayMs: Math.max(300, Math.min(10000, raw.hoverCloseDelayMs ?? 2600)),
      excludedApps: Array.isArray(raw.excludedApps) ? raw.excludedApps : [],
    };
  });
  const [engineConfig, setEngineConfig] = useState<EngineConfig>(() => {
    const raw = readStorage(STORAGE_KEYS.engine, DEFAULT_ENGINE);
    const lang =
      raw.language === "en-US" ? "en-US" : raw.language === "fa-IR" ? "fa-IR" : "auto";
    return {
      ...raw,
      language: lang,
    };
  });
  const [history, setHistory] = useState<TranscriptEntry[]>(() =>
    readStorageArray<TranscriptEntry>(STORAGE_KEYS.history),
  );
  const [registeredModels, setRegisteredModels] = useState<RegisteredLocalModel[]>(() =>
    readStorageArray<RegisteredLocalModel>(STORAGE_KEYS.models),
  );

  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.pinned);
      if (saved === "true") return true;
      if (saved === "false") return false;
      // Default pinned (always visible at top bar) on Windows desktop so it never disappears!
      return Boolean(window.avaflowDesktop?.isDesktop);
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<IslandTab>("studio");
  const {
    user: authUser,
    profile: authProfile,
    refreshQuota,
    pullAppearanceFromCloud,
    syncAppearanceToCloud,
    recordCloudUsage,
    getIdToken,
  } = useAuth();
  const pulledAppearanceUidRef = useRef<string | null>(null);
  const [isHoveringIsland, setIsHoveringIsland] = useState(false);

  const [overrideEmotion, setOverrideEmotion] = useState<FaceEmotion | null>(null);
  const [transientEmotion, setTransientEmotion] = useState<FaceEmotion | null>(null);
  const [ambientMood, setAmbientMood] = useState<FaceEmotion | null>(null);
  const [isSleepy, setIsSleepy] = useState(false);
  const isSleepyRef = useRef(false);
  const lastSleepResetRef = useRef(0);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const lastMusicPlayingRef = useRef(false);
  const lastAmbientIdxRef = useRef(-1);
  const overrideClearTimerRef = useRef<number | null>(null);

  const [currentText, setCurrentText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState("در حال تبدیل صوت به متن...");
  const [isTransforming, setIsTransforming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [lastDurationSec, setLastDurationSec] = useState(0);
  const [lastLatencyMs, setLastLatencyMs] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showQuickResult, setShowQuickResult] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState<boolean | null>(null);

  const [hardware, setHardware] = useState<HardwareProfile>(() => scanBrowserHardware());
  const [probes, setProbes] = useState<LocalServerProbe[]>([]);
  const [isProbing, setIsProbing] = useState(false);
  const [freeChecks, setFreeChecks] = useState<FreeEndpointCheck[]>([]);
  const [isCheckingFree, setIsCheckingFree] = useState(false);
  const [usageStats, setUsageStats] = useState<TokenUsageStats>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.usage);
      if (!raw) return EMPTY_USAGE;
      return { ...EMPTY_USAGE, ...JSON.parse(raw) };
    } catch {
      return EMPTY_USAGE;
    }
  });

  const [audioLevel, setAudioLevel] = useState(0);
  const [frequencyBins, setFrequencyBins] = useState<number[]>([]);

  // Undo / Redo text stack (capped to 30 snapshots for minimal RAM usage)
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // In-island transient toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Command palette (Ctrl+K) & First-run Onboarding wizard
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const secretsLoadedRef = useRef(false);

  // Ambient Focus / Pomodoro timer
  const [focusTotalSec, setFocusTotalSec] = useState(0);
  const [focusRemainingSec, setFocusRemainingSec] = useState(0);
  const [focusRunning, setFocusRunning] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const transientTimerRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const dropFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAudioElRef = useRef<HTMLAudioElement | null>(null);

  // Real-time live streaming dictation & instant injection refs
  const liveSessionIdRef = useRef(0);
  const liveInjectedTextRef = useRef("");
  const liveChunkQueueRef = useRef<Promise<void>>(Promise.resolve());
  const liveChunkCountRef = useRef(0);
  const liveTotalLatencyRef = useRef(0);
  const liveUsageRef = useRef<TokenUsageRecord>({
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    estimated: true,
  });
  const liveScriptNodeRef = useRef<ScriptProcessorNode | null>(null);
  const liveSilentGainRef = useRef<GainNode | null>(null);
  const livePcmChunksRef = useRef<Float32Array[]>([]);
  const livePreRollRef = useRef<Float32Array[]>([]);
  const liveSpeechActiveRef = useRef(false);
  const liveSpeechStartedAtRef = useRef(0);
  const liveLastVoiceAtRef = useRef(0);
  const liveChunkFatalRef = useRef<string | null>(null);
  const liveInterimTextRef = useRef("");
  const liveModelNameRef = useRef("");

  const soundSettings: SoundSettings = useMemo(
    () => ({
      enabled: appearance.soundEffects,
      emotionSounds: appearance.emotionSounds,
      pack: appearance.soundPack,
      volume: appearance.soundVolume,
    }),
    [appearance.soundEffects, appearance.emotionSounds, appearance.soundPack, appearance.soundVolume],
  );

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const setTextWithHistory = useCallback(
    (next: string) => {
      setCurrentText((prev) => {
        if (prev === next) return prev;
        setUndoStack((s) => [...s.slice(-29), prev]);
        setRedoStack([]);
        return next;
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setCurrentText((curr) => {
        setRedoStack((r) => [...r.slice(-29), curr]);
        return last;
      });
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setCurrentText((curr) => {
        setUndoStack((u) => [...u.slice(-29), curr]);
        return last;
      });
      return prev.slice(0, -1);
    });
  }, []);

  const isDesktopOverlay =
    typeof window !== "undefined" &&
    (Boolean(window.avaflowDesktop?.isDesktop) ||
      new URLSearchParams(window.location.search).get("desktop") === "1");

  useEffect(() => {
    const root = document.documentElement;
    if (appearance.desktopTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    if (isDesktopOverlay) {
      root.classList.add("desktop-overlay");
    } else {
      root.classList.remove("desktop-overlay");
    }
  }, [appearance.desktopTheme, isDesktopOverlay]);

  // First-run onboarding prompt (gentle, once)
  useEffect(() => {
    if (!readStorage(STORAGE_KEYS.appearance, DEFAULT_APPEARANCE).onboardingDone) {
      setOnboardingOpen(true);
    }
  }, []);

  // Load OS-encrypted API keys from Electron safeStorage (Windows DPAPI)
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.loadSecrets) {
      secretsLoadedRef.current = true;
      return;
    }
    bridge
      .loadSecrets()
      .then((secrets) => {
        if (!secrets) return;
        setEngineConfig((prev) => ({
          ...prev,
          customBearerToken: secrets.customBearerToken || prev.customBearerToken,
          ttsToken: secrets.ttsToken || prev.ttsToken,
        }));
      })
      .catch(() => {})
      .finally(() => {
        secretsLoadedRef.current = true;
      });
  }, []);

  // Sync Jalali (Persian) calendar seasons & events when auto-calendar mode is enabled
  useEffect(() => {
    if (!appearance.autoCalendarTheme) return;
    const applyCalendarTheme = () => {
      const cal = getJalaliCalendarState();
      const targetTheme = SEASONAL_THEMES[cal.recommendedThemeId];
      if (!targetTheme) return;
      setAppearance((prev) => {
        if (prev.themeId === targetTheme.id) return prev;
        return {
          ...prev,
          themeId: targetTheme.id,
          ledColor: targetTheme.defaultLed,
          dotShape: targetTheme.defaultDotShape,
          particleIntensity:
            targetTheme.particleKind === "none" ? 0 : Math.max(prev.particleIntensity, 55),
        };
      });
    };
    applyCalendarTheme();
    const id = window.setInterval(applyCalendarTheme, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [appearance.autoCalendarTheme]);

  // Debounced localStorage writes (scrubbing API keys in Electron so DPAPI safeStorage owns them)
  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.appearance, JSON.stringify(appearance));
    }, 380);
    return () => window.clearTimeout(id);
  }, [appearance]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const bridge = window.avaflowDesktop;
      if (bridge?.saveSecrets && secretsLoadedRef.current) {
        bridge
          .saveSecrets({
            customBearerToken: engineConfig.customBearerToken,
            ttsToken: engineConfig.ttsToken,
          })
          .catch(() => {});
        const scrubbed: EngineConfig = {
          ...engineConfig,
          customBearerToken: "",
          ttsToken: "",
        };
        window.localStorage.setItem(STORAGE_KEYS.engine, JSON.stringify(scrubbed));
      } else {
        window.localStorage.setItem(STORAGE_KEYS.engine, JSON.stringify(engineConfig));
      }
    }, 380);
    return () => window.clearTimeout(id);
  }, [engineConfig]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 120)));
    }, 380);
    return () => window.clearTimeout(id);
  }, [history]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.models, JSON.stringify(registeredModels));
    }, 380);
    return () => window.clearTimeout(id);
  }, [registeredModels]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.usage, JSON.stringify(usageStats));
    }, 450);
    return () => window.clearTimeout(id);
  }, [usageStats]);

  const recordUsage = useCallback(
    (
      kind: "stt" | "transform" | "tts",
      engine: string,
      model: string,
      usage: TokenUsageRecord,
      audioSec = 0,
    ) => {
      setUsageStats((prev) => ({
        totalPromptTokens: prev.totalPromptTokens + usage.promptTokens,
        totalCompletionTokens: prev.totalCompletionTokens + usage.completionTokens,
        totalTokens: prev.totalTokens + usage.totalTokens,
        totalAudioSec: prev.totalAudioSec + Math.max(0, audioSec),
        totalRequests: prev.totalRequests + 1,
        byKind: {
          ...prev.byKind,
          [kind]: (prev.byKind[kind] || 0) + usage.totalTokens,
        },
        recent: [
          {
            id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            at: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
            kind,
            engine,
            model,
            promptTokens: usage.promptTokens,
            completionTokens: usage.completionTokens,
            totalTokens: usage.totalTokens,
            audioSec,
            estimated: usage.estimated,
          },
          ...prev.recent,
        ].slice(0, 30),
      }));
      if (authUser && engine === "cloud-default") {
        void recordCloudUsage({
          kind,
          model,
          durationSec: audioSec,
          totalTokens: usage.totalTokens,
        });
      }
    },
    [authUser, recordCloudUsage],
  );

  // Pull cloud appearance once per sign-in session (only after parent profile doc exists)
  useEffect(() => {
    if (!authUser || !authProfile) {
      pulledAppearanceUidRef.current = null;
      return;
    }
    if (pulledAppearanceUidRef.current === authUser.uid) return;
    let cancelled = false;
    void pullAppearanceFromCloud()
      .then((remote) => {
        if (cancelled) return;
        if (remote) {
          setAppearance((prev) => ({
            ...prev,
            ...(remote.themeId ? { themeId: remote.themeId as SeasonalThemeId } : {}),
            ...(remote.eyeStyle ? { eyeStyle: remote.eyeStyle } : {}),
            ...(remote.ledColor ? { ledColor: remote.ledColor } : {}),
            ...(remote.capsuleMaterial ? { capsuleMaterial: remote.capsuleMaterial } : {}),
            ...(remote.desktopTheme ? { desktopTheme: remote.desktopTheme } : {}),
            ...(remote.scale ? { scale: remote.scale } : {}),
            ...(remote.position ? { position: remote.position } : {}),
          }));
        }
        pulledAppearanceUidRef.current = authUser.uid;
      })
      .catch(() => {
        if (!cancelled) pulledAppearanceUidRef.current = authUser.uid;
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, authProfile, pullAppearanceFromCloud]);

  // Debounced push of appearance preferences only after profile exists and initial pull finished
  useEffect(() => {
    if (!authUser || !authProfile) return;
    if (pulledAppearanceUidRef.current !== authUser.uid) return;
    syncAppearanceToCloud(appearance);
  }, [authUser, authProfile, appearance, syncAppearanceToCloud]);

  // Handle Zarinpal redirect callback status (?payment=success|failed|canceled)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get("payment");
    if (!paymentStatus) return;
    const ref = params.get("ref") || "";
    if (paymentStatus === "success") {
      notify(ref ? `پرداخت با موفقیت تأیید شد (کد رهگیری: ${ref})` : "پرداخت با موفقیت تأیید و طرح فعال شد");
      setActiveTab("account");
      setExpanded(true);
      void refreshQuota();
    } else if (paymentStatus === "canceled") {
      notify("پرداخت توسط شما لغو شد.");
      setActiveTab("pricing");
      setExpanded(true);
    } else {
      notify("تأیید پرداخت انجام نشد. در صورت کسر وجه، مبلغ توسط بانک بازگردانده می‌شود.");
      setActiveTab("pricing");
      setExpanded(true);
    }
    params.delete("payment");
    params.delete("ref");
    params.delete("reason");
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
  }, [notify, refreshQuota]);

  const runCheckFreeEndpoints = useCallback(async () => {
    setIsCheckingFree(true);
    try {
      const checks = await probeFreeOnlineEndpoints(cloudAvailable);
      setFreeChecks(checks);
    } finally {
      setIsCheckingFree(false);
    }
  }, [cloudAvailable]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setCloudAvailable(Boolean(d.cloudAvailable)))
      .catch(() => setCloudAvailable(false));
  }, []);

  const flashEmotion = useCallback((emo: FaceEmotion, ms = 2200) => {
    if (transientTimerRef.current) window.clearTimeout(transientTimerRef.current);
    setTransientEmotion(emo);
    transientTimerRef.current = window.setTimeout(() => {
      setTransientEmotion(null);
    }, ms);
  }, []);

  // Ambient Focus / Pomodoro countdown (0 CPU when not running; single interval per session)
  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusRemainingSec((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          setFocusTotalSec(0);
          playEmotionSound("starry", soundSettings, true);
          flashEmotion("starry", 3600);
          notify("زمان تمرکز به پایان رسید! آفرین");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, soundSettings, flashEmotion, notify]);

  const handleStartFocus = useCallback((minutes: number) => {
    const secs = Math.max(60, Math.round(minutes * 60));
    setFocusTotalSec(secs);
    setFocusRemainingSec(secs);
    setFocusRunning(true);
  }, []);

  const handleToggleFocusPause = useCallback(() => {
    setFocusRunning((r) => !r);
  }, []);

  const handleResetFocus = useCallback(() => {
    setFocusRunning(false);
    setFocusRemainingSec(0);
    setFocusTotalSec(0);
  }, []);

  useEffect(() => {
    const sleepMs = appearance.idleSleepSeconds * 1000;
    const scheduleSleep = (force: boolean) => {
      const now = Date.now();
      if (!force && !isSleepyRef.current && now - lastSleepResetRef.current < 1000) {
        return;
      }
      lastSleepResetRef.current = now;
      if (isSleepyRef.current) {
        isSleepyRef.current = false;
        setIsSleepy(false);
      }
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = window.setTimeout(() => {
        isSleepyRef.current = true;
        setIsSleepy(true);
      }, sleepMs);
    };
    const onMouseMove = () => scheduleSleep(false);
    const onKeyDown = () => scheduleSleep(false);
    scheduleSleep(true);
    let lastGazeReset = 0;
    const offGaze = window.avaflowDesktop?.onCursorGaze?.(() => {
      const now = Date.now();
      if (now - lastGazeReset < 2500) return;
      lastGazeReset = now;
      scheduleSleep(false);
    });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    return () => {
      offGaze?.();
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    };
  }, [appearance.idleSleepSeconds]);

  // Tell Electron desktop when to pause/enable native cursor gaze tracking & live system watchers
  useEffect(() => {
    window.avaflowDesktop?.setGazeEnabled?.(
      Boolean(appearance.followCursor && !appearance.ecoMode && !onboardingOpen),
    );
  }, [appearance.followCursor, appearance.ecoMode, onboardingOpen]);

  useEffect(() => {
    window.avaflowDesktop?.setLiveWatchConfig?.({
      detectMusic: appearance.detectMusic !== false,
      detectNetworkVpn: appearance.detectNetworkVpn !== false,
    });
  }, [appearance.detectMusic, appearance.detectNetworkVpn]);

  // Live browser online / offline watcher
  useEffect(() => {
    const onOffline = () => {
      if (appearance.detectNetworkVpn === false) return;
      playEmotionSound("offline", soundSettings, true);
      flashEmotion("offline", 4400);
      notify("اتصال اینترنت قطع شد");
    };
    const onOnline = () => {
      if (appearance.detectNetworkVpn === false) return;
      playEmotionSound("online", soundSettings, true);
      flashEmotion("online", 3000);
      notify("اتصال اینترنت برقرار شد");
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [appearance.detectNetworkVpn, soundSettings, flashEmotion, notify]);

  // Live Electron Windows media (music) watcher
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.isDesktop) return;
    let cancelled = false;

    const handleMedia = (status: { playing: boolean; title?: string; artist?: string }) => {
      if (cancelled) return;
      const next = Boolean(status?.playing);
      setIsMusicPlaying(next);
      if (next && !lastMusicPlayingRef.current && appearance.detectMusic !== false) {
        playEmotionSound("music", soundSettings, true);
        const label = status.title ? `در حال پخش: ${status.title}` : "پخش موسیقی شناسایی شد";
        notify(label);
      }
      lastMusicPlayingRef.current = next;
    };

    bridge.getMediaStatus?.().then((s) => {
      if (s) {
        lastMusicPlayingRef.current = Boolean(s.playing);
        if (!cancelled) setIsMusicPlaying(Boolean(s.playing));
      }
    }).catch(() => {});

    const unsubMedia = bridge.onMediaStatus?.(handleMedia);
    return () => {
      cancelled = true;
      unsubMedia?.();
    };
  }, [appearance.detectMusic, soundSettings, notify]);

  // Autonomous lively idle mood cycle so the face keeps expressing naturally instead of freezing on one face
  useEffect(() => {
    if (
      appearance.ecoMode ||
      expanded ||
      isRecording ||
      isProcessing ||
      isTransforming ||
      isSpeaking ||
      isMusicPlaying ||
      overrideEmotion ||
      transientEmotion ||
      isHoveringIsland ||
      isSleepy
    ) {
      setAmbientMood(null);
      return;
    }

    const cycleMoods: FaceEmotion[] = [
      "happy",
      "curious",
      "wink",
      "shy",
      "proud",
      "starry",
      "silly",
      "laugh",
      "love",
      "pout",
      "surprised",
    ];
    let holdTimer: number | null = null;
    let nextTimer: number | null = null;

    const scheduleNext = (delayMs: number) => {
      nextTimer = window.setTimeout(() => {
        if (document.hidden) {
          scheduleNext(8000);
          return;
        }
        let idx = Math.floor(Math.random() * cycleMoods.length);
        if (idx === lastAmbientIdxRef.current) {
          idx = (idx + 1) % cycleMoods.length;
        }
        lastAmbientIdxRef.current = idx;
        setAmbientMood(cycleMoods[idx]);
        holdTimer = window.setTimeout(() => {
          setAmbientMood(null);
          scheduleNext(6500 + Math.random() * 5500);
        }, 3200 + Math.random() * 1400);
      }, delayMs);
    };

    scheduleNext(3600 + Math.random() * 1800);

    return () => {
      if (nextTimer) window.clearTimeout(nextTimer);
      if (holdTimer) window.clearTimeout(holdTimer);
    };
  }, [
    appearance.ecoMode,
    expanded,
    isRecording,
    isProcessing,
    isTransforming,
    isSpeaking,
    isMusicPlaying,
    overrideEmotion,
    transientEmotion,
    isHoveringIsland,
    isSleepy,
  ]);

  const handleTestLiveState = useCallback(
    (emo: FaceEmotion, label: string) => {
      if (emo === "idle") {
        setOverrideEmotion(null);
        setTransientEmotion(null);
        playEmotionSound("idle", soundSettings, true);
        notify(label);
        return;
      }
      setOverrideEmotion(null);
      playEmotionSound(emo, soundSettings, true);
      flashEmotion(emo, emo === "music" ? 4600 : 3200);
      notify(label);
    },
    [soundSettings, flashEmotion, notify],
  );

  const effectiveEmotion: FaceEmotion = isRecording
    ? "listening"
    : isProcessing || isTransforming
      ? "thinking"
      : isSpeaking
        ? "speaking"
        : transientEmotion
          ? transientEmotion
          : overrideEmotion
            ? overrideEmotion
            : isMusicPlaying && appearance.detectMusic !== false && !expanded
              ? "music"
              : isHoveringIsland && !expanded
                ? "curious"
                : isSleepy && !expanded
                  ? "sleepy"
                  : ambientMood && !expanded
                    ? ambientMood
                    : "idle";

  const handleAppearanceChange = useCallback((patch: Partial<AppearanceConfig>) => {
    setAppearance((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleEngineConfigChange = useCallback((patch: Partial<EngineConfig>) => {
    setEngineConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const runProbeServers = useCallback(async () => {
    setIsProbing(true);
    try {
      const results = await probeLocalServers(engineConfig.localServerUrl);
      setProbes(results);
    } finally {
      setIsProbing(false);
    }
  }, [engineConfig.localServerUrl]);

  useEffect(() => {
    if (expanded && activeTab === "models" && probes.length === 0) {
      runProbeServers();
    }
  }, [expanded, activeTab, probes.length, runProbeServers]);

  const disconnectLivePcmTap = useCallback(() => {
    if (liveScriptNodeRef.current) {
      try {
        liveScriptNodeRef.current.onaudioprocess = null;
        liveScriptNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      liveScriptNodeRef.current = null;
    }
    if (liveSilentGainRef.current) {
      try {
        liveSilentGainRef.current.disconnect();
      } catch {
        // ignore
      }
      liveSilentGainRef.current = null;
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    disconnectLivePcmTap();
    if (analyserRafRef.current) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
    setFrequencyBins([]);
  }, [disconnectLivePcmTap]);

  const queueLiveChunkInject = useCallback(
    (rawText: string, sessionId: number): string => {
      if (cancelledRef.current || liveSessionIdRef.current !== sessionId) return "";
      const rawClean = cleanTranscriptText(rawText);
      const cleaned =
        appearance.voicePunctuationEnabled !== false
          ? applyVoicePunctuation(rawClean).trim()
          : rawClean.trim();
      if (!cleaned) return "";

      const delta = computeNonDuplicateDelta(liveInjectedTextRef.current, cleaned);
      if (!delta) return "";

      liveInjectedTextRef.current = liveInjectedTextRef.current
        ? delta.startsWith("\n")
          ? `${liveInjectedTextRef.current}${delta}`
          : `${liveInjectedTextRef.current} ${delta}`
        : delta;
      setCurrentText(liveInjectedTextRef.current);

      const bridge = typeof window !== "undefined" ? window.avaflowDesktop : undefined;
      if ((appearance.autoTypeEnabled ?? true) && bridge?.typeTextIntoActiveApp) {
        // Fire-and-forget: Electron main process serializes live chunks via FIFO queue
        bridge
          .typeTextIntoActiveApp(delta, {
            liveStream: true,
            skipFocusWait: true,
            restoreClipboard: false,
            trailingSpace: appearance.autoTypeTrailingSpace ?? true,
          })
          .then((res) => {
            if (res && !res.ok && res.uipiBlocked) {
              notify(res.error || "پنجره مقصد با دسترسی Administrator باز است؛ متن کپی شد.");
            }
          })
          .catch(() => {});
      }
      return delta;
    },
    [
      appearance.autoTypeEnabled,
      appearance.autoTypeTrailingSpace,
      appearance.voicePunctuationEnabled,
      notify,
    ],
  );

  const enqueueLiveAudioChunk = useCallback(
    (pcmChunks: Float32Array[], inputSampleRate: number, sessionId: number) => {
      let totalSamples = 0;
      for (let i = 0; i < pcmChunks.length; i++) totalSamples += pcmChunks[i].length;
      if (totalSamples < Math.floor(inputSampleRate * 0.28)) return;

      const durationSec = Math.max(0.4, totalSamples / inputSampleRate);
      const wavBlob = encodeFloat32ToWav16k(pcmChunks, inputSampleRate);
      if (wavBlob.size <= 44) return;

      liveChunkQueueRef.current = liveChunkQueueRef.current.then(async () => {
        if (
          cancelledRef.current ||
          liveSessionIdRef.current !== sessionId ||
          liveChunkFatalRef.current
        ) {
          return;
        }
        try {
          let result;
          if (engineConfig.activeEngine === "whisper-api") {
            result = await transcribeWithUniversalEndpoint(
              wavBlob,
              engineConfig,
              "whisper-api",
              durationSec,
            );
          } else if (engineConfig.activeEngine === "local-server") {
            const isDesktop =
              typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);
            const customExternal =
              engineConfig.localServerUrl.trim() &&
              engineConfig.localServerUrl.trim() !== "http://127.0.0.1:8080/inference";
            if (isDesktop && !customExternal) {
              result = await transcribeWithLocalDesktop(wavBlob, engineConfig, durationSec);
            } else {
              result = await transcribeWithUniversalEndpoint(
                wavBlob,
                engineConfig,
                "local-server",
                durationSec,
              );
            }
          } else {
            result = await transcribeWithCloudDefault(wavBlob, engineConfig, durationSec);
          }

          if (cancelledRef.current || liveSessionIdRef.current !== sessionId) return;

          liveChunkCountRef.current += 1;
          liveTotalLatencyRef.current += Number(result.latencyMs || 0);
          if (result.model) liveModelNameRef.current = result.model;
          if (result.usage) {
            liveUsageRef.current = {
              promptTokens: liveUsageRef.current.promptTokens + (result.usage.promptTokens || 0),
              completionTokens:
                liveUsageRef.current.completionTokens + (result.usage.completionTokens || 0),
              totalTokens: liveUsageRef.current.totalTokens + (result.usage.totalTokens || 0),
              estimated: liveUsageRef.current.estimated || Boolean(result.usage.estimated),
            };
          }

          setLastLatencyMs(Number(result.latencyMs || 0));
          if (result.text && result.text.trim()) {
            const added = queueLiveChunkInject(result.text, sessionId);
            if (added) {
              setInterimText("");
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "خطا در تبدیل صوت زنده.";
          const isFatal =
            msg.includes("وارد حساب کاربری") ||
            msg.includes("اعتبار ابری") ||
            msg.includes("سهمیه") ||
            msg.includes("بسته‌های اعتبار") ||
            msg.includes("طرح و ارتقا") ||
            msg.includes("401") ||
            msg.includes("403");
          if (isFatal) {
            liveChunkFatalRef.current = msg;
          }
          window.avaflowDesktop?.logClientEvent?.("warn", `Live STT chunk: ${msg}`);
        }
      });
    },
    [engineConfig, queueLiveChunkInject],
  );

  const saveTranscript = useCallback(
    async (
      text: string,
      durationSec: number,
      latencyMs: number,
      engine: EngineConfig["activeEngine"],
      model: string,
      source: TranscriptEntry["source"],
      fileName?: string,
      usage?: TokenUsageRecord,
      skipAutoType = false,
    ) => {
      const rawClean = cleanTranscriptText(text);
      const clean =
        appearance.voicePunctuationEnabled !== false
          ? applyVoicePunctuation(rawClean).trim()
          : rawClean.trim();
      setCurrentText(clean);
      setLastDurationSec(durationSec);
      setLastLatencyMs(latencyMs);

      if (usage) {
        recordUsage("stt", engine, model, usage, durationSec);
      }

      if (!clean) {
        playEmotionSound("curious", soundSettings);
        flashEmotion("curious", 1800);
        return;
      }

      const entry: TranscriptEntry = {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        createdAt: new Date().toLocaleString("fa-IR", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        durationSec,
        latencyMs,
        engine,
        model,
        language: engineConfig.language,
        format: engineConfig.outputFormat,
        source,
        fileName,
        totalTokens: usage?.totalTokens,
        estimatedTokens: usage?.estimated,
      };
      setHistory((prev) => [entry, ...prev]);

      // Direct auto-typing into Word / active Windows app (skipped if already live-streamed!)
      const bridge = typeof window !== "undefined" ? window.avaflowDesktop : undefined;
      if (!skipAutoType && (appearance.autoTypeEnabled ?? true) && bridge?.typeTextIntoActiveApp) {
        bridge
          .typeTextIntoActiveApp(clean, {
            restoreClipboard: appearance.autoTypeRestoreClipboard ?? true,
            trailingSpace: appearance.autoTypeTrailingSpace ?? true,
          })
          .then((res) => {
            if (res?.ok) {
              const target = res.targetProcess || res.targetTitle || "";
              notify(target ? `متن در «${target}» تایپ شد` : "متن در برنامه فعال تایپ شد");
            } else if (res?.error) {
              notify(res.error);
            }
          })
          .catch(() => {
            copyToClipboard(clean).catch(() => {});
          });
      } else if (engineConfig.autoCopyToClipboard) {
        copyToClipboard(clean).catch(() => {});
      }

      playEmotionSound("excited", soundSettings);
      flashEmotion("excited", 2600);
      if (!expanded) {
        setShowQuickResult(true);
      }
    },
    [
      appearance.autoTypeEnabled,
      appearance.autoTypeRestoreClipboard,
      appearance.autoTypeTrailingSpace,
      appearance.voicePunctuationEnabled,
      engineConfig.autoCopyToClipboard,
      engineConfig.language,
      engineConfig.outputFormat,
      expanded,
      flashEmotion,
      notify,
      recordUsage,
      soundSettings,
    ],
  );

  const transcribeBlob = useCallback(
    async (blob: Blob, durationSec: number, source: "mic" | "file", fileName?: string) => {
      setIsProcessing(true);
      setErrorMessage(null);
      setShowQuickResult(false);
      playEmotionSound("thinking", soundSettings);
      setProcessingLabel(
        source === "file"
          ? "در حال تبدیل فایل صوتی..."
          : engineConfig.activeEngine === "local-server"
            ? "در حال پردازش روی مدل لوکال..."
            : "در حال تبدیل صوت به متن...",
      );

      try {
        let result;
        if (engineConfig.activeEngine === "whisper-api") {
          result = await transcribeWithUniversalEndpoint(
            blob,
            engineConfig,
            "whisper-api",
            durationSec,
          );
        } else if (engineConfig.activeEngine === "local-server") {
          const isDesktop =
            typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);
          const customExternal =
            engineConfig.localServerUrl.trim() &&
            engineConfig.localServerUrl.trim() !== "http://127.0.0.1:8080/inference";
          if (isDesktop && !customExternal) {
            result = await transcribeWithLocalDesktop(blob, engineConfig, durationSec);
          } else {
            result = await transcribeWithUniversalEndpoint(
              blob,
              engineConfig,
              "local-server",
              durationSec,
            );
          }
        } else {
          result = await transcribeWithCloudDefault(blob, engineConfig, durationSec);
        }

        await saveTranscript(
          result.text,
          durationSec,
          result.latencyMs,
          result.engine,
          result.model,
          source,
          fileName,
          result.usage,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "خطا در تبدیل صوت به متن.";
        window.avaflowDesktop?.logClientEvent?.("error", `STT: ${msg}`);
        setErrorMessage(msg);
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 3200);
        const needsAccount = msg.includes("وارد حساب کاربری");
        const needsPricing =
          msg.includes("اعتبار ابری") ||
          msg.includes("سهمیه") ||
          msg.includes("بسته‌های اعتبار") ||
          msg.includes("طرح و ارتقا");
        setActiveTab(needsAccount ? "account" : needsPricing ? "pricing" : "studio");
        setExpanded(true);
      } finally {
        setIsProcessing(false);
        setInterimText("");
      }
    },
    [engineConfig, flashEmotion, saveTranscript, soundSettings],
  );

  const stopRecording = useCallback(
    (cancel = false) => {
      cancelledRef.current = cancel;
      disconnectLivePcmTap();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }

      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      } else {
        stopAudioMeter();
        setIsRecording(false);
      }

      if (cancel) {
        liveSessionIdRef.current += 1;
        livePcmChunksRef.current = [];
        livePreRollRef.current = [];
        liveInjectedTextRef.current = "";
        liveInterimTextRef.current = "";
        playSound("click", soundSettings);
        setInterimText("");
        setRecordingSeconds(0);
      } else {
        playSound("stop", soundSettings);
      }
    },
    [disconnectLivePcmTap, soundSettings, stopAudioMeter],
  );

  const startRecording = useCallback(async () => {
    if (isProcessing || isRecording) return;
    setErrorMessage(null);
    setShowQuickResult(false);
    setInterimText("");
    cancelledRef.current = false;

    const sessionId = ++liveSessionIdRef.current;
    liveInjectedTextRef.current = "";
    liveChunkQueueRef.current = Promise.resolve();
    liveChunkCountRef.current = 0;
    liveTotalLatencyRef.current = 0;
    liveUsageRef.current = { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimated: true };
    livePcmChunksRef.current = [];
    livePreRollRef.current = [];
    liveSpeechActiveRef.current = false;
    liveSpeechStartedAtRef.current = 0;
    liveLastVoiceAtRef.current = 0;
    liveChunkFatalRef.current = null;
    liveInterimTextRef.current = "";
    liveModelNameRef.current = "";

    const useLiveStream =
      (appearance.liveStreamInjectEnabled ?? true) && engineConfig.activeEngine !== "browser-live";
    if (useLiveStream || engineConfig.activeEngine === "browser-live") {
      setCurrentText("");
    }

    // Save the currently focused external window (e.g. Word, PowerPoint, Chrome, Telegram) before starting recording
    window.avaflowDesktop?.rememberForegroundWindow?.().catch(() => {});

    if (engineConfig.activeEngine === "browser-live") {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechCtor) {
        setErrorMessage("مرورگر شما از دیکته زنده Web Speech پشتیبانی نمی‌کند. از موتور ابری پیش‌فرض استفاده کنید.");
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 2800);
        setExpanded(true);
        setActiveTab("studio");
        return;
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      const freqData = new Uint8Array(analyser.frequencyBinCount);

      // Rolling 16kHz WAV live chunk streamer for local-server, whisper-api, and cloud-default
      if (useLiveStream && typeof ctx.createScriptProcessor === "function") {
        const scriptNode = ctx.createScriptProcessor(4096, 1, 1);
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        const sampleRate = ctx.sampleRate || 48000;

        const thresholds =
          engineConfig.activeEngine === "local-server"
            ? { minSpeechMs: 850, pauseMs: 420, maxChunkMs: 2200 }
            : engineConfig.activeEngine === "whisper-api"
              ? { minSpeechMs: 950, pauseMs: 450, maxChunkMs: 2600 }
              : { minSpeechMs: 4500, pauseMs: 650, maxChunkMs: 8000 };
        const rmsThreshold = 0.011;

        scriptNode.onaudioprocess = (event) => {
          if (cancelledRef.current || liveSessionIdRef.current !== sessionId) return;
          const input = event.inputBuffer.getChannelData(0);
          const frameCopy = new Float32Array(input.length);
          frameCopy.set(input);
          const rms = computeRms(frameCopy);
          const now = Date.now();

          if (!liveSpeechActiveRef.current) {
            livePreRollRef.current.push(frameCopy);
            if (livePreRollRef.current.length > 3) {
              livePreRollRef.current.shift();
            }
            if (rms >= rmsThreshold) {
              liveSpeechActiveRef.current = true;
              liveSpeechStartedAtRef.current = now;
              liveLastVoiceAtRef.current = now;
              livePcmChunksRef.current = [...livePreRollRef.current];
              livePreRollRef.current = [];
            }
            return;
          }

          livePcmChunksRef.current.push(frameCopy);
          if (rms >= rmsThreshold) {
            liveLastVoiceAtRef.current = now;
          }

          const speechAgeMs = now - liveSpeechStartedAtRef.current;
          const silenceMs = now - liveLastVoiceAtRef.current;

          const hitPause = speechAgeMs >= thresholds.minSpeechMs && silenceMs >= thresholds.pauseMs;
          const hitMax = speechAgeMs >= thresholds.maxChunkMs;

          if (hitPause || hitMax) {
            const chunk = livePcmChunksRef.current;
            livePcmChunksRef.current = [];
            livePreRollRef.current = [];
            liveSpeechActiveRef.current = false;
            liveSpeechStartedAtRef.current = 0;
            liveLastVoiceAtRef.current = 0;
            if (chunk.length > 0) {
              enqueueLiveAudioChunk(chunk, sampleRate, sessionId);
            }
          }
        };

        source.connect(scriptNode);
        scriptNode.connect(silentGain);
        silentGain.connect(ctx.destination);
        liveScriptNodeRef.current = scriptNode;
        liveSilentGainRef.current = silentGain;
      }

      let lastMeterUpdate = 0;
      const updateMeter = (now: number) => {
        analyserRafRef.current = window.requestAnimationFrame(updateMeter);
        // Throttle React state updates to ~18Hz to drastically lower CPU usage
        if (now - lastMeterUpdate < 55) return;
        lastMeterUpdate = now;
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        const bins: number[] = [];
        for (let i = 0; i < 16; i++) {
          const val = (freqData[i] || 0) / 255;
          sum += val;
          bins.push(val);
        }
        setAudioLevel(Math.min(1, (sum / 16) * 2.1));
        setFrequencyBins(bins);
      };
      analyserRafRef.current = window.requestAnimationFrame(updateMeter);

      recordStartRef.current = Date.now();
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordingSeconds(elapsed);
        if (elapsed >= MAX_AUDIO_DURATION_SEC) {
          stopRecording(false);
          notify(`حداکثر زمان ضبط (${MAX_AUDIO_DURATION_LABEL}) به پایان رسید و تبدیل صوت آغاز شد.`);
        }
      }, 500);

      setIsRecording(true);
      playEmotionSound("listening", soundSettings);

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechCtor && engineConfig.activeEngine === "browser-live") {
        const rec = new SpeechCtor();
        rec.lang = engineConfig.language === "en-US" ? "en-US" : "fa-IR";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          if (cancelledRef.current || liveSessionIdRef.current !== sessionId) return;
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const phrase = event.results[i][0]?.transcript || "";
            if (event.results[i].isFinal) {
              queueLiveChunkInject(phrase, sessionId);
            } else {
              interim += phrase;
            }
          }
          liveInterimTextRef.current = interim;
          setInterimText(cleanTranscriptText(interim));
        };
        rec.onerror = () => {};
        rec.onend = () => {
          if (
            !cancelledRef.current &&
            liveSessionIdRef.current === sessionId &&
            speechRecRef.current === rec
          ) {
            try {
              rec.start();
            } catch {
              // ignore restart race
            }
          }
        };
        rec.start();
        speechRecRef.current = rec;
      }

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime, audioBitsPerSecond: 24000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const finalRate = audioCtxRef.current?.sampleRate || 48000;
        stopAudioMeter();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (cancelledRef.current) {
          audioChunksRef.current = [];
          livePcmChunksRef.current = [];
          livePreRollRef.current = [];
          return;
        }

        if (engineConfig.activeEngine === "browser-live") {
          const tailInterim = liveInterimTextRef.current.trim();
          if (tailInterim) {
            queueLiveChunkInject(tailInterim, sessionId);
            liveInterimTextRef.current = "";
          }
          const finalOut = liveInjectedTextRef.current.trim();
          await saveTranscript(
            finalOut,
            durationSec,
            0,
            "browser-live",
            "web-speech",
            "live",
            undefined,
            undefined,
            true,
          );
          setInterimText("");
          return;
        }

        const fullBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        audioChunksRef.current = [];

        if (useLiveStream) {
          const tailChunks = livePcmChunksRef.current;
          livePcmChunksRef.current = [];
          livePreRollRef.current = [];
          liveSpeechActiveRef.current = false;

          if (tailChunks.length >= 3) {
            enqueueLiveAudioChunk(tailChunks, finalRate, sessionId);
          }

          setIsProcessing(true);
          setProcessingLabel("در حال تکمیل آخرین بخش...");
          try {
            await liveChunkQueueRef.current;
          } finally {
            setIsProcessing(false);
            setInterimText("");
          }

          const finalLiveText = liveInjectedTextRef.current.trim();
          if (finalLiveText) {
            await saveTranscript(
              finalLiveText,
              durationSec,
              liveTotalLatencyRef.current,
              engineConfig.activeEngine,
              liveModelNameRef.current || engineConfig.localModelId || "streaming",
              "mic",
              undefined,
              liveUsageRef.current,
              true,
            );
            return;
          }

          if (liveChunkFatalRef.current) {
            const msg = liveChunkFatalRef.current;
            setErrorMessage(msg);
            playEmotionSound("error", soundSettings);
            flashEmotion("error", 3200);
            const needsAccount = msg.includes("وارد حساب کاربری");
            const needsPricing =
              msg.includes("اعتبار ابری") ||
              msg.includes("سهمیه") ||
              msg.includes("بسته‌های اعتبار") ||
              msg.includes("طرح و ارتقا");
            setActiveTab(needsAccount ? "account" : needsPricing ? "pricing" : "studio");
            setExpanded(true);
            return;
          }

          // Fallback to full blob if recording was very short and no live chunk returned text
          await transcribeBlob(fullBlob, durationSec, "mic");
          return;
        }

        await transcribeBlob(fullBlob, durationSec, "mic");
      };

      recorder.start(200);
      mediaRecorderRef.current = recorder;
    } catch {
      stopAudioMeter();
      setIsRecording(false);
      setErrorMessage("دسترسی به میکروفون داده نشد. مجوز میکروفون را در مرورگر فعال کنید.");
      playEmotionSound("error", soundSettings);
      flashEmotion("error", 3200);
      setActiveTab("studio");
      setExpanded(true);
    }
  }, [
    appearance.liveStreamInjectEnabled,
    engineConfig.activeEngine,
    engineConfig.language,
    engineConfig.localModelId,
    enqueueLiveAudioChunk,
    flashEmotion,
    isProcessing,
    isRecording,
    notify,
    queueLiveChunkInject,
    saveTranscript,
    soundSettings,
    stopAudioMeter,
    stopRecording,
    transcribeBlob,
  ]);

  const handleToggleRecord = useCallback(() => {
    if (isRecording) {
      stopRecording(false);
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  // Listen to native Electron global Ctrl+Space hotkey
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge) return;
    return bridge.onToggleRecord(() => {
      handleToggleRecord();
    });
  }, [handleToggleRecord]);

  // Sync Game Mode / App Exclusion & Fullscreen Auto-Hide rules to Electron main process
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.setRulesConfig) return;
    bridge
      .setRulesConfig({
        excludedApps: appearance.excludedApps ?? [],
        autoHideFullscreen: Boolean(appearance.autoHideFullscreen),
        manualPaused: Boolean(appearance.islandPaused),
      })
      .catch(() => {});
  }, [appearance.excludedApps, appearance.autoHideFullscreen, appearance.islandPaused]);

  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.onRulesStatus) return;
    return bridge.onRulesStatus((status) => {
      if (typeof status.manualPaused === "boolean") {
        setAppearance((prev) =>
          prev.islandPaused === status.manualPaused
            ? prev
            : { ...prev, islandPaused: status.manualPaused },
        );
      }
      if (status.hiddenByApp) {
        notify(`آوا فلو به‌دلیل اجرای ${status.hiddenByApp} مخفی شد`);
      } else if (status.hiddenByFullscreen) {
        notify("آوا فلو به‌دلیل حالت تمام‌صفحه مخفی شد");
      }
    });
  }, [notify]);

  // Sync saved desktop hotkey label on startup
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.getHotkey) return;
    bridge
      .getHotkey()
      .then((res) => {
        if (res?.accelerator && res?.label) {
          setAppearance((prev) =>
            prev.hotkeyAccelerator === res.accelerator && prev.hotkeyLabel === res.label
              ? prev
              : { ...prev, hotkeyAccelerator: res.accelerator, hotkeyLabel: res.label },
          );
        }
      })
      .catch(() => {});
  }, []);

  // Persist & sync pinned (always-visible) state to Electron main process
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pinned, String(pinned));
    } catch {
      // ignore storage errors
    }
    window.avaflowDesktop?.setPinned?.(pinned);
  }, [pinned]);

  // On desktop, give the centered Onboarding Wizard its own tight clickable/touchable window
  useEffect(() => {
    if (!isDesktopOverlay || !onboardingOpen) return;
    window.avaflowDesktop?.setWindowMode?.({ mode: "onboarding" });
  }, [isDesktopOverlay, onboardingOpen]);

  // Extra safety: clear transient drag backdrop on blur/dragend
  useEffect(() => {
    const onBlur = () => {
      setDragActive(false);
      setIsHoveringIsland(false);
    };
    const onDragEnd = () => setDragActive(false);
    window.addEventListener("blur", onBlur);
    window.addEventListener("dragend", onDragEnd);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("dragend", onDragEnd);
    };
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (isRecording || isProcessing) return;
      const check = await validateAudioFile(file);
      if (!check.ok) {
        setErrorMessage(check.error);
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 3200);
        notify(check.error);
        setExpanded(true);
        setActiveTab("studio");
        return;
      }
      playSound("start", soundSettings);
      await transcribeBlob(file, check.durationSec, "file", file.name);
    },
    [flashEmotion, isProcessing, isRecording, notify, soundSettings, transcribeBlob],
  );

  const handleTransform = useCallback(
    async (task: TransformTask, targetLang?: string) => {
      if (!currentText.trim() || isTransforming) return;
      setIsTransforming(true);
      setErrorMessage(null);
      playEmotionSound("thinking", soundSettings);
      try {
        const token = await getIdToken();
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch("/api/transform", {
          method: "POST",
          headers,
          body: JSON.stringify({
            text: currentText,
            task,
            targetLang,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 401) {
            setActiveTab("account");
            setExpanded(true);
          } else if (res.status === 429) {
            setActiveTab("pricing");
            setExpanded(true);
          }
          throw new Error(data.error || "خطا در پردازش هوشمند متن.");
        }
        if (data.text) {
          const outText = String(data.text).trim();
          setCurrentText(outText);
          recordUsage(
            "transform",
            "cloud-default",
            "gemini-helium",
            data.usage || {
              promptTokens: estimateTokensFromText(currentText),
              completionTokens: estimateTokensFromText(outText),
              totalTokens: estimateTokensFromText(currentText) + estimateTokensFromText(outText),
              estimated: true,
            },
          );
          playEmotionSound("happy", soundSettings);
          flashEmotion("happy", 2000);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "خطا در ویرایش متن.";
        window.avaflowDesktop?.logClientEvent?.("error", `Transform: ${msg}`);
        setErrorMessage(msg);
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 2600);
      } finally {
        setIsTransforming(false);
      }
    },
    [currentText, flashEmotion, getIdToken, isTransforming, recordUsage, soundSettings],
  );

  const handleStopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    if (activeAudioElRef.current) {
      activeAudioElRef.current.pause();
      activeAudioElRef.current.currentTime = 0;
      activeAudioElRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  const handleReadAloud = useCallback(async () => {
    if (!currentText.trim() || isSpeaking) return;
    setIsSpeaking(true);
    setErrorMessage(null);
    try {
      const synth = await synthesizeSpeechWithConfig(currentText, engineConfig);
      if (synth.mode === "browser") {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          throw new Error("مرورگر شما از خواندن صوتی محلی پشتیبانی نمی‌کند.");
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(currentText.trim().slice(0, 2000));
        utter.lang = engineConfig.language === "en-US" ? "en-US" : "fa-IR";
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
        recordUsage("tts", "browser-speech", "web-tts", synth.usage);
        return;
      }

      if (!synth.audioBase64) throw new Error("خروجی صوتی دریافت نشد.");
      const audio = new Audio(`data:${synth.mimeType || "audio/mp3"};base64,${synth.audioBase64}`);
      activeAudioElRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      recordUsage("tts", engineConfig.ttsEngine, engineConfig.ttsModel || "tts", synth.usage);
      await audio.play();
    } catch (err) {
      setIsSpeaking(false);
      const msg = err instanceof Error ? err.message : "خطا در پخش صوتی.";
      window.avaflowDesktop?.logClientEvent?.("error", `TTS: ${msg}`);
      setErrorMessage(msg);
      playEmotionSound("error", soundSettings);
      flashEmotion("error", 2400);
    }
  }, [currentText, engineConfig, flashEmotion, isSpeaking, recordUsage, soundSettings]);

  const handlePreviewEmotion = useCallback(
    (emo: FaceEmotion) => {
      playEmotionSound(emo, soundSettings, true);
      if (overrideClearTimerRef.current) {
        window.clearTimeout(overrideClearTimerRef.current);
        overrideClearTimerRef.current = null;
      }
      if (emo === "idle") {
        setOverrideEmotion(null);
        return;
      }
      setOverrideEmotion(emo);
      flashEmotion(emo, 3200);
      // Automatically return to lively ambient expressions after previewing so the face never stays stuck
      overrideClearTimerRef.current = window.setTimeout(() => {
        setOverrideEmotion(null);
        overrideClearTimerRef.current = null;
      }, 5500);
    },
    [flashEmotion, soundSettings],
  );

  const handleTestSoundPack = useCallback(
    (pack: SoundPackId) => {
      playEmotionSound("happy", { ...soundSettings, pack, enabled: true }, true);
    },
    [soundSettings],
  );

  const handleSelectQuickTheme = useCallback(
    (themeId: SeasonalThemeId) => {
      const t = SEASONAL_THEMES[themeId];
      handleAppearanceChange({
        themeId: t.id,
        ledColor: t.defaultLed,
        dotShape: t.defaultDotShape,
        particleIntensity: t.particleKind === "none" ? 0 : Math.max(appearance.particleIntensity, 55),
      });
      playEmotionSound(
        themeId === "christmas" || themeId === "nowruz"
          ? "excited"
          : themeId === "yalda"
            ? "love"
            : themeId === "snow"
              ? "happy"
              : "idle",
        soundSettings,
      );
      flashEmotion(
        themeId === "christmas" || themeId === "nowruz"
          ? "excited"
          : themeId === "yalda"
            ? "love"
            : themeId === "snow"
              ? "happy"
              : "wink",
        2000,
      );
    },
    [appearance.particleIntensity, flashEmotion, handleAppearanceChange, soundSettings],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");

      if (e.code === "KeyK" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setExpanded(true);
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.code === "Space" && e.ctrlKey) {
        e.preventDefault();
        handleToggleRecord();
        return;
      }
      if (e.code === "Escape") {
        if (paletteOpen) {
          setPaletteOpen(false);
        } else if (isRecording) {
          stopRecording(true);
        } else if (expanded && !pinned) {
          setExpanded(false);
        } else if (showQuickResult) {
          setShowQuickResult(false);
        }
        return;
      }
      if (e.code === "Space" && !isTyping && !expanded && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleRecord();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, handleToggleRecord, isRecording, paletteOpen, pinned, showQuickResult, stopRecording]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragActive) setDragActive(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setDragActive(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  const handleBoopFace = () => {
    const funEmotions: FaceEmotion[] = [
      "wink",
      "love",
      "laugh",
      "shy",
      "surprised",
      "proud",
      "starry",
      "pout",
      "silly",
    ];
    const next = funEmotions[Math.floor(Math.random() * funEmotions.length)];
    playEmotionSound(next, soundSettings, true);
    flashEmotion(next, 1600);
  };

  const isDark = appearance.desktopTheme === "dark";
  const currentTheme = SEASONAL_THEMES[appearance.themeId] || SEASONAL_THEMES.obsidian;
  const activeEngineBadge = useMemo(() => getActiveEngineBadge(engineConfig), [engineConfig]);
  const activeBadgeDotHex =
    activeEngineBadge.tone === "emerald"
      ? "#34d399"
      : activeEngineBadge.tone === "sky"
        ? "#38bdf8"
        : activeEngineBadge.tone === "amber"
          ? "#fbbf24"
          : "#a78bfa";

  const handlePickFile = useCallback(() => dropFileInputRef.current?.click(), []);
  const handleOpenEngineTab = useCallback(() => {
    setActiveTab("engine");
    setExpanded(true);
  }, []);
  const handleOpenWindowsTab = useCallback(() => {
    setActiveTab("windows");
    setExpanded(true);
  }, []);
  const handleOpenInfoTab = useCallback(() => {
    setActiveTab("info");
    setExpanded(true);
  }, []);
  const handleOpenAppearanceTab = useCallback(() => {
    setActiveTab("appearance");
    setExpanded(true);
  }, []);
  const handleOpenToolsTab = useCallback(() => {
    setActiveTab("tools");
    setExpanded(true);
  }, []);
  const handleOpenAccountTab = useCallback(() => {
    setActiveTab("account");
    setExpanded(true);
  }, []);
  const handleOpenOnboarding = useCallback(() => setOnboardingOpen(true), []);
  const handleCloseOnboarding = useCallback(() => setOnboardingOpen(false), []);
  const handleSelectEyeStyle = useCallback(
    (style: AppearanceConfig["eyeStyle"]) => {
      handleAppearanceChange({ eyeStyle: style });
    },
    [handleAppearanceChange],
  );
  const handleSelectMaterial = useCallback(
    (m: AppearanceConfig["capsuleMaterial"]) => {
      handleAppearanceChange({ capsuleMaterial: m });
    },
    [handleAppearanceChange],
  );
  const handleToggleDesktopTheme = useCallback(() => {
    handleAppearanceChange({ desktopTheme: isDark ? "light" : "dark" });
  }, [handleAppearanceChange, isDark]);
  const handleResumeFromPause = useCallback(() => {
    handleAppearanceChange({ islandPaused: false });
  }, [handleAppearanceChange]);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={
        isDesktopOverlay
          ? { background: "transparent" }
          : {
              background: isDark ? currentTheme.desktopDarkBg : currentTheme.desktopLightBg,
            }
      }
      className={`relative min-h-screen w-full ${
        isDesktopOverlay ? "" : "transition-colors duration-500"
      } ${isDark ? "text-zinc-100" : "text-zinc-900"}`}
    >
      {/* Subtle ambient dot grid overlay + living seasonal spotlight (hidden in transparent desktop app mode) */}
      {!isDesktopOverlay && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-0"
            style={{
              backgroundImage: isDark
                ? "radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px)"
                : "radial-gradient(circle, rgba(15,23,42,0.06) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
          {!appearance.ecoMode && (
            <div
              aria-hidden="true"
              className="fixed inset-x-0 top-0 h-[46vh] pointer-events-none z-0 transition-all duration-700"
              style={{
                background: `radial-gradient(ellipse 46% 52% at ${
                  typeof appearance.topXPercent === "number" ? appearance.topXPercent : 50
                }% 6%, ${currentTheme.islandTopGlow}, transparent 72%)`,
              }}
            />
          )}
        </>
      )}

      {/* Lightweight seasonal ambient particles (hidden in desktop overlay or Eco mode) */}
      {!isDesktopOverlay && (
        <SeasonalCanvas
          kind={currentTheme.particleKind}
          colors={currentTheme.particleColors}
          intensity={appearance.particleIntensity}
          isDark={isDark}
          paused={expanded}
          ecoMode={appearance.ecoMode}
        />
      )}

      <input
        ref={dropFileInputRef}
        type="file"
        accept={AUDIO_FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadFile(f);
          e.target.value = "";
        }}
      />

      {/* THE DYNAMIC ISLAND */}
      <DynamicIsland
        expanded={expanded}
        onSetExpanded={(open) => {
          playSound("click", soundSettings);
          setExpanded(open);
          if (open) setShowQuickResult(false);
        }}
        pinned={pinned}
        onTogglePin={() => {
          setPinned((prev) => {
            const next = !prev;
            if (next) {
              setAppearance((a) => (a.autoHideTop ? { ...a, autoHideTop: false } : a));
              notify("آوا فلو در بالای صفحه ثابت (سنجاق) شد");
            } else {
              setAppearance((a) => (a.autoHideTop ? a : { ...a, autoHideTop: true }));
              notify("سنجاق برداشته شد — چند لحظه دیگر به بالا جمع می‌شود");
            }
            return next;
          });
        }}
        activeTab={activeTab}
        onTabChange={(tab) => {
          playSound("click", soundSettings);
          setActiveTab(tab);
        }}
        emotion={effectiveEmotion}
        onBoopFace={handleBoopFace}
        audioLevel={audioLevel}
        frequencyBins={frequencyBins}
        isRecording={isRecording}
        isProcessing={isProcessing}
        processingLabel={processingLabel}
        recordingSeconds={recordingSeconds}
        currentText={currentText}
        onTextChange={setTextWithHistory}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        interimText={interimText}
        lastDurationSec={lastDurationSec}
        lastLatencyMs={lastLatencyMs}
        errorMessage={errorMessage}
        showQuickResult={showQuickResult}
        onDismissQuickResult={() => setShowQuickResult(false)}
        appearance={appearance}
        onAppearanceChange={handleAppearanceChange}
        onSelectTheme={handleSelectQuickTheme}
        previewEmotion={overrideEmotion ?? "idle"}
        onPreviewEmotion={handlePreviewEmotion}
        onTestSoundPack={handleTestSoundPack}
        engineConfig={engineConfig}
        onEngineConfigChange={handleEngineConfigChange}
        cloudAvailable={cloudAvailable}
        hardware={hardware}
        onRescanHardware={() => setHardware(scanBrowserHardware())}
        probes={probes}
        isProbing={isProbing}
        onProbeServers={runProbeServers}
        registeredModels={registeredModels}
        onAddRegisteredModel={(m) => setRegisteredModels((prev) => [m, ...prev])}
        onRemoveRegisteredModel={(id) =>
          setRegisteredModels((prev) => prev.filter((x) => x.id !== id))
        }
        onActivateLocalServer={(url, modelId) => {
          if (url === "local-desktop://") {
            handleEngineConfigChange({
              activeEngine: "local-server",
              localServerUrl: "http://127.0.0.1:8080/inference",
              ...(modelId ? { localModelId: modelId } : {}),
            });
          } else {
            handleEngineConfigChange({
              activeEngine: "local-server",
              localServerUrl: url,
              ...(modelId ? { localModelId: modelId } : {}),
            });
            setActiveTab("engine");
          }
          playEmotionSound("happy", soundSettings);
          flashEmotion("happy", 1800);
        }}
        history={history}
        onLoadHistoryEntry={(entry) => {
          setTextWithHistory(entry.text);
          setLastDurationSec(entry.durationSec);
          setLastLatencyMs(entry.latencyMs);
          setActiveTab("studio");
        }}
        onTogglePinHistory={(id) =>
          setHistory((prev) => prev.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)))
        }
        onDeleteHistory={(id) => setHistory((prev) => prev.filter((e) => e.id !== id))}
        onClearHistory={() => setHistory([])}
        onImportHistory={(incoming) =>
          setHistory((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const merged = [...incoming.filter((x) => !seen.has(x.id)), ...prev];
            return merged.slice(0, 120);
          })
        }
        onToggleRecord={handleToggleRecord}
        onCancelRecord={() => stopRecording(true)}
        onUploadFile={handleUploadFile}
        onTransform={handleTransform}
        isTransforming={isTransforming}
        onReadAloud={handleReadAloud}
        onStopSpeaking={handleStopSpeaking}
        isSpeaking={isSpeaking}
        onHoverChange={(hovering) => {
          setIsHoveringIsland(hovering);
          if (hovering && !expanded && !isRecording && !isProcessing) {
            playSound("hover", soundSettings);
          }
        }}
        freeChecks={freeChecks}
        isCheckingFree={isCheckingFree}
        onCheckFreeEndpoints={runCheckFreeEndpoints}
        usageStats={usageStats}
        onResetUsage={() => setUsageStats(EMPTY_USAGE)}
        toastMessage={toastMessage}
        onNotify={notify}
        paletteOpen={paletteOpen}
        onSetPaletteOpen={setPaletteOpen}
        focusRemainingSec={focusRemainingSec}
        focusRunning={focusRunning}
        focusTotalSec={focusTotalSec}
        onStartFocus={handleStartFocus}
        onToggleFocusPause={handleToggleFocusPause}
        onResetFocus={handleResetFocus}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onSyncAccount={async () => {
          syncAppearanceToCloud(appearance);
          const remote = await pullAppearanceFromCloud();
          if (remote) {
            setAppearance((prev) => ({
              ...prev,
              ...(remote.themeId ? { themeId: remote.themeId as SeasonalThemeId } : {}),
              ...(remote.eyeStyle ? { eyeStyle: remote.eyeStyle } : {}),
              ...(remote.ledColor ? { ledColor: remote.ledColor } : {}),
              ...(remote.capsuleMaterial ? { capsuleMaterial: remote.capsuleMaterial } : {}),
              ...(remote.desktopTheme ? { desktopTheme: remote.desktopTheme } : {}),
              ...(remote.scale ? { scale: remote.scale } : {}),
              ...(remote.position ? { position: remote.position } : {}),
            }));
          }
        }}
        isDesktopOverlay={isDesktopOverlay}
        onboardingOpen={onboardingOpen}
      />

      {/* Editorial Landing Page & Illustrated Guide (hidden & never downloaded in native transparent Windows app) */}
      {!isDesktopOverlay && (
        <Suspense fallback={null}>
          <LandingSection
            isDark={isDark}
            expanded={expanded}
            isRecording={isRecording}
            currentTheme={currentTheme}
            activeEmotion={effectiveEmotion}
            appearance={appearance}
            engineConfig={engineConfig}
            activeEngineBadge={activeEngineBadge}
            activeBadgeDotHex={activeBadgeDotHex}
            onToggleRecord={handleToggleRecord}
            onPickFile={handlePickFile}
            onOpenEngineTab={handleOpenEngineTab}
            onOpenWindowsTab={handleOpenWindowsTab}
            onOpenInfoTab={handleOpenInfoTab}
            onOpenAppearanceTab={handleOpenAppearanceTab}
            onOpenToolsTab={handleOpenToolsTab}
            onOpenAccountTab={handleOpenAccountTab}
            onOpenOnboarding={handleOpenOnboarding}
            onTestLiveState={handleTestLiveState}
            onSelectTheme={handleSelectQuickTheme}
            onSelectEyeStyle={handleSelectEyeStyle}
            onPreviewEmotion={handlePreviewEmotion}
            onSelectMaterial={handleSelectMaterial}
            onToggleDesktopTheme={handleToggleDesktopTheme}
            onResumeFromPause={handleResumeFromPause}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Quiet corner theme switch (hidden in transparent desktop app mode) */}
      {!isDesktopOverlay && (
      <button
        type="button"
        onClick={handleToggleDesktopTheme}
        aria-label={isDark ? "تغییر پس‌زمینه به روشن" : "تغییر پس‌زمینه به تیره"}
        title={isDark ? "پس‌زمینه روشن" : "پس‌زمینه تیره"}
        className={`fixed bottom-5 left-5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors cursor-pointer ${
          isDark
            ? "bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:bg-white/[0.1]"
            : "bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50"
        }`}
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      )}

      {/* Drag & drop overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm pointer-events-none">
          <div className="rounded-3xl border border-dashed border-white/40 bg-[#06070A] px-10 py-8 text-center space-y-1.5">
            <div className="text-base font-semibold text-zinc-100">فایل صوتی را رها کنید</div>
            <div className="text-xs text-zinc-400">
              فقط صوت: MP3، WAV، M4A، OGG، OPUS، WEBM، FLAC و AAC · حداکثر {MAX_AUDIO_FILE_SIZE_MB} مگابایت و {MAX_AUDIO_DURATION_LABEL}
            </div>
          </div>
        </div>
      )}

      {/* First-run 3-step Onboarding Wizard (lazy loaded only when opened) */}
      {onboardingOpen && (
        <Suspense fallback={null}>
          <OnboardingModal
            open={onboardingOpen}
            isDesktopOverlay={isDesktopOverlay}
            appearance={appearance}
            engineConfig={engineConfig}
            onAppearanceChange={handleAppearanceChange}
            onEngineConfigChange={handleEngineConfigChange}
            onClose={handleCloseOnboarding}
            onNotify={notify}
          />
        </Suspense>
      )}
    </div>
  );
}
