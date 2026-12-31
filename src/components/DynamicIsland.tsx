import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Command,
  Copy,
  Cpu,
  CreditCard,
  GripVertical,
  History,
  Leaf,
  Mic,
  MonitorDown,
  Palette,
  Pin,
  Send,
  Settings2,
  ShieldCheck,
  Square,
  Upload,
  User,
  Wrench,
  X,
} from "lucide-react";
import { SEASONAL_THEMES, THEME_LIST } from "../data/themes";
import {
  EMOTION_LABELS,
  EYE_STYLE_LIST,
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
  type TokenUsageStats,
  type TranscriptEntry,
  type TransformTask,
} from "../types/app";
import { copyToClipboard } from "../utils/clipboard";
import { getActiveEngineBadge } from "../utils/customProvider";
import { AudioVisualizer } from "./AudioVisualizer";
import type { CommandItem } from "./CommandPalette";
import { IslandAuraCanvas } from "./IslandAuraCanvas";
import { IslandFace } from "./IslandFace";
import { SeasonalOrnament } from "./SeasonalOrnament";
import { useAuth } from "../contexts/AuthContext";

const CommandPalette = lazy(() =>
  import("./CommandPalette").then((m) => ({ default: m.CommandPalette })),
);
const AccountTab = lazy(() =>
  import("./tabs/AccountTab").then((m) => ({ default: m.AccountTab })),
);
const AdminTab = lazy(() =>
  import("./tabs/AdminTab").then((m) => ({ default: m.AdminTab })),
);
const AppearanceTab = lazy(() =>
  import("./tabs/AppearanceTab").then((m) => ({ default: m.AppearanceTab })),
);
const PricingTab = lazy(() =>
  import("./tabs/PricingTab").then((m) => ({ default: m.PricingTab })),
);
const EngineTab = lazy(() =>
  import("./tabs/EngineTab").then((m) => ({ default: m.EngineTab })),
);
const HistoryTab = lazy(() =>
  import("./tabs/HistoryTab").then((m) => ({ default: m.HistoryTab })),
);
const InfoTab = lazy(() =>
  import("./tabs/InfoTab").then((m) => ({ default: m.InfoTab })),
);
const ModelsTab = lazy(() =>
  import("./tabs/ModelsTab").then((m) => ({ default: m.ModelsTab })),
);
const StudioTab = lazy(() =>
  import("./tabs/StudioTab").then((m) => ({ default: m.StudioTab })),
);
const ToolsTab = lazy(() =>
  import("./tabs/ToolsTab").then((m) => ({ default: m.ToolsTab })),
);
const WindowsTab = lazy(() =>
  import("./tabs/WindowsTab").then((m) => ({ default: m.WindowsTab })),
);

function TabChunkFallback({ isLightPill }: { isLightPill: boolean }) {
  return (
    <div
      className={`flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed ${
        isLightPill
          ? "border-zinc-900/12 text-zinc-500"
          : "border-white/[0.08] text-zinc-400"
      }`}
    >
      <div className="flex items-center gap-2 text-xs">
        <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
        <span>در حال بارگذاری بخش...</span>
      </div>
    </div>
  );
}

