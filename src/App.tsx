import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic, Moon, Settings2, Sun, Upload } from "lucide-react";
import { DynamicIsland } from "./components/DynamicIsland";
import { SeasonalCanvas } from "./components/SeasonalCanvas";
import { SEASONAL_THEMES, THEME_LIST } from "./data/themes";
import {
  EMOTION_LABELS,
  LED_PALETTES,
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
import { applyVoicePunctuation, cleanTranscriptText } from "./utils/persianText";
import { playEmotionSound, playSound, type SoundSettings } from "./utils/sounds";

const STORAGE_KEYS = {
  appearance: "ava_island_appearance_v3",
  engine: "ava_island_engine_v2",
  history: "ava_island_history_v1",
  models: "ava_island_registered_models_v1",
  usage: "ava_island_usage_v1",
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
  eyeStyle: "dual",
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
  autoTypeRestoreClipboard: true,
  autoTypeTrailingSpace: true,
  voicePunctuationEnabled: true,
  excludedApps: [],
  autoHideFullscreen: false,
  islandPaused: false,
};

const DEFAULT_ENGINE: EngineConfig = {
  activeEngine: "cloud-default",
  language: "fa-IR",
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
    return {
      ...raw,
      eyeStyle: "dual",
      hoverCloseDelayMs: Math.max(300, Math.min(10000, raw.hoverCloseDelayMs ?? 2600)),
      excludedApps: Array.isArray(raw.excludedApps) ? raw.excludedApps : [],
    };
  });
  const [engineConfig, setEngineConfig] = useState<EngineConfig>(() => {
    const raw = readStorage(STORAGE_KEYS.engine, DEFAULT_ENGINE);
    return {
      ...raw,
      language: raw.language === "en-US" ? "en-US" : "fa-IR",
    };
  });
  const [history, setHistory] = useState<TranscriptEntry[]>(() =>
    readStorageArray<TranscriptEntry>(STORAGE_KEYS.history),
  );
  const [registeredModels, setRegisteredModels] = useState<RegisteredLocalModel[]>(() =>
    readStorageArray<RegisteredLocalModel>(STORAGE_KEYS.models),
  );

  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [activeTab, setActiveTab] = useState<IslandTab>("studio");
  const [isHoveringIsland, setIsHoveringIsland] = useState(false);

  const [overrideEmotion, setOverrideEmotion] = useState<FaceEmotion | null>(null);
  const [transientEmotion, setTransientEmotion] = useState<FaceEmotion | null>(null);
  const [isSleepy, setIsSleepy] = useState(false);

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

  // Command palette (Ctrl+K)
  const [paletteOpen, setPaletteOpen] = useState(false);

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
      setAppearance((prev) => (prev.autoHideTop ? prev : { ...prev, autoHideTop: true }));
    } else {
      root.classList.remove("desktop-overlay");
    }
  }, [appearance.desktopTheme, isDesktopOverlay]);

  // Debounced localStorage writes to avoid synchronous serialization on slider drags / rapid updates
  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.appearance, JSON.stringify(appearance));
    }, 380);
    return () => window.clearTimeout(id);
  }, [appearance]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEYS.engine, JSON.stringify(engineConfig));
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
    },
    [],
  );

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

  // Ambient Focus / Pomodoro countdown (0 CPU when not running)
  useEffect(() => {
    if (!focusRunning || focusRemainingSec <= 0) return;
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
  }, [focusRunning, focusRemainingSec, soundSettings, flashEmotion, notify]);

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
    const resetSleep = () => {
      setIsSleepy(false);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = window.setTimeout(() => {
        setIsSleepy(true);
      }, appearance.idleSleepSeconds * 1000);
    };
    resetSleep();
    window.addEventListener("mousemove", resetSleep, { passive: true });
    window.addEventListener("keydown", resetSleep, { passive: true });
    return () => {
      window.removeEventListener("mousemove", resetSleep);
      window.removeEventListener("keydown", resetSleep);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    };
  }, [appearance.idleSleepSeconds]);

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
            : isHoveringIsland && !expanded
              ? "curious"
              : isSleepy && !expanded
                ? "sleepy"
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

  const stopAudioMeter = useCallback(() => {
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
  }, []);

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

      // Direct auto-typing into Word / active Windows app (only in Electron desktop build)
      const bridge = typeof window !== "undefined" ? window.avaflowDesktop : undefined;
      if ((appearance.autoTypeEnabled ?? true) && bridge?.typeTextIntoActiveApp) {
        bridge
          .typeTextIntoActiveApp(clean, {
            restoreClipboard: appearance.autoTypeRestoreClipboard ?? true,
            trailingSpace: appearance.autoTypeTrailingSpace ?? true,
          })
          .then((res) => {
            if (res?.ok) {
              notify("متن در برنامه فعال تایپ شد");
            } else if (res?.error) {
              notify(res.error);
            }
          })
          .catch(() => {});
      } else if (engineConfig.autoCopyToClipboard) {
        navigator.clipboard.writeText(clean).catch(() => {});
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
        setErrorMessage(msg);
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 3200);
        setActiveTab("studio");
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
        playSound("click", soundSettings);
        setInterimText("");
        setRecordingSeconds(0);
      } else {
        playSound("stop", soundSettings);
      }
    },
    [soundSettings, stopAudioMeter],
  );

  const startRecording = useCallback(async () => {
    if (isProcessing || isRecording) return;
    setErrorMessage(null);
    setShowQuickResult(false);
    setInterimText("");
    cancelledRef.current = false;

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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
        setRecordingSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 250);

      setIsRecording(true);
      playEmotionSound("listening", soundSettings);

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      let liveFinalText = "";
      if (SpeechCtor && engineConfig.activeEngine === "browser-live") {
        const rec = new SpeechCtor();
        rec.lang = engineConfig.language === "en-US" ? "en-US" : "fa-IR";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const phrase = event.results[i][0]?.transcript || "";
            if (event.results[i].isFinal) {
              liveFinalText += `${phrase} `;
            } else {
              interim += phrase;
            }
          }
          setInterimText(cleanTranscriptText(`${liveFinalText}${interim}`));
        };
        rec.onerror = () => {};
        rec.start();
        speechRecRef.current = rec;
      }

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        stopAudioMeter();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (cancelledRef.current) {
          audioChunksRef.current = [];
          return;
        }

        if (engineConfig.activeEngine === "browser-live") {
          const finalOut = (liveFinalText || interimText).trim();
          await saveTranscript(finalOut, durationSec, 0, "browser-live", "web-speech", "live");
          setInterimText("");
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        audioChunksRef.current = [];
        await transcribeBlob(blob, durationSec, "mic");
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
    engineConfig.activeEngine,
    engineConfig.language,
    flashEmotion,
    interimText,
    isProcessing,
    isRecording,
    saveTranscript,
    soundSettings,
    stopAudioMeter,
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

  // Sync Game Mode / App Exclusion rules to Electron main process
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.setRulesConfig) return;
    bridge
      .setRulesConfig({
        excludedApps: appearance.excludedApps ?? [],
        manualPaused: Boolean(appearance.islandPaused),
      })
      .catch(() => {});
  }, [appearance.excludedApps, appearance.islandPaused]);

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
        notify(`آیسلند به‌دلیل اجرای ${status.hiddenByApp} مخفی شد`);
      }
    });
  }, [notify]);

  // Keep transparent overlay click-through except when interacting with Island
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge) return;
    if (expanded || isHoveringIsland || isRecording || isProcessing || showQuickResult || dragActive) {
      bridge.setIgnoreMouseEvents(false);
    } else {
      bridge.setIgnoreMouseEvents(true);
    }
  }, [expanded, isHoveringIsland, isRecording, isProcessing, showQuickResult, dragActive]);

  // Extra safety: never leave overlay click-blocking or drag backdrop stuck on blur/dragend/unmount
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
      window.avaflowDesktop?.setIgnoreMouseEvents(true);
    };
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (isRecording || isProcessing) return;
      if (file.size > 26 * 1024 * 1024) {
        setErrorMessage("حجم فایل صوتی باید کمتر از ۲۶ مگابایت باشد.");
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 2800);
        setExpanded(true);
        setActiveTab("studio");
        return;
      }
      playSound("start", soundSettings);
      await transcribeBlob(file, 0, "file", file.name);
    },
    [flashEmotion, isProcessing, isRecording, soundSettings, transcribeBlob],
  );

  const handleTransform = useCallback(
    async (task: TransformTask, targetLang?: string) => {
      if (!currentText.trim() || isTransforming) return;
      setIsTransforming(true);
      setErrorMessage(null);
      playEmotionSound("thinking", soundSettings);
      try {
        const res = await fetch("/api/transform", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: currentText,
            task,
            targetLang,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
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
        setErrorMessage(err instanceof Error ? err.message : "خطا در ویرایش متن.");
        playEmotionSound("error", soundSettings);
        flashEmotion("error", 2600);
      } finally {
        setIsTransforming(false);
      }
    },
    [currentText, flashEmotion, isTransforming, recordUsage, soundSettings],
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
      setErrorMessage(err instanceof Error ? err.message : "خطا در پخش صوتی.");
      playEmotionSound("error", soundSettings);
      flashEmotion("error", 2400);
    }
  }, [currentText, engineConfig, flashEmotion, isSpeaking, recordUsage, soundSettings]);

  const handlePreviewEmotion = useCallback(
    (emo: FaceEmotion) => {
      playEmotionSound(emo, soundSettings, true);
      setOverrideEmotion(emo === "idle" ? null : emo);
      if (emo !== "idle") {
        flashEmotion(emo, 2800);
      }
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
      className={`relative min-h-screen w-full transition-colors duration-500 ${
        isDark ? "text-zinc-100" : "text-zinc-900"
      }`}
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
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac"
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
        onTogglePin={() => setPinned((p) => !p)}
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
      />

      {/* Minimal serene desktop showcase (hidden when running as native transparent Windows app) */}
      {!isDesktopOverlay && (
      <main
        className={`relative z-20 min-h-screen flex flex-col items-center justify-center px-6 pt-24 pb-12 text-center transition-opacity duration-300 ${
          expanded ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="w-full max-w-3xl space-y-8">
          <div className="space-y-3">
            <h1
              className={`text-3xl sm:text-5xl font-semibold tracking-tight ${
                isDark ? "text-zinc-100" : "text-zinc-900"
              }`}
              style={{ textWrap: "balance" }}
            >
              آوا آیسلند
            </h1>
            <p
              className={`mx-auto max-w-xl text-sm sm:text-base leading-relaxed ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              تبدیل صوت به متن داخل یک داینامیک آیسلند زنده با ۱۸ حالت چهره بامزه، ۱۴ تم فصلی، تایپ مستقیم در Word و نصاب دسکتاپ ویندوز (.EXE).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("engine");
                  setExpanded(true);
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-colors cursor-pointer ${
                  isDark
                    ? "bg-white/[0.04] border-white/[0.1] text-zinc-200 hover:bg-white/[0.08]"
                    : "bg-white/90 border-zinc-300 text-zinc-800 hover:bg-white"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeBadgeDotHex, boxShadow: `0 0 8px ${activeBadgeDotHex}` }}
                />
                <span className="font-medium">موتور فعال: {activeEngineBadge.shortLabel}</span>
                <span className="opacity-60" aria-hidden="true">·</span>
                <span className="font-mono opacity-80" dir="ltr">
                  {activeEngineBadge.detailLabel}
                </span>
              </button>
              <span
                className={`rounded-full border px-2.5 py-1 ${
                  isDark
                    ? "bg-white/[0.03] border-white/[0.08] text-zinc-300"
                    : "bg-white/80 border-zinc-200 text-zinc-700"
                }`}
              >
                زبان: {engineConfig.language === "en-US" ? "English" : "فارسی"}
              </span>
              {appearance.islandPaused && (
                <button
                  type="button"
                  onClick={() => handleAppearanceChange({ islandPaused: false })}
                  className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-amber-200 cursor-pointer"
                >
                  حالت بازی روشن (برای نمایش کلیک کنید)
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleRecord}
              className={`capsule-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap shadow-sm ${
                isRecording
                  ? "bg-rose-500 text-white hover:bg-rose-400"
                  : isDark
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white"
                    : "bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{isRecording ? "توقف و تبدیل صوت" : "شروع ضبط صدا"}</span>
            </button>

            <button
              type="button"
              onClick={() => dropFileInputRef.current?.click()}
              className={`capsule-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium cursor-pointer whitespace-nowrap border ${
                isDark
                  ? "bg-white/[0.04] border-white/[0.1] text-zinc-200 hover:bg-white/[0.09]"
                  : "bg-white/90 border-zinc-300 text-zinc-800 hover:bg-white"
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>انتخاب فایل صوتی</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("windows");
                setExpanded(true);
              }}
              className={`capsule-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium cursor-pointer whitespace-nowrap border ${
                isDark
                  ? "bg-white/[0.04] border-white/[0.1] text-zinc-200 hover:bg-white/[0.09]"
                  : "bg-white/90 border-zinc-300 text-zinc-800 hover:bg-white"
              }`}
            >
              <Settings2 className="h-4 w-4" />
              <span>نصاب ویندوز (.EXE)</span>
            </button>
          </div>

          {/* Quick Capsule Material Finish Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-zinc-500 whitespace-nowrap">جنس بدنه:</span>
            <div
              className={`inline-flex items-center gap-1 rounded-full p-1 border ${
                isDark
                  ? "bg-white/[0.03] border-white/[0.08]"
                  : "bg-white/75 border-zinc-200"
              }`}
            >
              {(
                [
                  { id: "glass", label: "شیشه‌ای" },
                  { id: "matte", label: "مات" },
                  { id: "metallic", label: "فلزی" },
                  { id: "aurora-rim", label: "لبه شفق" },
                ] as const
              ).map((m) => {
                const active = (appearance.capsuleMaterial || "glass") === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleAppearanceChange({ capsuleMaterial: m.id })}
                    className={`capsule-btn rounded-full px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      active
                        ? isDark
                          ? "bg-zinc-100 text-zinc-950"
                          : "bg-zinc-900 text-white"
                        : isDark
                          ? "text-zinc-400 hover:text-zinc-100"
                          : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <span className="text-zinc-500 hidden sm:inline" aria-hidden="true">·</span>
            <span className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
              میانبر:{" "}
              <span dir="ltr" className="font-mono tabular-nums">
                {appearance.hotkeyLabel}
              </span>
            </span>
          </div>

          {/* Visual Miniature-Capsule Seasonal Themes Grid */}
          <div className="space-y-3 pt-1">
            <div className={`text-xs ${isDark ? "text-zinc-500" : "text-zinc-500"}`}>
              تم‌های فصلی و مناسبتی · {currentTheme.name}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {THEME_LIST.map((t) => {
                const active = appearance.themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectQuickTheme(t.id)}
                    className={`theme-swatch-card flex flex-col items-center gap-1.5 rounded-2xl px-2 py-2.5 border cursor-pointer ${
                      active
                        ? isDark
                          ? "bg-white/[0.11] border-white/30 text-white"
                          : "bg-zinc-900 border-zinc-900 text-white"
                        : isDark
                          ? "bg-white/[0.025] border-white/[0.07] text-zinc-300 hover:bg-white/[0.07]"
                          : "bg-white/80 border-zinc-200/90 text-zinc-700 hover:bg-white"
                    }`}
                  >
                    <div
                      className="flex h-6 w-full max-w-[78px] items-center justify-center gap-1.5 rounded-full border border-white/10"
                      style={{
                        backgroundColor: t.islandBg,
                        boxShadow: active ? `0 0 14px -3px ${t.islandTopGlow}` : "none",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: t.accentHex }}
                      />
                      <span
                        className="h-0.5 w-2.5 rounded-full opacity-80"
                        style={{ backgroundColor: t.accentSecondary }}
                      />
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: t.accentHex }}
                      />
                    </div>
                    <span className="text-[11px] font-medium truncate w-full text-center">
                      {t.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean Unboxed Emotion Showcase Strip */}
          <div className={`space-y-2.5 pt-2 border-t ${isDark ? "border-white/[0.07]" : "border-zinc-300/60"}`}>
            <div className={`text-xs ${isDark ? "text-zinc-500" : "text-zinc-500"}`}>
              حالات چهره و صدای اختصاصی هر احساس
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1">
              {EMOTION_LABELS.map((em) => {
                const active = effectiveEmotion === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => handlePreviewEmotion(em.id)}
                    className={`capsule-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap ${
                      active
                        ? isDark
                          ? "bg-white/[0.12] text-white font-medium"
                          : "bg-zinc-900 text-white font-medium"
                        : isDark
                          ? "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]"
                          : "text-zinc-600 hover:text-zinc-900 hover:bg-white/75"
                    }`}
                  >
                    {active && (
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: LED_PALETTES[appearance.ledColor].primary,
                          boxShadow: `0 0 8px ${LED_PALETTES[appearance.ledColor].primary}`,
                        }}
                      />
                    )}
                    <span>{em.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
      )}

      {/* Quiet corner theme switch (hidden in transparent desktop app mode) */}
      {!isDesktopOverlay && (
      <button
        type="button"
        onClick={() => handleAppearanceChange({ desktopTheme: isDark ? "light" : "dark" })}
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
            <div className="text-xs text-zinc-400">پشتیبانی از MP3، WAV، M4A، OGG، WEBM و FLAC</div>
          </div>
        </div>
      )}
    </div>
  );
}