interface DynamicIslandProps {
  expanded: boolean;
  onSetExpanded: (open: boolean) => void;
  pinned: boolean;
  onTogglePin: () => void;
  activeTab: IslandTab;
  onTabChange: (tab: IslandTab) => void;
  emotion: FaceEmotion;
  onBoopFace: () => void;
  audioLevel: number;
  frequencyBins: number[];
  isRecording: boolean;
  isProcessing: boolean;
  processingLabel: string;
  recordingSeconds: number;
  currentText: string;
  onTextChange: (next: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  interimText: string;
  lastDurationSec: number;
  lastLatencyMs: number;
  errorMessage: string | null;
  showQuickResult: boolean;
  onDismissQuickResult: () => void;
  appearance: AppearanceConfig;
  onAppearanceChange: (patch: Partial<AppearanceConfig>) => void;
  onSelectTheme: (themeId: SeasonalThemeId) => void;
  previewEmotion: FaceEmotion;
  onPreviewEmotion: (emotion: FaceEmotion) => void;
  onTestSoundPack: (pack: SoundPackId) => void;
  engineConfig: EngineConfig;
  onEngineConfigChange: (patch: Partial<EngineConfig>) => void;
  cloudAvailable: boolean | null;
  hardware: HardwareProfile;
  onRescanHardware: () => void;
  probes: LocalServerProbe[];
  isProbing: boolean;
  onProbeServers: () => void;
  registeredModels: RegisteredLocalModel[];
  onAddRegisteredModel: (m: RegisteredLocalModel) => void;
  onRemoveRegisteredModel: (id: string) => void;
  onActivateLocalServer: (url: string, modelId?: string) => void;
  history: TranscriptEntry[];
  onLoadHistoryEntry: (entry: TranscriptEntry) => void;
  onTogglePinHistory: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onImportHistory: (entries: TranscriptEntry[]) => void;
  onToggleRecord: () => void;
  onCancelRecord: () => void;
  onUploadFile: (file: File) => void;
  onTransform: (task: TransformTask, targetLang?: string) => Promise<void>;
  isTransforming: boolean;
  onReadAloud: () => Promise<void>;
  onStopSpeaking: () => void;
  isSpeaking: boolean;
  onHoverChange: (hovering: boolean) => void;
  freeChecks: FreeEndpointCheck[];
  isCheckingFree: boolean;
  onCheckFreeEndpoints: () => void;
  usageStats: TokenUsageStats;
  onResetUsage: () => void;
  toastMessage: string | null;
  onNotify: (msg: string) => void;
  paletteOpen: boolean;
  onSetPaletteOpen: (open: boolean) => void;
  focusRemainingSec: number;
  focusRunning: boolean;
  focusTotalSec: number;
  onStartFocus: (minutes: number) => void;
  onToggleFocusPause: () => void;
  onResetFocus: () => void;
  onOpenOnboarding: () => void;
  onSyncAccount?: () => Promise<void>;
  isDesktopOverlay?: boolean;
  onboardingOpen?: boolean;
}

const TABS: { id: IslandTab; label: string; icon: typeof Mic }[] = [
  { id: "studio", label: "استودیو صوت", icon: Mic },
  { id: "tools", label: "پالایش متن", icon: Wrench },
  { id: "history", label: "تاریخچه", icon: History },
  { id: "appearance", label: "ظاهر و چشم", icon: Palette },
  { id: "engine", label: "موتور و API", icon: Settings2 },
  { id: "models", label: "مدل لوکال", icon: Cpu },
  { id: "windows", label: "ویندوز و رفتار", icon: MonitorDown },
  { id: "account", label: "حساب کاربری", icon: User },
  { id: "pricing", label: "طرح و ارتقا", icon: CreditCard },
  { id: "admin", label: "مدیریت", icon: ShieldCheck },
  { id: "info", label: "اطلاعات", icon: ShieldCheck },
];

const NAV_GROUPS: {
  id: string;
  label: string;
  items: { id: IslandTab; matchIds: IslandTab[]; label: string; icon: typeof Mic }[];
}[] = [
  {
    id: "daily",
    label: "نوشتار و صدا",
    items: [
      { id: "studio", matchIds: ["studio"], label: "استودیو صوت", icon: Mic },
      { id: "tools", matchIds: ["tools"], label: "پالایش متن", icon: Wrench },
      { id: "history", matchIds: ["history"], label: "تاریخچه", icon: History },
    ],
  },
  {
    id: "look",
    label: "ظاهر",
    items: [
      { id: "appearance", matchIds: ["appearance"], label: "ظاهر و چشم", icon: Palette },
    ],
  },
  {
    id: "system",
    label: "سیستم",
    items: [
      { id: "engine", matchIds: ["engine", "models"], label: "موتور و مدل", icon: Settings2 },
      { id: "windows", matchIds: ["windows", "info"], label: "ویندوز و حریم", icon: MonitorDown },
      { id: "account", matchIds: ["account", "admin"], label: "حساب کاربری", icon: User },
      { id: "pricing", matchIds: ["pricing"], label: "طرح و ارتقا", icon: CreditCard },
    ],
  },
];

export function DynamicIsland(props: DynamicIslandProps) {
  const {
    expanded,
    onSetExpanded,
    pinned,
    onTogglePin,
    activeTab,
    onTabChange,
    emotion,
    onBoopFace,
    audioLevel,
    frequencyBins,
    isRecording,
    isProcessing,
    processingLabel,
    recordingSeconds,
    currentText,
    showQuickResult,
    onDismissQuickResult,
    appearance,
    onToggleRecord,
    onCancelRecord,
    onUploadFile,
    onHoverChange,
    isDesktopOverlay = false,
    onboardingOpen = false,
  } = props;

  const { serverQuota } = useAuth();
  const isVerifiedAdmin = Boolean(serverQuota?.isAdmin);

  const [hovered, setHovered] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [dwellActive, setDwellActive] = useState(false);
  const [quickCopied, setQuickCopied] = useState(false);
  const [draggingTop, setDraggingTop] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [peekEmotion, setPeekEmotion] = useState<FaceEmotion>("curious");
  const [clockText, setClockText] = useState("");
  const [engineSubTab, setEngineSubTab] = useState<"stt" | "tts" | "free">("stt");
  const leaveTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const quickFileRef = useRef<HTMLInputElement | null>(null);
  const dragStartRef = useRef<{ clientX: number; startPct: number } | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const islandShellRef = useRef<HTMLDivElement | null>(null);
  const sensorRef = useRef<HTMLDivElement | null>(null);
  const onHoverChangeRef = useRef(onHoverChange);
  onHoverChangeRef.current = onHoverChange;

  const theme = SEASONAL_THEMES[appearance.themeId] || SEASONAL_THEMES.obsidian;
  const isLightPill = Boolean(theme.isLight);
  const accent = isLightPill
    ? theme.inkHex || "#18181B"
    : LED_PALETTES[appearance.ledColor]?.primary || theme.accentHex;
  const scaleFactor =
    appearance.scale === "compact" ? 0.92 : appearance.scale === "large" ? 1.12 : 1;

  const isRetractable =
    (appearance.autoHideTop || (isDesktopOverlay && !pinned)) &&
    !expanded &&
    !pinned &&
    !isRecording &&
    !isProcessing &&
    !showQuickResult &&
    !(props.focusRunning && props.focusRemainingSec > 0);
  const isTucked = isRetractable && !revealed && !peeking;
  const cursorInsideRef = useRef(false);
  const autoCollapseTimerRef = useRef<number | null>(null);

  // Build quick Ctrl+K command palette items
  const commandItems = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: "cmd-record",
        group: "اقدام",
        label: isRecording ? "توقف ضبط صدا" : "شروع ضبط صدا",
        hint: "Ctrl+Space",
        keywords: "record mic ضبط صدا",
        onRun: onToggleRecord,
      },
      {
        id: "cmd-upload",
        group: "اقدام",
        label: "بارگذاری فایل صوتی",
        keywords: "upload file audio فایل",
        onRun: () => quickFileRef.current?.click(),
      },
      {
        id: "cmd-eco",
        group: "بهینه‌سازی",
        label: appearance.ecoMode ? "خاموش کردن حالت کم‌مصرف (Eco)" : "روشن کردن حالت کم‌مصرف (Eco)",
        keywords: "eco cpu battery کم مصرف بهینه",
        onRun: () => {
          const next = !appearance.ecoMode;
          props.onAppearanceChange({ ecoMode: next });
          props.onNotify(next ? "حالت کم‌مصرف فعال شد" : "حالت کم‌مصرف غیرفعال شد");
        },
      },
      {
        id: "cmd-autohide",
        group: "رفتار",
        label: appearance.autoHideTop ? "غیرفعال کردن جمع‌شدن خودکار بالا" : "فعال کردن جمع‌شدن خودکار بالا",
        keywords: "hide top auto جمع شدن بالا",
        onRun: () => props.onAppearanceChange({ autoHideTop: !appearance.autoHideTop }),
      },
      {
        id: "cmd-calendar-sync",
        group: "ظاهر",
        label: appearance.autoCalendarTheme
          ? "خاموش کردن هماهنگی با تقویم شمسی"
          : "روشن کردن هماهنگی خودکار با تقویم شمسی",
        keywords: "calendar jalali شمسی تقویم فصل نوروز یلدا",
        onRun: () => props.onAppearanceChange({ autoCalendarTheme: !appearance.autoCalendarTheme }),
      },
      {
        id: "cmd-onboarding",
        group: "راهنما",
        label: "باز کردن راهنمای راه‌اندازی اولیه (۳ مرحله)",
        keywords: "onboarding setup wizard راهنما راه اندازی",
        onRun: () => props.onOpenOnboarding(),
      },
      {
        id: "cmd-focus-25",
        group: "تایمر",
        label: "شروع تایمر تمرکز ۲۵ دقیقه‌ای",
        keywords: "focus pomodoro timer تایمر تمرکز",
        onRun: () => {
          props.onStartFocus(25);
          props.onNotify("تایمر تمرکز ۲۵ دقیقه‌ای شروع شد");
        },
      },
      {
        id: "cmd-focus-5",
        group: "تایمر",
        label: "استراحت کوتاه ۵ دقیقه‌ای",
        keywords: "break timer استراحت",
        onRun: () => {
          props.onStartFocus(5);
          props.onNotify("تایمر استراحت ۵ دقیقه‌ای شروع شد");
        },
      },
      {
        id: "cmd-cycle-eyes",
        group: "ظاهر",
        label: "تغییر سبک چشم (بعدی)",
        keywords: "eye style چشم چهره",
        onRun: () => {
          const curIdx = EYE_STYLE_LIST.findIndex(
            (e) =>
              e.id ===
              (appearance.eyeStyle === "pixel"
                ? "pixel"
                : appearance.eyeStyle === "clock"
                  ? "clock"
                  : "dots"),
          );
          const next = EYE_STYLE_LIST[(curIdx + 1) % EYE_STYLE_LIST.length];
          props.onAppearanceChange({ eyeStyle: next.id });
          props.onNotify(`سبک چشم «${next.label}» فعال شد`);
        },
      },
      {
        id: "cmd-toggle-clock",
        group: "ظاهر",
        label: appearance.eyeStyle === "clock" ? "بازگشت به چهره زنده" : "حالت ساعت دیجیتال",
        keywords: "clock time ساعت زمان",
        onRun: () => {
          const next = appearance.eyeStyle === "clock" ? "dots" : "clock";
          props.onAppearanceChange({ eyeStyle: next });
          props.onNotify(next === "clock" ? "نمایش ساعت فعال شد" : "چهره زنده فعال شد");
        },
      },
      ...TABS.filter((t) => t.id !== "admin" || isVerifiedAdmin).map((t) => ({
        id: `tab-${t.id}`,
        group: "بخش",
        label: `رفتن به «${t.label}»`,
        keywords: t.id,
        onRun: () => {
          onTabChange(t.id);
          onSetExpanded(true);
        },
      })),
      ...THEME_LIST.map((t) => ({
        id: `theme-${t.id}`,
        group: "تم",
        label: t.name,
        keywords: `theme ${t.id} تم`,
        onRun: () => {
          props.onSelectTheme(t.id);
          props.onNotify(`تم «${t.name}» فعال شد`);
        },
      })),
      ...EMOTION_LABELS.map((em) => ({
        id: `emo-${em.id}`,
        group: "چهره",
        label: `حالت ${em.label}`,
        keywords: `face emotion ${em.id} چهره`,
        onRun: () => props.onPreviewEmotion(em.id),
      })),
    ];
    return base;
  }, [appearance.autoHideTop, appearance.ecoMode, appearance.eyeStyle, isRecording, isVerifiedAdmin, onSetExpanded, onTabChange, onToggleRecord, props]);

  // Autonomous cute peek-down when tucked at the top edge and idle
  useEffect(() => {
    if (!isRetractable || !appearance.idlePeekEnabled || hovered || revealed) {
      setPeeking(false);
      return;
    }

    const peekEmotions: FaceEmotion[] = [
      "wink",
      "curious",
      "happy",
      "shy",
      "love",
      "proud",
      "silly",
      "starry",
      "laugh",
      "pout",
    ];
    let hideTimer: number | null = null;
    let nextTimer: number | null = null;

    const scheduleNext = (delayMs: number) => {
      nextTimer = window.setTimeout(() => {
        if (document.hidden) {
          scheduleNext(14000);
          return;
        }
        setPeekEmotion(peekEmotions[Math.floor(Math.random() * peekEmotions.length)]);
        setPeeking(true);
        hideTimer = window.setTimeout(() => {
          setPeeking(false);
          scheduleNext(18000 + Math.random() * 14000);
        }, 3400);
      }, delayMs);
    };

    scheduleNext(12000 + Math.random() * 10000);

    return () => {
      if (nextTimer) window.clearTimeout(nextTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, [isRetractable, appearance.idlePeekEnabled, hovered, revealed]);

  const clearTimers = () => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (autoCollapseTimerRef.current) {
      window.clearTimeout(autoCollapseTimerRef.current);
      autoCollapseTimerRef.current = null;
    }
  };

  const forceReleaseHover = () => {
    clearTimers();
    cursorInsideRef.current = false;
    setDwellActive(false);
    setHovered(false);
    setRevealed(false);
    onHoverChangeRef.current(false);
  };

  // Close palette whenever island collapses or tucks away
  useEffect(() => {
    if (isTucked && props.paletteOpen) {
      props.onSetPaletteOpen(false);
    }
  }, [isTucked, props.paletteOpen, props.onSetPaletteOpen]);

  // Immediately clear hover & click-capture when the capsule tucks back up
  useEffect(() => {
    if (!isTucked) return;
    setDwellActive(false);
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    const overSensor = sensorRef.current?.matches(":hover") ?? false;
    if (!overSensor) {
      if (leaveTimerRef.current) {
        window.clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = null;
      }
      setHovered(false);
      onHoverChangeRef.current(false);
    }
  }, [isTucked]);

  // Global watchdog: guarantees click-through can NEVER get stuck if CSS transform moves
  // the capsule away from the cursor, an element turns pointer-events-none, or Alt+Tab fires
  useEffect(() => {
    if (!hovered && !revealed && !draggingTop && !dwellActive) return;

    const isInsideRect = (el: HTMLElement | null, x: number, y: number, pad: number) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (draggingTop || expanded) return;
      const x = e.clientX;
      const y = e.clientY;
      const insideCapsule = !isTucked && isInsideRect(islandShellRef.current, x, y, 12);
      const insideSensor = isRetractable && isTucked && isInsideRect(sensorRef.current, x, y, 8);
      if (insideCapsule || insideSensor) {
        if (leaveTimerRef.current) {
          window.clearTimeout(leaveTimerRef.current);
          leaveTimerRef.current = null;
        }
        onHoverChangeRef.current(true);
        return;
      }
      // Pointer is outside: release click-through IMMEDIATELY so desktop/page clicks NEVER block,
      // while keeping the revealed Dynamic Island warmly open for hoverCloseDelayMs!
      onHoverChangeRef.current(false);
      if (isTucked) {
        forceReleaseHover();
      } else if (!leaveTimerRef.current) {
        const closeDelay = Math.max(300, appearance.hoverCloseDelayMs ?? 2600);
        leaveTimerRef.current = window.setTimeout(() => {
          setHovered(false);
          setRevealed(false);
          setDwellActive(false);
          onHoverChangeRef.current(false);
          leaveTimerRef.current = null;
        }, closeDelay);
      }
    };

    const onPointerUp = () => {
      if (dragStartRef.current) {
        dragStartRef.current = null;
        setDraggingTop(false);
      }
    };

    const onWindowBlur = () => {
      dragStartRef.current = null;
      setDraggingTop(false);
      onHoverChangeRef.current(false);
      if (!expanded && !leaveTimerRef.current) {
        const closeDelay = Math.max(300, appearance.hoverCloseDelayMs ?? 2600);
        leaveTimerRef.current = window.setTimeout(() => {
          setHovered(false);
          setRevealed(false);
          setDwellActive(false);
          leaveTimerRef.current = null;
        }, closeDelay);
      }
    };

    const onDocLeave = () => {
      if (!expanded && !draggingTop) {
        onHoverChangeRef.current(false);
        if (isTucked) {
          forceReleaseHover();
        } else if (!leaveTimerRef.current) {
          const closeDelay = Math.max(300, appearance.hoverCloseDelayMs ?? 2600);
          leaveTimerRef.current = window.setTimeout(() => {
            setHovered(false);
            setRevealed(false);
            setDwellActive(false);
            leaveTimerRef.current = null;
          }, closeDelay);
        }
      }
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onDocLeave);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onDocLeave);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [hovered, revealed, draggingTop, dwellActive, expanded, isTucked, isRetractable, appearance.hoverCloseDelayMs]);

  // Listen to native Windows top-edge hover, cursor-outside, & tray restore events from Electron main process
  useEffect(() => {
    const bridge = window.avaflowDesktop;
    if (!bridge) return;
    const revealNow = () => {
      clearTimers();
      setDwellActive(false);
      setRevealed(true);
      setHovered(true);
      onHoverChangeRef.current(true);
    };
    const handleCursorOutside = (outside: boolean) => {
      cursorInsideRef.current = !outside;
      if (outside) {
        onHoverChangeRef.current(false);
      }
    };
    const offHover = bridge.onTopEdgeHover?.(revealNow);
    const offShow = bridge.onShowIsland?.(revealNow);
    const offOutside = bridge.onCursorOutside?.(handleCursorOutside);
    return () => {
      offHover?.();
      offShow?.();
      offOutside?.();
    };
  }, []);

  // Auto-collapse expanded panel & tuck back up when unpinned and cursor is not hovering (never gets stuck open!)
  useEffect(() => {
    if (autoCollapseTimerRef.current) {
      window.clearTimeout(autoCollapseTimerRef.current);
      autoCollapseTimerRef.current = null;
    }
    const shouldAutoCollapse =
      !pinned &&
      (appearance.autoHideTop || isDesktopOverlay) &&
      !isRecording &&
      !isProcessing &&
      !draggingTop &&
      !props.paletteOpen;

    if (!shouldAutoCollapse) return;

    const isFocusedInput = () => {
      const tag = document.activeElement?.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const delayMs = Math.max(800, appearance.hoverCloseDelayMs ?? 2600);

    // If panel is expanded or revealed and user isn't hovering over it, collapse & tuck cleanly
    if (!hovered && !cursorInsideRef.current && (expanded || revealed || !isTucked)) {
      if (expanded && isFocusedInput()) return;
      autoCollapseTimerRef.current = window.setTimeout(() => {
        autoCollapseTimerRef.current = null;
        if (cursorInsideRef.current) return;
        if (expanded && isFocusedInput()) return;
        if (expanded) {
          onSetExpanded(false);
        }
        setHovered(false);
        setRevealed(false);
        setDwellActive(false);
        onHoverChangeRef.current(false);
      }, delayMs);
    }

    return () => {
      if (autoCollapseTimerRef.current) {
        window.clearTimeout(autoCollapseTimerRef.current);
        autoCollapseTimerRef.current = null;
      }
    };
  }, [
    pinned,
    appearance.autoHideTop,
    appearance.hoverCloseDelayMs,
    isDesktopOverlay,
    isRecording,
    isProcessing,
    draggingTop,
    props.paletteOpen,
    hovered,
    expanded,
    revealed,
    isTucked,
    onSetExpanded,
  ]);

  // Live compact Persian clock rendered only while expanded (zero idle wakeups)
  useEffect(() => {
    if (!expanded) return;
    const updateClock = () => {
      try {
        setClockText(
          new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(
            new Date(),
          ),
        );
      } catch {
        setClockText("");
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 30000);
    return () => window.clearInterval(id);
  }, [expanded]);

  const handleMouseEnter = () => {
    cursorInsideRef.current = true;
    clearTimers();
    setHovered(true);
    onHoverChangeRef.current(true);

    if ((appearance.autoHideTop || (isDesktopOverlay && !pinned)) && !revealed && !expanded) {
      const delay = Math.max(0, appearance.hoverOpenDelayMs ?? 350);
      if (delay === 0) {
        setRevealed(true);
        setDwellActive(false);
      } else {
        setDwellActive(true);
        openTimerRef.current = window.setTimeout(() => {
          setRevealed(true);
          setDwellActive(false);
          openTimerRef.current = null;
        }, delay);
      }
    }
  };

  const handleMouseLeave = () => {
    cursorInsideRef.current = false;
    setDwellActive(false);
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    // Always free clicks immediately on pointer exit so page/desktop stays responsive
    onHoverChangeRef.current(false);
    const closeDelay = Math.max(300, appearance.hoverCloseDelayMs ?? 2600);
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      setRevealed(false);
      onHoverChangeRef.current(false);
      leaveTimerRef.current = null;
    }, closeDelay);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleQuickCopy = async () => {
    if (!currentText.trim()) return;
    const ok = await copyToClipboard(currentText);
    if (ok) {
      setQuickCopied(true);
      props.onNotify("متن در کلیپ‌بورد کپی شد");
      window.setTimeout(() => setQuickCopied(false), 1500);
    } else {
      props.onNotify("کپی خودکار انجام نشد؛ پنجره را باز کنید و Ctrl+C بزنید");
    }
  };

  const handleQuickInject = async () => {
    if (!currentText.trim()) return;
    const bridge = window.avaflowDesktop;
    if (!bridge?.typeTextIntoActiveApp) {
      await handleQuickCopy();
      return;
    }
    const res = await bridge.typeTextIntoActiveApp(currentText, {
      restoreClipboard: appearance.autoTypeRestoreClipboard ?? true,
      trailingSpace: appearance.autoTypeTrailingSpace ?? true,
    });
    if (res?.ok) {
      const target = res.targetProcess || res.targetTitle || "";
      props.onNotify(target ? `متن در «${target}» تزریق شد` : "متن در برنامه فعال تزریق شد");
    } else {
      props.onNotify(res?.error || "متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید)");
    }
  };

  const handleDragPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (appearance.position === "bottom-center") return;
    e.preventDefault();
    e.stopPropagation();
    const startPct =
      typeof appearance.topXPercent === "number"
        ? appearance.topXPercent
        : appearance.position === "top-left"
          ? 12
          : appearance.position === "top-right"
            ? 88
            : 50;
    dragStartRef.current = { clientX: isDesktopOverlay ? e.screenX : e.clientX, startPct };
    setDraggingTop(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragStartRef.current) return;
    const curX = isDesktopOverlay ? e.screenX : e.clientX;
    if (dragRafRef.current !== null) return;
    dragRafRef.current = window.requestAnimationFrame(() => {
      dragRafRef.current = null;
      if (!dragStartRef.current) return;
      const dx = curX - dragStartRef.current.clientX;
      const vw = Math.max(
        isDesktopOverlay ? (window.screen?.availWidth || window.innerWidth) : window.innerWidth,
        320,
      );
      let nextPct = dragStartRef.current.startPct + (dx / vw) * 100;
      // Soft magnetic snap to center / edges
      if (Math.abs(nextPct - 50) < 3) nextPct = 50;
      else if (nextPct < 10) nextPct = 8;
      else if (nextPct > 90) nextPct = 92;
      const clamped = Math.max(6, Math.min(94, Math.round(nextPct)));
      const inferredPos =
        clamped <= 28 ? "top-left" : clamped >= 72 ? "top-right" : "top-center";
      props.onAppearanceChange({ topXPercent: clamped, position: inferredPos });
    });
  };

  const handleDragPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    if (!dragStartRef.current) return;
    dragStartRef.current = null;
    setDraggingTop(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const isTopBar = appearance.position !== "bottom-center";
  const resolvedTopPct =
    typeof appearance.topXPercent === "number"
      ? Math.max(6, Math.min(94, appearance.topXPercent))
      : appearance.position === "top-left"
        ? 12
        : appearance.position === "top-right"
          ? 88
          : 50;
  // Smooth horizontal offset using flex alignment fallback when expanded full width
  const topJustifyStyle: React.CSSProperties | undefined = isDesktopOverlay
    ? undefined
    : isTopBar
      ? {
          position: "fixed",
          top: 20,
          left: `${resolvedTopPct}%`,
          transform: `translateX(${-resolvedTopPct}%)`,
          maxWidth: "calc(100vw - 24px)",
          transition: draggingTop ? "none" : "left 180ms ease-out, transform 180ms ease-out",
        }
      : undefined;

  const positionClass = isDesktopOverlay
    ? isTopBar
      ? "items-start justify-center pt-2 px-3"
      : "items-end justify-center pb-2 px-3"
    : isTopBar
      ? "items-start justify-center"
      : "items-end justify-center pb-8 px-4";

  const isHoverPeek =
    !expanded &&
    !isRecording &&
    !isProcessing &&
    !showQuickResult &&
    hovered &&
    !isTucked &&
    appearance.hoverToExpand;
  const isCompactIdle =
    !expanded && !isRecording && !isProcessing && !showQuickResult && !isHoverPeek;

  // Sync tight native window size & position on Windows desktop (100% real mouse + touch, zero blocking overlay!)
  useEffect(() => {
    if (!isDesktopOverlay || onboardingOpen) return;
    const setMode = window.avaflowDesktop?.setWindowMode;
    if (!setMode) return;
    const mode = isTucked
      ? "tucked"
      : expanded
        ? "expanded"
        : isRecording
          ? "recording"
          : isProcessing
            ? "processing"
            : showQuickResult
              ? "quick-result"
              : isHoverPeek
                ? "hover"
                : "idle";
    setMode({
      mode,
      position: appearance.position,
      topXPercent: resolvedTopPct,
      scale: scaleFactor,
      hasToast: Boolean(props.toastMessage),
    });
  }, [
    isDesktopOverlay,
    onboardingOpen,
    isTucked,
    expanded,
    isRecording,
    isProcessing,
    showQuickResult,
    isHoverPeek,
    appearance.position,
    resolvedTopPct,
    scaleFactor,
    props.toastMessage,
  ]);

  // On desktop, when the centered onboarding wizard owns the tight window, hide the top capsule cleanly
  if (isDesktopOverlay && onboardingOpen) return null;

  const engineBadge = getActiveEngineBadge(props.engineConfig);
  const badgeDotColor =
    engineBadge.tone === "emerald"
      ? "#34d399"
      : engineBadge.tone === "sky"
        ? "#38bdf8"
        : engineBadge.tone === "amber"
          ? "#fbbf24"
          : "#a78bfa";

  const widthClass = expanded
    ? "w-full max-w-[920px] rounded-[28px]"
    : isRecording
      ? "w-full max-w-[440px] rounded-[34px]"
      : isProcessing
        ? "w-full max-w-[400px] rounded-[34px]"
        : showQuickResult
          ? "w-full max-w-[490px] rounded-[26px]"
          : isHoverPeek
            ? "w-full max-w-[430px] rounded-[30px]"
            : "w-[228px] rounded-[28px]";

  const hexAlpha = (hex: string, pct: number) => {
    const clean = hex.replace("#", "");
    const n = parseInt(clean, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${(pct / 100).toFixed(2)})`;
  };

  const shadowStyle =
    appearance.desktopTheme === "light"
      ? expanded
        ? `0 28px 72px -18px rgba(15, 23, 42, 0.34), 0 0 42px -14px ${theme.islandTopGlow}`
        : `0 18px 42px -12px rgba(15, 23, 42, 0.28), 0 0 32px -10px ${theme.islandTopGlow}`
      : expanded
        ? `0 30px 90px -20px rgba(0, 0, 0, 0.92), 0 0 60px -18px ${theme.islandTopGlow}`
        : isRecording
          ? `0 18px 50px -12px rgba(0, 0, 0, 0.9), 0 0 38px -10px ${LED_PALETTES[appearance.ledColor].glow}`
          : `0 18px 46px -14px rgba(0, 0, 0, 0.88), 0 0 28px -12px ${theme.islandTopGlow}`;

  const tuckTranslate =
    isTucked
      ? appearance.position === "bottom-center"
        ? "translateY(calc(100% + 18px))"
        : "translateY(calc(-100% - 14px))"
      : "translateY(0)";

  return (
    <div
      className={`fixed inset-x-0 z-40 flex pointer-events-none ${
        appearance.position === "bottom-center" ? "bottom-0" : "top-0"
      } ${positionClass}`}
    >
      {/* Completely invisible edge hover sensor zone — zero resting line/bar when tucked */}
      {isRetractable && isTucked && (
        <div
          ref={sensorRef}
          onPointerEnter={handleMouseEnter}
          onPointerLeave={handleMouseLeave}
          onClick={() => {
            clearTimers();
            setRevealed(true);
            setHovered(true);
            onHoverChangeRef.current(true);
            setDwellActive(false);
          }}
          aria-label="نوار باز کردن آوا فلو"
          style={
            !isDesktopOverlay && isTopBar
              ? {
                  left: `${resolvedTopPct}%`,
                  transform: `translateX(${-resolvedTopPct}%)`,
                }
              : undefined
          }
          className={`pointer-events-auto fixed z-50 bg-transparent border-0 shadow-none cursor-pointer ${
            isDesktopOverlay
              ? "inset-0"
              : appearance.position === "bottom-center"
                ? "left-1/2 -translate-x-1/2 bottom-0 h-5 w-52"
                : "top-0 h-5 w-52"
          }`}
        />
      )}

      {!(isDesktopOverlay && isTucked) && (
      <div
        style={{
          ...topJustifyStyle,
          ...(isTopBar && expanded
            ? { width: "min(936px, calc(100vw - 24px))" }
            : isTopBar
              ? { width: "fit-content" }
              : {}),
        }}
        className={`pointer-events-none z-40 ${
          isDesktopOverlay
            ? "relative mx-auto max-w-[calc(100vw-16px)] flex justify-center"
            : isTopBar
              ? "max-w-[calc(100vw-24px)]"
              : "relative w-full flex justify-center"
        }`}
      >
        <div
          ref={islandShellRef}
          onPointerEnter={isTucked ? undefined : handleMouseEnter}
          onPointerLeave={isTucked ? undefined : handleMouseLeave}
          style={{
            backgroundColor: theme.animatedClass
              ? undefined
              : hexAlpha(theme.islandBg, appearance.islandOpacity),
            borderColor: theme.islandBorder,
            color: isLightPill ? theme.inkHex || "#18181B" : undefined,
            boxShadow: isLightPill
              ? `${shadowStyle}, inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(0,0,0,0.08)`
              : `${shadowStyle}, inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -1px 0 rgba(0,0,0,0.42)`,
            transform: `${!expanded ? `scale(${scaleFactor}) ` : ""}${tuckTranslate}`,
            opacity: isTucked ? 0 : 1,
            transformOrigin:
              appearance.position === "bottom-center" ? "bottom center" : "top center",
            backdropFilter:
              !isDesktopOverlay && appearance.islandOpacity < 100
                ? "blur(20px) saturate(135%)"
                : undefined,
            ["--island-accent" as string]: accent,
            ["--island-accent-2" as string]: theme.accentSecondary,
          }}
          className={`relative island-shell border ${
            isLightPill ? "text-zinc-900" : "text-zinc-100"
          } ${theme.animatedClass || ""} ${widthClass} ${
            isTucked ? "pointer-events-none" : "pointer-events-auto"
          } ${
            isRetractable && !isTucked && !expanded && !isRecording && !isProcessing
              ? appearance.position === "bottom-center"
                ? "animate-island-reveal-bottom"
                : "animate-island-reveal-top"
              : ""
          } ${
            appearance.capsuleMaterial === "matte"
              ? "island-material-matte"
              : appearance.capsuleMaterial === "metallic"
                ? "island-material-metallic"
                : appearance.capsuleMaterial === "aurora-rim"
                  ? "island-material-aurora"
                  : "island-material-glass"
          } ${isProcessing ? "island-processing-rim" : ""}`}
        >
          {/* Ambient breathing accent halo directly behind capsule (blur-free on desktop overlay for 0 GPU stall) */}
          {appearance.ambientRimGlow !== false && !appearance.ecoMode && !isTucked && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-x-5 -inset-y-2 -z-20 rounded-[40px] ${
                isDesktopOverlay ? "" : "blur-2xl island-ambient-halo"
              }`}
              style={{
                background: `radial-gradient(ellipse 68% 76% at 50% 42%, ${hexAlpha(
                  isRecording ? "#f43f5e" : accent,
                  isRecording ? Math.min(48, 22 + audioLevel * 32) : expanded ? 14 : 18,
                )}, transparent 72%)`,
              }}
            />
          )}

          {/* Subtle machined top specular rim gleam colored by active theme */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${hexAlpha(accent, 55)}, transparent)`,
            }}
          />

          {/* Seasonal particles attached directly to Dynamic Island capsule edges */}
          <IslandAuraCanvas
            kind={theme.particleKind}
            colors={theme.particleColors}
            enabled={appearance.islandEffects}
            paused={isTucked}
            expanded={expanded}
            ecoMode={appearance.ecoMode}
          />

          {/* Non-rotating clipped shimmering progress beam when transcribing */}
          {isProcessing && <div aria-hidden="true" className="island-processing-beam" />}

          {/* Focus timer bottom edge progress gleam */}
          {!expanded && !isProcessing && props.focusTotalSec > 0 && props.focusRemainingSec > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/[0.08]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-700 linear"
                style={{
                  width: `${Math.max(0, Math.min(100, (props.focusRemainingSec / props.focusTotalSec) * 100))}%`,
                  background: `linear-gradient(90deg, ${accent}, ${theme.accentSecondary})`,
                }}
              />
            </div>
          )}

        {/* In-island non-blocking toast notification */}
        {props.toastMessage && (
          <div
            className={`pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-[#0A0C12]/95 px-4 py-1.5 text-xs text-zinc-100 shadow-[0_12px_32px_rgba(0,0,0,0.6)] ${
              isDesktopOverlay ? "" : "backdrop-blur-md"
            } animate-panel-in whitespace-nowrap ${
              isDesktopOverlay && !expanded ? "bottom-1.5" : "top-24"
            }`}
          >
            {props.toastMessage}
          </div>
        )}

        {/* Quick Command Palette overlay (Ctrl+K) */}
        {props.paletteOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              open={props.paletteOpen}
              onClose={() => props.onSetPaletteOpen(false)}
              items={commandItems}
            />
          </Suspense>
        )}

        {/* Rich seasonal miniature ornaments anchored to the capsule top edge */}
        <SeasonalOrnament ornament={theme.ornament} />

        <input
          ref={quickFileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadFile(f);
            e.target.value = "";
          }}
        />

        {/* ===== TOP CAPSULE BAR ===== */}
        <div
          className={`flex items-center justify-between gap-2 transition-all duration-200 ${
            isCompactIdle
              ? "px-4 py-1.5 justify-center"
              : expanded
                ? "px-5 py-3 border-b border-white/[0.08]"
                : "px-3.5 py-2"
          }`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${isCompactIdle ? "justify-center" : ""}`}>
            <button
              type="button"
              onClick={() => {
                if (isCompactIdle) {
                  onSetExpanded(true);
                } else {
                  onBoopFace();
                }
              }}
              onDoubleClick={() => {
                const next = appearance.eyeStyle === "clock" ? "dots" : "clock";
                props.onAppearanceChange({ eyeStyle: next });
                props.onNotify(next === "clock" ? "حالت ساعت فعال شد" : "چهره زنده فعال شد");
              }}
              className="flex items-center justify-center rounded-xl focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 cursor-pointer shrink-0"
              aria-label="چهره زنده آوا فلو"
              title="کلیک: باز کردن/واکنش · دوبارکلیک: جابه‌جایی سریع با ساعت"
            >
              <IslandFace
                emotion={peeking && !hovered ? peekEmotion : emotion}
                eyeStyle={appearance.eyeStyle}
                dotShape={appearance.dotShape}
                ledColor={appearance.ledColor}
                density={appearance.density}
                blushEnabled={appearance.blushEnabled}
                blushColor={theme.blushColor}
                glowIntensity={appearance.glowIntensity}
                audioLevel={audioLevel}
                frequencyBins={frequencyBins}
                followCursor={appearance.followCursor}
                ecoMode={appearance.ecoMode}
                paused={isTucked}
                inkColor={isLightPill ? theme.inkHex || "#18181B" : undefined}
                isLightSurface={isLightPill}
                width={expanded ? 108 : isCompactIdle ? (props.focusRemainingSec > 0 ? 118 : 156) : 104}
                height={expanded ? 36 : isCompactIdle ? 44 : 36}
              />
            </button>

            {isCompactIdle && props.focusTotalSec > 0 && props.focusRemainingSec > 0 && (
              <div className="flex items-center gap-1.5 pl-1 shrink-0" title="تایمر تمرکز فعال">
                <svg className="h-4 w-4 -rotate-90" viewBox="0 0 20 20" aria-hidden="true">
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    stroke={isLightPill ? "rgba(24,24,27,0.18)" : "rgba(255,255,255,0.14)"}
                    strokeWidth="2.2"
                    fill="none"
                  />
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    stroke={accent}
                    strokeWidth="2.2"
                    fill="none"
                    strokeDasharray={`${(props.focusRemainingSec / Math.max(1, props.focusTotalSec)) * 50.26} 50.26`}
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    isLightPill ? "text-zinc-900" : "text-zinc-200"
                  }`}
                >
                  {formatTimer(props.focusRemainingSec)}
                </span>
              </div>
            )}

            {isRecording && !expanded && (
              <div className="flex items-center gap-2.5 min-w-0">
                <AudioVisualizer
                  mode="recording"
                  level={audioLevel}
                  bins={frequencyBins}
                  ledColor={appearance.ledColor}
                  width={96}
                  height={26}
                />
                <span className="text-xs font-mono text-zinc-100 tabular-nums shrink-0">
                  {formatTimer(recordingSeconds)}
                </span>
              </div>
            )}

            {isProcessing && !expanded && (
              <div className="flex items-center gap-2.5 min-w-0">
                <AudioVisualizer
                  mode="processing"
                  level={0.6}
                  bins={[]}
                  ledColor={appearance.ledColor}
                  width={78}
                  height={24}
                />
                <span className={`text-xs truncate ${isLightPill ? "text-zinc-900" : "text-zinc-200"}`}>
                  {processingLabel}
                </span>
              </div>
            )}

            {expanded && (
              <div className="min-w-0 hidden sm:block">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-semibold whitespace-nowrap leading-tight ${
                      isLightPill ? "text-zinc-900" : "text-zinc-100"
                    }`}
                  >
                    آوا فلو
                  </span>
                  {clockText && (
                    <span
                      className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${
                        isLightPill ? "text-zinc-600" : "text-zinc-500"
                      }`}
                    >
                      {clockText}
                    </span>
                  )}
                </div>
                <div
                  className={`flex items-center gap-1.5 text-[11px] whitespace-nowrap ${
                    isLightPill ? "text-zinc-600" : "text-zinc-400"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: badgeDotColor }}
                  />
                  <span className={`font-medium ${isLightPill ? "text-zinc-900" : "text-zinc-200"}`}>
                    {engineBadge.shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[190px]" dir="auto">
                    {isRecording
                      ? `در حال ضبط ${formatTimer(recordingSeconds)}`
                      : isProcessing
                        ? processingLabel
                        : engineBadge.detailLabel}
                  </span>
                </div>
              </div>
            )}
          </div>

          {!isCompactIdle && (
            <div className="flex items-center gap-1.5 shrink-0">
              {isRecording && !expanded && (
                <>
                  <button
                    type="button"
                    onClick={onCancelRecord}
                    aria-label="لغو ضبط"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      isLightPill
                        ? "bg-zinc-900/[0.08] text-zinc-700 hover:bg-zinc-900/[0.16] hover:text-zinc-950"
                        : "bg-white/[0.08] text-zinc-300 hover:bg-white/[0.14] hover:text-white"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleRecord}
                    aria-label="پایان و تبدیل صوت"
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>تبدیل</span>
                  </button>
                </>
              )}

              {isHoverPeek && (
                <div
                  className={`flex items-center gap-0.5 rounded-full border p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] animate-panel-in ${
                    isLightPill
                      ? "border-zinc-900/12 bg-zinc-900/[0.05] backdrop-blur-md"
                      : "border-white/[0.12] bg-white/[0.06] backdrop-blur-md"
                  }`}
                >
                  <button
                    type="button"
                    onClick={onToggleRecord}
                    aria-label="شروع ضبط صدا"
                    title={`شروع ضبط · موتور: ${engineBadge.shortLabel} (Ctrl+Space)`}
                    className="capsule-btn inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(244,63,94,0.7)] hover:brightness-110 cursor-pointer whitespace-nowrap"
                    style={{
                      background: `linear-gradient(135deg, #f43f5e, #e11d48)`,
                    }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
                    <Mic className="h-3.5 w-3.5" />
                    <span>ضبط</span>
                  </button>

                  <span
                    aria-hidden="true"
                    className={`mx-0.5 h-4 w-px ${isLightPill ? "bg-zinc-900/12" : "bg-white/12"}`}
                  />

                  <button
                    type="button"
                    onClick={() => quickFileRef.current?.click()}
                    aria-label="بارگذاری فایل صوتی"
                    title="تبدیل فایل صوتی"
                    className={`capsule-btn inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer ${
                      isLightPill
                        ? "text-zinc-700 hover:bg-zinc-900/[0.1] hover:text-zinc-950"
                        : "text-zinc-200 hover:bg-white/[0.12] hover:text-white"
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                  </button>

                  {isTopBar && (
                    <button
                      type="button"
                      onPointerDown={handleDragPointerDown}
                      onPointerMove={handleDragPointerMove}
                      onPointerUp={handleDragPointerUp}
                      onPointerCancel={handleDragPointerUp}
                      title="بکشید تا در نوار بالا جابه‌جا شود"
                      aria-label="جابه‌جایی در نوار بالا"
                      className={`capsule-btn inline-flex h-8 w-8 items-center justify-center rounded-full cursor-grab active:cursor-grabbing touch-none ${
                        isLightPill
                          ? "text-zinc-600 hover:bg-zinc-900/[0.1] hover:text-zinc-950"
                          : "text-zinc-300 hover:bg-white/[0.12] hover:text-white"
                      }`}
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSetExpanded(true)}
                    aria-label="باز کردن پنل تنظیمات"
                    title={`باز کردن استودیو · ${engineBadge.shortLabel}`}
                    className={`capsule-btn inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                      isLightPill
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-white/[0.12] text-zinc-100 hover:bg-white/[0.2]"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: badgeDotColor }}
                    />
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {expanded && (
                <>
                  <button
                    type="button"
                    onClick={onToggleRecord}
                    disabled={isProcessing}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                      isRecording
                        ? "bg-rose-500 text-white hover:bg-rose-400"
                        : isLightPill
                          ? "bg-zinc-900/[0.09] text-zinc-900 hover:bg-zinc-900/[0.16]"
                          : "bg-white/[0.09] text-zinc-100 hover:bg-white/[0.16]"
                    }`}
                  >
                    {isRecording ? <Square className="h-3 w-3 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{isRecording ? formatTimer(recordingSeconds) : "ضبط سریع"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => props.onSetPaletteOpen(true)}
                    aria-label="جستجوی سریع (Ctrl+K)"
                    title="جستجوی سریع فرمان‌ها (Ctrl+K)"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      isLightPill
                        ? "bg-zinc-900/[0.08] text-zinc-700 hover:bg-zinc-900/[0.16] hover:text-zinc-950"
                        : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14] hover:text-white"
                    }`}
                  >
                    <Command className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !appearance.ecoMode;
                      props.onAppearanceChange({ ecoMode: next });
                      props.onNotify(next ? "حالت کم‌مصرف فعال شد" : "حالت کم‌مصرف غیرفعال شد");
                    }}
                    aria-label="حالت کم‌مصرف سیستم"
                    title="حالت کم‌مصرف (Eco Mode)"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      appearance.ecoMode
                        ? isLightPill
                          ? "bg-emerald-600 text-white"
                          : "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                        : isLightPill
                          ? "bg-zinc-900/[0.08] text-zinc-700 hover:bg-zinc-900/[0.16]"
                          : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14]"
                    }`}
                  >
                    <Leaf className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePin}
                    aria-label={pinned ? "برداشتن سنجاق" : "ثابت نگه‌داشتن آیسلند"}
                    title={pinned ? "سنجاق‌شده" : "سنجاق کردن"}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      pinned
                        ? isLightPill
                          ? "bg-zinc-900 text-white"
                          : "bg-zinc-100 text-zinc-950"
                        : isLightPill
                          ? "bg-zinc-900/[0.08] text-zinc-700 hover:bg-zinc-900/[0.16]"
                          : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14]"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>

                  {isTopBar && (
                    <button
                      type="button"
                      onPointerDown={handleDragPointerDown}
                      onPointerMove={handleDragPointerMove}
                      onPointerUp={handleDragPointerUp}
                      onPointerCancel={handleDragPointerUp}
                      title="بکشید تا در نوار بالا جابه‌جا شود"
                      aria-label="جابه‌جایی در نوار بالا"
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full cursor-grab active:cursor-grabbing touch-none ${
                        isLightPill
                          ? "bg-zinc-900/[0.08] text-zinc-600 hover:bg-zinc-900/[0.16] hover:text-zinc-950"
                          : "bg-white/[0.07] text-zinc-400 hover:bg-white/[0.14] hover:text-zinc-100"
                      }`}
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSetExpanded(false)}
                    aria-label="جمع کردن آیسلند"
                    title="بستن (Esc)"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      isLightPill
                        ? "bg-zinc-900/[0.08] text-zinc-700 hover:bg-zinc-900/[0.16] hover:text-zinc-950"
                        : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14] hover:text-white"
                    }`}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                </>
              )}

              {showQuickResult && !expanded && !isRecording && !isProcessing && (
                <div className="flex items-center gap-1">
                  {typeof window !== "undefined" && window.avaflowDesktop?.typeTextIntoActiveApp && (
                    <button
                      type="button"
                      onClick={handleQuickInject}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-300 cursor-pointer whitespace-nowrap"
                      title="تزریق مستقیم به آخرین برنامه یا نوار آدرس مرورگر"
                    >
                      <Send className="h-3 w-3" />
                      <span>تزریق</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleQuickCopy}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      isLightPill
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-zinc-100 text-zinc-950 hover:bg-white"
                    }`}
                  >
                    {quickCopied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    <span>{quickCopied ? "کپی شد" : "کپی"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDismissQuickResult();
                      onTabChange("studio");
                      onSetExpanded(true);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] cursor-pointer whitespace-nowrap ${
                      isLightPill
                        ? "bg-zinc-900/[0.08] text-zinc-800 hover:bg-zinc-900/[0.16]"
                        : "bg-white/[0.08] text-zinc-200 hover:bg-white/[0.15]"
                    }`}
                  >
                    باز کردن
                  </button>
                  <button
                    type="button"
                    onClick={onDismissQuickResult}
                    aria-label="بستن"
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                      isLightPill
                        ? "text-zinc-600 hover:bg-zinc-900/[0.1] hover:text-zinc-950"
                        : "text-zinc-400 hover:bg-white/[0.1] hover:text-white"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ===== QUICK RESULT STRIP ===== */}
        {showQuickResult && !expanded && !isRecording && !isProcessing && (
          <div className="px-4 pb-3 pt-1 animate-panel-in">
            <p
              className={`text-xs leading-relaxed line-clamp-2 ${
                isLightPill ? "text-zinc-900" : "text-zinc-200"
              }`}
              dir="auto"
            >
              {currentText || "متنی شناسایی نشد."}
            </p>
          </div>
        )}

        {/* ===== EXPANDED FULL HUB (grouped rail + crisp separation) ===== */}
        {expanded && (
          <div className="animate-panel-in">
            {/* Mobile compact horizontal grouped tabs */}
            <nav
              aria-label="بخش‌های آوا فلو"
              className={`flex sm:hidden items-center gap-1 overflow-x-auto px-3.5 py-2 border-b island-scroll ${
                isLightPill ? "border-zinc-900/[0.1]" : "border-white/[0.08]"
              }`}
            >
              {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
                const Icon = item.icon;
                const active = item.matchIds.includes(activeTab);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`capsule-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? isLightPill
                          ? "bg-zinc-900 text-white"
                          : "bg-zinc-100 text-zinc-950"
                        : isLightPill
                          ? "text-zinc-700 hover:bg-zinc-900/[0.08]"
                          : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex flex-col sm:flex-row min-h-[420px] max-h-[70vh]">
              {/* Desktop grouped sidebar rail */}
              <aside
                aria-label="ناوبری بخش‌های آوا فلو"
                className={`hidden sm:flex w-[184px] shrink-0 flex-col justify-between gap-4 p-3 border-l overflow-y-auto island-scroll ${
                  isLightPill
                    ? "border-zinc-900/[0.1] bg-zinc-900/[0.03]"
                    : "border-white/[0.08] bg-white/[0.015]"
                }`}
              >
                <div className="space-y-4">
                  {NAV_GROUPS.map((group) => (
                    <div key={group.id} className="space-y-1">
                      <div
                        className={`px-2.5 text-[10px] font-semibold tracking-wider ${
                          isLightPill ? "text-zinc-500" : "text-zinc-500"
                        }`}
                      >
                        {group.label}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const active = item.matchIds.includes(activeTab);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onTabChange(item.id)}
                              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? isLightPill
                                    ? "bg-zinc-900 text-white"
                                    : "bg-zinc-100 text-zinc-950"
                                  : isLightPill
                                    ? "text-zinc-700 hover:bg-zinc-900/[0.08] hover:text-zinc-950"
                                    : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {isVerifiedAdmin && (
                    <div className="space-y-0.5 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => onTabChange("admin")}
                        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          activeTab === "admin"
                            ? isLightPill
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-950"
                            : isLightPill
                              ? "text-amber-700 hover:bg-amber-500/10"
                              : "text-amber-300/90 hover:bg-amber-500/10"
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">مدیریت</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick 1-click active STT engine selector anchored quietly at bottom */}
                <div
                  className={`pt-3 border-t space-y-1.5 ${
                    isLightPill ? "border-zinc-900/[0.1]" : "border-white/[0.08]"
                  }`}
                >
                  <div className="px-1 text-[10px] font-medium text-zinc-500">موتور فعال</div>
                  <div
                    className={`grid grid-cols-3 gap-0.5 rounded-xl p-0.5 ${
                      isLightPill ? "bg-zinc-900/[0.07]" : "bg-white/[0.04]"
                    }`}
                  >
                    {(
                      [
                        { id: "cloud-default", label: "ابری", dot: "#a78bfa" },
                        { id: "whisper-api", label: "API", dot: "#38bdf8" },
                        { id: "local-server", label: "لوکال", dot: "#34d399" },
                      ] as const
                    ).map((m) => {
                      const active = props.engineConfig.activeEngine === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            props.onEngineConfigChange({ activeEngine: m.id });
                            props.onNotify(
                              `موتور تبدیل روی «${m.label === "API" ? "API شخصی" : m.label === "لوکال" ? "مدل لوکال" : "سرویس ابری"}» تنظیم شد`,
                            );
                          }}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1 text-[10.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                            active
                              ? isLightPill
                                ? "bg-zinc-900 text-white"
                                : "bg-white/[0.16] text-white"
                              : isLightPill
                                ? "text-zinc-600 hover:text-zinc-900"
                                : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: m.dot, opacity: active ? 1 : 0.45 }}
                          />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>

              {/* Main content viewport — wrapped in a dark readable plate for light themes on dark-designed inner tabs */}
              <div className="flex-1 min-w-0 overflow-y-auto px-5 py-4 island-scroll transition-all duration-200">
                {/* Internal segmented switch for Engine/Local Models */}
                {(activeTab === "engine" || activeTab === "models") && (
                  <div
                    className={`mb-4 flex items-center justify-between gap-2 pb-3 border-b ${
                      isLightPill ? "border-zinc-900/[0.1]" : "border-white/[0.08]"
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isLightPill ? "text-zinc-900" : "text-zinc-100"
                      }`}
                    >
                      موتور تبدیل صوت و مدل‌های آفلاین
                    </span>
                    <div
                      className={`inline-flex items-center gap-1 rounded-xl p-1 ${
                        isLightPill ? "bg-zinc-900/[0.08]" : "bg-white/[0.05]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onTabChange("engine")}
                        className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          activeTab === "engine"
                            ? isLightPill
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-950"
                            : isLightPill
                              ? "text-zinc-600 hover:text-zinc-950"
                              : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        ابری و API شخصی
                      </button>
                      <button
                        type="button"
                        onClick={() => onTabChange("models")}
                        className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          activeTab === "models"
                            ? isLightPill
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-950"
                            : isLightPill
                              ? "text-zinc-600 hover:text-zinc-950"
                              : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        مدل لوکال Whisper
                      </button>
                    </div>
                  </div>
                )}

                {/* Internal segmented switch for Windows/Privacy Info */}
                {(activeTab === "windows" || activeTab === "info") && (
                  <div
                    className={`mb-4 flex items-center justify-between gap-2 pb-3 border-b ${
                      isLightPill ? "border-zinc-900/[0.1]" : "border-white/[0.08]"
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isLightPill ? "text-zinc-900" : "text-zinc-100"
                      }`}
                    >
                      یکپارچگی ویندوز و حریم خصوصی
                    </span>
                    <div
                      className={`inline-flex items-center gap-1 rounded-xl p-1 ${
                        isLightPill ? "bg-zinc-900/[0.08]" : "bg-white/[0.05]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onTabChange("windows")}
                        className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          activeTab === "windows"
                            ? isLightPill
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-950"
                            : isLightPill
                              ? "text-zinc-600 hover:text-zinc-950"
                              : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        تنظیمات ویندوز
                      </button>
                      <button
                        type="button"
                        onClick={() => onTabChange("info")}
                        className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          activeTab === "info"
                            ? isLightPill
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-950"
                            : isLightPill
                              ? "text-zinc-600 hover:text-zinc-950"
                              : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        اطلاعات و حریم خصوصی
                      </button>
                    </div>
                  </div>
                )}

                <Suspense fallback={<TabChunkFallback isLightPill={isLightPill} />}>
                  {activeTab === "appearance" && (
                    <AppearanceTab
                      config={appearance}
                      onChange={props.onAppearanceChange}
                      previewEmotion={props.previewEmotion}
                      onPreviewEmotion={props.onPreviewEmotion}
                      onTestSoundPack={props.onTestSoundPack}
                      onNotify={props.onNotify}
                      isLightSurface={isLightPill}
                    />
                  )}

                  {activeTab === "tools" && (
                    <ToolsTab
                      currentText={currentText}
                      onApplyText={(text) => {
                        props.onTextChange(text);
                        onTabChange("studio");
                      }}
                      onNotify={props.onNotify}
                      isLightSurface={isLightPill}
                    />
                  )}

                  {activeTab === "account" && (
                    <AccountTab
                      appearance={appearance}
                      onSyncNow={props.onSyncAccount ?? (async () => {})}
                      onOpenPricing={() => onTabChange("pricing")}
                      onOpenAdmin={() => onTabChange("admin")}
                      onNotify={props.onNotify}
                      isLightSurface={isLightPill}
                    />
                  )}

                  {activeTab === "pricing" && (
                    <PricingTab
                      onOpenAccount={() => onTabChange("account")}
                      onNotify={props.onNotify}
                      isLightSurface={isLightPill}
                    />
                  )}

                  {activeTab === "admin" && isVerifiedAdmin && (
                    <AdminTab
                      onNotify={props.onNotify}
                      isLightSurface={isLightPill}
                    />
                  )}

                  {activeTab === "admin" && !isVerifiedAdmin && (
                    <div
                      className={`rounded-2xl border p-6 text-center space-y-3 ${
                        isLightPill
                          ? "border-zinc-900/12 bg-zinc-900/[0.03] text-zinc-700"
                          : "border-white/10 bg-white/[0.03] text-zinc-300"
                      }`}
                    >
                      <ShieldCheck className="h-6 w-6 mx-auto opacity-70" />
                      <div className="text-sm font-medium">دسترسی مدیریت فقط برای مدیر تأییدشده فعال است</div>
                      <button
                        type="button"
                        onClick={() => onTabChange("account")}
                        className={`inline-flex items-center justify-center rounded-xl px-4 py-1.5 text-xs font-medium cursor-pointer ${
                          isLightPill
                            ? "bg-zinc-900 text-white"
                            : "bg-zinc-100 text-zinc-950"
                        }`}
                      >
                        بازگشت به حساب کاربری
                      </button>
                    </div>
                  )}

                  {/* Preserve guaranteed readable contrast inside dark-designed existing tabs when light pill theme is active */}
                  {activeTab !== "appearance" &&
                    activeTab !== "tools" &&
                    activeTab !== "account" &&
                    activeTab !== "pricing" &&
                    activeTab !== "admin" && (
                    <div
                      className={
                        isLightPill
                          ? "rounded-2xl bg-[#0B0D12] p-4 text-zinc-100 border border-zinc-900/15"
                          : ""
                      }
                    >
                      {activeTab === "studio" && (
                        <StudioTab
                          currentText={currentText}
                          onTextChange={props.onTextChange}
                          canUndo={props.canUndo}
                          canRedo={props.canRedo}
                          onUndo={props.onUndo}
                          onRedo={props.onRedo}
                          interimText={props.interimText}
                          isRecording={isRecording}
                          isProcessing={isProcessing}
                          processingLabel={processingLabel}
                          recordingSeconds={recordingSeconds}
                          lastDurationSec={props.lastDurationSec}
                          lastLatencyMs={props.lastLatencyMs}
                          errorMessage={props.errorMessage}
                          appearance={appearance}
                          onAppearanceChange={props.onAppearanceChange}
                          engineConfig={props.engineConfig}
                          onEngineConfigChange={props.onEngineConfigChange}
                          onToggleRecord={onToggleRecord}
                          onUploadFile={onUploadFile}
                          onTransform={props.onTransform}
                          isTransforming={props.isTransforming}
                          onReadAloud={props.onReadAloud}
                          onStopSpeaking={props.onStopSpeaking}
                          isSpeaking={props.isSpeaking}
                          onNotify={props.onNotify}
                          focusRemainingSec={props.focusRemainingSec}
                          focusRunning={props.focusRunning}
                          focusTotalSec={props.focusTotalSec}
                          onStartFocus={props.onStartFocus}
                          onToggleFocusPause={props.onToggleFocusPause}
                          onResetFocus={props.onResetFocus}
                        />
                      )}

                      {activeTab === "engine" && (
                        <EngineTab
                          config={props.engineConfig}
                          onChange={props.onEngineConfigChange}
                          cloudAvailable={props.cloudAvailable}
                          freeChecks={props.freeChecks}
                          isCheckingFree={props.isCheckingFree}
                          onCheckFreeEndpoints={props.onCheckFreeEndpoints}
                          usageStats={props.usageStats}
                          onResetUsage={props.onResetUsage}
                          initialSubTab={engineSubTab}
                        />
                      )}

                      {activeTab === "models" && (
                        <ModelsTab
                          hardware={props.hardware}
                          onRescanHardware={props.onRescanHardware}
                          probes={props.probes}
                          isProbing={props.isProbing}
                          onProbeServers={props.onProbeServers}
                          registeredModels={props.registeredModels}
                          onAddRegisteredModel={props.onAddRegisteredModel}
                          onRemoveRegisteredModel={props.onRemoveRegisteredModel}
                          onActivateLocalServer={props.onActivateLocalServer}
                          onSelectOnlineTts={(patch) => {
                            props.onEngineConfigChange(patch);
                            setEngineSubTab("tts");
                            onTabChange("engine");
                            props.onNotify("سرویس آنلاین TTS انتخاب شد");
                          }}
                        />
                      )}

                      {activeTab === "history" && (
                        <HistoryTab
                          entries={props.history}
                          onLoadEntry={props.onLoadHistoryEntry}
                          onTogglePin={props.onTogglePinHistory}
                          onDeleteEntry={props.onDeleteHistory}
                          onClearAll={props.onClearHistory}
                          onImportEntries={props.onImportHistory}
                          onNotify={props.onNotify}
                        />
                      )}

                      {activeTab === "windows" && (
                        <WindowsTab
                          appearance={appearance}
                          engine={props.engineConfig}
                          onAppearanceChange={props.onAppearanceChange}
                          onOpenOnboarding={props.onOpenOnboarding}
                          onOpenInfo={() => onTabChange("info")}
                          onNotify={props.onNotify}
                        />
                      )}

                      {activeTab === "info" && (
                        <InfoTab
                          appearance={appearance}
                          engineConfig={props.engineConfig}
                          hardware={props.hardware}
                          lastError={props.errorMessage}
                          onOpenOnboarding={props.onOpenOnboarding}
                          onNotify={props.onNotify}
                        />
                      )}
                    </div>
                  )}
                </Suspense>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
      )}
    </div>
  );
}
