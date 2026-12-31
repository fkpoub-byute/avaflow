import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Mic,
  Package,
  RefreshCw,
  Square,
  Terminal,
  Trash2,
  Volume2,
  Wrench,
} from "lucide-react";
import {
  LOCAL_MODEL_CATALOG,
  LOCAL_TTS_MODEL_CATALOG,
  formatBytes,
  recommendTtsModelForHardware,
} from "../../data/models";
import type {
  EngineConfig,
  HardwareProfile,
  LocalServerProbe,
  RegisteredLocalModel,
} from "../../types/app";
import { copyToClipboard } from "../../utils/clipboard";
import type { DesktopDownloadStatus, DesktopLocalFile, DesktopSystemInfo } from "../../types/desktop";

interface ModelsTabProps {
  hardware: HardwareProfile;
  onRescanHardware: () => void;
  probes: LocalServerProbe[];
  isProbing: boolean;
  onProbeServers: () => void;
  registeredModels: RegisteredLocalModel[];
  onAddRegisteredModel: (model: RegisteredLocalModel) => void;
  onRemoveRegisteredModel: (id: string) => void;
  onActivateLocalServer: (url: string, modelId?: string) => void;
  onSelectOnlineTts?: (patch: Partial<EngineConfig>) => void;
}

const ONLINE_TTS_SERVICES: {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  desc: string;
  patch: Partial<EngineConfig>;
}[] = [
  {
    id: "online-cloud-default",
    title: "TTS ابری پیش‌فرض آوا فلو",
    badge: "بدون نیاز به کلید",
    subtitle: "فارسی و انگلیسی طبیعی",
    desc: "آماده استفاده بدون تنظیم API؛ محاسبه عادلانه از موجودی زمانی حساب.",
    patch: { ttsEngine: "cloud-default" },
  },
  {
    id: "online-browser",
    title: "خوانش مرورگر / ویندوز",
    badge: "رایگان · آنی",
    subtitle: "بدون مصرف زمان",
    desc: "پخش مستقیم با موتور صوتی سیستم‌عامل بدون دانلود مدل یا کلید API.",
    patch: { ttsEngine: "browser-speech" },
  },
  {
    id: "online-openai",
    title: "OpenAI TTS",
    badge: "OpenAI API",
    subtitle: "tts-1 · alloy / nova / shimmer",
    desc: "کیفیت استودیویی برای فارسی و انگلیسی از طریق کلید شخصی OpenAI.",
    patch: {
      ttsEngine: "openai-tts",
      ttsEndpoint: "https://api.openai.com/v1/audio/speech",
      ttsModel: "tts-1",
      ttsVoice: "alloy",
      ttsResponseMode: "binary",
      ttsUseCorsProxy: true,
    },
  },
  {
    id: "online-gapgpt",
    title: "GapGPT TTS (ایران)",
    badge: "بدون تحریم",
    subtitle: "tts-1 · پرداخت ریالی",
    desc: "اتصال پایدار از داخل ایران با کلید API اختصاصی گپ‌جی‌پی‌تی.",
    patch: {
      ttsEngine: "openai-tts",
      ttsEndpoint: "https://api.gapgpt.ir/v1/audio/speech",
      ttsModel: "tts-1",
      ttsVoice: "alloy",
      ttsResponseMode: "binary",
      ttsUseCorsProxy: true,
    },
  },
  {
    id: "online-avalai",
    title: "AvalAI TTS (ایران)",
    badge: "بدون تحریم",
    subtitle: "tts-1 · پرداخت ریالی",
    desc: "دسترسی مستقیم به سرویس‌های تبدیل متن به صوت از شبکه ایران.",
    patch: {
      ttsEngine: "openai-tts",
      ttsEndpoint: "https://api.avalai.ir/v1/audio/speech",
      ttsModel: "tts-1",
      ttsVoice: "alloy",
      ttsResponseMode: "binary",
      ttsUseCorsProxy: true,
    },
  },
  {
    id: "online-elevenlabs",
    title: "ElevenLabs",
    badge: "فوق طبیعی",
    subtitle: "eleven_multilingual_v2",
    desc: "یکی از طبیعی‌ترین صداهای چندزبانه و فارسی؛ نیاز به کلید xi-api-key.",
    patch: {
      ttsEngine: "custom-tts",
      ttsEndpoint: "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL",
      ttsModel: "eleven_multilingual_v2",
      ttsVoice: "EXAVITQu4vr4xnSDxMaL",
      ttsResponseMode: "binary",
      ttsAuthHeader: "xi-api-key",
      ttsAuthPrefix: "",
      ttsUseCorsProxy: true,
    },
  },
  {
    id: "online-deepgram",
    title: "Deepgram Aura",
    badge: "فوق سریع",
    subtitle: "aura-asteria-en",
    desc: "تأخیر بسیار پایین برای انگلیسی و دیالوگ‌های سریع با کلید Deepgram.",
    patch: {
      ttsEngine: "custom-tts",
      ttsEndpoint: "https://api.deepgram.com/v1/speak?model=aura-asteria-en",
      ttsModel: "aura-asteria-en",
      ttsVoice: "aura-asteria-en",
      ttsResponseMode: "binary",
      ttsAuthHeader: "Authorization",
      ttsAuthPrefix: "Token",
      ttsUseCorsProxy: true,
    },
  },
];

const TIER_LABELS: Record<HardwareProfile["estimatedTier"], string> = {
  light: "سبک (CPU محور)",
  balanced: "متعادل",
  pro: "حرفه‌ای",
  ultra: "قدرتمند (GPU)",
};

type MirrorMode = "hf" | "mirror" | "custom";

export function ModelsTab({
  hardware,
  onRescanHardware,
  probes,
  isProbing,
  onProbeServers,
  registeredModels,
  onAddRegisteredModel,
  onRemoveRegisteredModel,
  onActivateLocalServer,
  onSelectOnlineTts,
}: ModelsTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [manualPath, setManualPath] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>("hf");
  const [customMirrorUrl, setCustomMirrorUrl] = useState("");
  const [catalogTab, setCatalogTab] = useState<"stt" | "tts">("stt");
  const [statusNotice, setStatusNotice] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDeleteModelsOnly, setConfirmDeleteModelsOnly] = useState(false);
  const [installingEngine, setInstallingEngine] = useState(false);
  const [bandwidthKBps, setBandwidthKBps] = useState<number>(0);

  const desktop =
    typeof window !== "undefined" ? window.avaflowDesktop : undefined;
  const [sysInfo, setSysInfo] = useState<DesktopSystemInfo | null>(null);
  const [dlState, setDlState] = useState<DesktopDownloadStatus | null>(null);
  const [localFiles, setLocalFiles] = useState<DesktopLocalFile[]>([]);
  const [localTtsFiles, setLocalTtsFiles] = useState<DesktopLocalFile[]>([]);
  const [partialFiles, setPartialFiles] = useState<DesktopLocalFile[]>([]);
  const [installDirInput, setInstallDirInput] = useState("");

  const showNotice = (text: string, tone: "ok" | "err" = "ok") =>
    setStatusNotice({ text, tone });

  const refreshDesktopInfo = async () => {
    if (!desktop) return;
    try {
      const [info, scanned, scannedTts, scannedPartials] = await Promise.all([
        desktop.getSystemInfo(),
        desktop.scanModels(),
        desktop.scanTtsModels ? desktop.scanTtsModels() : Promise.resolve([]),
        desktop.scanPartialFiles ? desktop.scanPartialFiles() : Promise.resolve([]),
      ]);
      setSysInfo(info);
      setInstallDirInput(info.installDir || "");
      setLocalFiles(scanned);
      setLocalTtsFiles(scannedTts);
      setPartialFiles(scannedPartials);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!desktop) return;
    refreshDesktopInfo();
    return desktop.onDownloadProgress((status) => {
      setDlState(status);
      if (status.done) {
        refreshDesktopInfo();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(desktop)]);

  const handleManualFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onAddRegisteredModel({
      id: `local-${Date.now()}`,
      name: file.name,
      pathOrFile: file.name,
      sizeBytes: file.size,
      addedAt: new Date().toLocaleDateString("fa-IR"),
      source: "manual-file",
    });
    e.target.value = "";
  };

  const handleUseLocalModel = async (filePath: string, fileName: string) => {
    if (!desktop) return;
    if (desktop.setActiveModel) {
      const res = await desktop.setActiveModel(filePath);
      if (!res.ok) {
        showNotice(res.error || "خطا در فعال‌سازی مدل.", "err");
        return;
      }
    }
    onActivateLocalServer("local-desktop://", fileName);
    showNotice(`مدل ${fileName} فعال شد؛ از این لحظه ضبط صوت با این مدل انجام می‌شود.`, "ok");
    refreshDesktopInfo();
  };

  const handlePickNativeModel = async () => {
    if (!desktop) {
      fileInputRef.current?.click();
      return;
    }
    const picked = await desktop.pickModelFile();
    if (picked) {
      const baseName = picked.split(/[\\/]/).pop() || picked;
      onAddRegisteredModel({
        id: `local-${Date.now()}`,
        name: baseName,
        pathOrFile: picked,
        sizeBytes: 0,
        addedAt: new Date().toLocaleDateString("fa-IR"),
        source: "manual-file",
      });
      await handleUseLocalModel(picked, baseName);
    }
  };

  const handlePickInstallDir = async () => {
    if (!desktop) return;
    const chosen = await desktop.pickInstallDir();
    if (chosen) {
      setInstallDirInput(chosen);
      showNotice(`محل نصب روی ${chosen} تنظیم شد.`, "ok");
      refreshDesktopInfo();
    }
  };

  const handleApplyInstallDir = async () => {
    if (!desktop || !installDirInput.trim()) return;
    const res = await desktop.setInstallDir(installDirInput.trim());
    if (res.ok) {
      showNotice(`پوشه نصب با موفقیت به ${res.installDir} تغییر یافت.`, "ok");
      refreshDesktopInfo();
    } else {
      showNotice(`خطا در تنظیم مسیر: ${res.error || ""}`, "err");
    }
  };

  const handleInstallEngine = async () => {
    if (!desktop || installingEngine) return;
    setInstallingEngine(true);
    try {
      const res = await desktop.installWhisperEngine();
      if (res.ok) {
        showNotice(`موتور whisper-cli با موفقیت نصب شد.`, "ok");
      } else {
        showNotice(`خطا در نصب موتور: ${res.error || "اتصال برقرار نشد."}`, "err");
      }
      refreshDesktopInfo();
    } catch (err) {
      showNotice(`خطا در نصب موتور: ${String((err as Error)?.message || err)}`, "err");
    } finally {
      setInstallingEngine(false);
    }
  };

  const handleDownloadPack = async (modelId: string) => {
    if (!desktop) return;
    const res = await desktop.downloadLocalPack(modelId, mirrorMode, customMirrorUrl, bandwidthKBps);
    if (res.ok) {
      showNotice(res.steps?.join(" · ") || "پکیج کامل با موفقیت نصب شد.", "ok");
    } else {
      showNotice(`خطا در نصب پک: ${res.error || "دانلود ناموفق بود."}`, "err");
    }
    refreshDesktopInfo();
  };

  const handleDownloadSttModel = async (modelId: string) => {
    if (!desktop) return;
    const res = await desktop.startModelDownload(modelId, mirrorMode, customMirrorUrl, bandwidthKBps);
    if (res.ok) {
      showNotice(
        res.sha256
          ? `مدل صوت به متن با موفقیت دانلود و تایید اصالت شد (SHA-256: ${res.sha256.slice(0, 12)}...).`
          : "مدل صوت به متن با موفقیت دانلود شد.",
        "ok",
      );
    } else {
      showNotice(`خطا در دانلود مدل: ${res.error || "دانلود ناموفق بود."}`, "err");
    }
    refreshDesktopInfo();
  };

  const handleDownloadTtsModel = async (ttsModelId: string) => {
    if (!desktop?.startTtsModelDownload) return;
    const res = await desktop.startTtsModelDownload(ttsModelId, mirrorMode, customMirrorUrl, bandwidthKBps);
    if (res.ok) {
      showNotice("مدل متن به صوت با موفقیت دانلود شد.", "ok");
    } else {
      showNotice(`خطا در دانلود مدل صدا: ${res.error || "دانلود ناموفق بود."}`, "err");
    }
    refreshDesktopInfo();
  };

  const handleDeleteLocalModel = async (filePath: string) => {
    if (!desktop) return;
    const res = await desktop.deleteModelFile(filePath);
    if (res.ok) {
      showNotice(`فایل حذف شد و ${res.freedMB ?? 0} مگابایت فضا آزاد شد.`, "ok");
      refreshDesktopInfo();
    } else {
      showNotice(`خطا در حذف فایل: ${res.error || ""}`, "err");
    }
  };

  const handleDeletePartialFiles = async () => {
    if (!desktop?.deletePartialFiles) return;
    const res = await desktop.deletePartialFiles();
    if (res.ok) {
      showNotice(`${res.count ?? 0} فایل نیمه‌کاره/خراب حذف شد (${res.freedMB ?? 0} MB آزاد شد).`, "ok");
      refreshDesktopInfo();
    } else {
      showNotice(`خطا در پاکسازی فایل‌های نیمه‌کاره: ${res.error || ""}`, "err");
    }
  };

  const handleDeleteAllModelsOnly = async () => {
    if (!desktop?.deleteAllLocalModels) return;
    const res = await desktop.deleteAllLocalModels();
    setConfirmDeleteModelsOnly(false);
    if (res.ok) {
      showNotice(`تمام مدل‌های لوکال STT و TTS حذف شدند (${res.freedMB ?? 0} MB آزاد شد).`, "ok");
      refreshDesktopInfo();
    } else {
      showNotice(`خطا در حذف مدل‌ها: ${res.error || ""}`, "err");
    }
  };

  const handleDeleteAllPacks = async () => {
    if (!desktop) return;
    const res = await desktop.deleteAllLocalPacks();
    setConfirmDeleteAll(false);
    if (res.ok) {
      showNotice(`تمام مدل‌ها و پیش‌نیازهای دانلودشده حذف شدند (${res.freedMB ?? 0} MB آزاد شد).`, "ok");
      refreshDesktopInfo();
    } else {
      showNotice(`خطا در پاکسازی: ${res.error || ""}`, "err");
    }
  };

  const targetDirForCmd = (sysInfo?.installDir || installDirInput.trim() || "$env:APPDATA\\AvaFlow\\AvaFlow").replace(/'/g, "''");
  const wipeAllModelsPsCmd = `Remove-Item -Path '${targetDirForCmd}\\models\\*','${targetDirForCmd}\\tts-models\\*','${targetDirForCmd}\\bin\\*.part','${targetDirForCmd}\\bin\\*.zip' -Recurse -Force -ErrorAction SilentlyContinue`;

  const handleAddManualPath = () => {
    const clean = manualPath.trim();
    if (!clean) return;
    const baseName = clean.split(/[\\/]/).pop() || clean;
    onAddRegisteredModel({
      id: `path-${Date.now()}`,
      name: baseName,
      pathOrFile: clean,
      sizeBytes: 0,
      addedAt: new Date().toLocaleDateString("fa-IR"),
      source: "manual-file",
    });
    setManualPath("");
  };

  const copyCommand = async (id: string, cmd: string) => {
    const ok = await copyToClipboard(cmd);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const effectiveCpu = sysInfo?.cpuCores ?? hardware.cpuCores;
  const effectiveRam = sysInfo?.ramGB ?? hardware.ramGB;
  const effectiveFreeRam = sysInfo?.ramFreeGB ?? null;
  const effectiveVram = sysInfo?.vramMB ?? 0;
  const effectiveDiskFree = sysInfo?.diskFreeGB ?? null;
  const effectiveGpu = sysInfo?.gpu ?? hardware.gpuRenderer;
  const effectiveScore = sysInfo?.hardwareScore ?? hardware.hardwareScore;
  const effectiveBreakdown = sysInfo?.scoreBreakdown ?? hardware.scoreBreakdown;
  const effectiveRecId = sysInfo?.recommendedId ?? hardware.recommendedModelId;
  const effectiveReason = sysInfo?.reason ?? hardware.tierReason;
  const ttsRec = recommendTtsModelForHardware({
    hardwareScore: effectiveScore,
    ramGB: effectiveRam,
    ramFreeGB: effectiveFreeRam,
    vramMB: effectiveVram,
    diskFreeGB: effectiveDiskFree,
    isIntegratedGpu: sysInfo?.isIntegratedGpu ?? hardware.isIntegratedGpu,
  });

  return (
    <div className="space-y-4">
      {/* Accurate Scored Hardware Inspector */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-100">
            <HardDrive className="h-3.5 w-3.5 text-zinc-300" />
            <span>سخت‌افزار و تشخیص دقیق قدرت پردازش</span>
            <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
              {effectiveScore}/100
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
            <span>{effectiveCpu} هسته CPU</span>
            <span aria-hidden="true">·</span>
            <span>
              {effectiveRam
                ? `${effectiveRam} GB RAM${effectiveFreeRam ? ` (آزاد: ${effectiveFreeRam}GB)` : ""}`
                : "رم دقیق در نسخه دسکتاپ"}
            </span>
            {effectiveVram > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>VRAM: {(effectiveVram / 1024).toFixed(1)} GB</span>
              </>
            )}
            {effectiveDiskFree !== null && effectiveDiskFree > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>فضای آزاد: {effectiveDiskFree} GB</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-zinc-200">رده: {TIER_LABELS[hardware.estimatedTier]}</span>
          </div>
          <div className="text-[11px] text-zinc-500 truncate max-w-[560px]" dir="ltr">
            GPU: {effectiveGpu}
          </div>
          {effectiveBreakdown.length > 0 && (
            <div className="text-[10.5px] text-zinc-400 leading-relaxed">
              {effectiveBreakdown.join("  ·  ")}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onRescanHardware();
            onProbeServers();
            refreshDesktopInfo();
          }}
          disabled={isProbing}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-zinc-100 hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isProbing ? "animate-spin" : ""}`} />
          <span>{isProbing ? "در حال بررسی..." : "اسکن مجدد"}</span>
        </button>
      </div>

      {/* Sub-tab switcher: Local STT vs Local TTS models */}
      <div className="flex items-center gap-1.5 rounded-xl bg-white/[0.045] p-1 border border-white/[0.08]">
        <button
          type="button"
          onClick={() => setCatalogTab("stt")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            catalogTab === "stt"
              ? "bg-zinc-100 text-zinc-950"
              : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>مدل‌های صوت به متن (STT)</span>
        </button>
        <button
          type="button"
          onClick={() => setCatalogTab("tts")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            catalogTab === "tts"
              ? "bg-zinc-100 text-zinc-950"
              : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
          }`}
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>مدل‌های متن به صوت (TTS)</span>
        </button>
      </div>

      {/* Honest scored recommendation tailored to selected mode */}
      <p className="text-[11px] leading-relaxed text-zinc-200 bg-white/[0.03] border border-white/[0.08] rounded-xl px-3.5 py-2.5">
        {catalogTab === "stt" ? effectiveReason : ttsRec.reason}
      </p>

      {statusNotice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border ${
            statusNotice.tone === "err"
              ? "bg-rose-500/12 border-rose-400/30 text-rose-200"
              : "bg-emerald-500/10 border-emerald-400/25 text-emerald-200"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="opacity-80 hover:opacity-100 hover:text-white cursor-pointer shrink-0"
          >
            بستن
          </button>
        </div>
      )}

      {/* Custom Install Directory + Prerequisites + Uninstall */}
      <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-zinc-100">
            محل نصب مدل‌های لوکال و پیش‌نیازها (whisper-cli + ffmpeg)
          </div>
          {desktop && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePickInstallDir}
                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2.5 py-1 text-[11px] text-zinc-100 hover:bg-white/[0.14] cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="h-3 w-3" />
                <span>انتخاب پوشه</span>
              </button>
              <button
                type="button"
                onClick={() => desktop.openInstallDir()}
                className="rounded-lg bg-white/[0.05] px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.1] cursor-pointer whitespace-nowrap"
              >
                باز کردن
              </button>
            </div>
          )}
        </div>

        {desktop ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              dir="ltr"
              value={installDirInput}
              onChange={(e) => setInstallDirInput(e.target.value)}
              placeholder="D:\AvaFlowModels"
              className="flex-1 rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-[11px] font-mono text-zinc-100 focus:outline-none focus:border-white/30"
            />
            <button
              type="button"
              onClick={handleApplyInstallDir}
              className="rounded-xl bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white cursor-pointer whitespace-nowrap"
            >
              ذخیره مسیر
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-zinc-400">
            در نسخه دسکتاپ (.EXE)، می‌توانید هر درایو یا پوشه‌ای (مثلاً <span dir="ltr" className="font-mono text-zinc-200">D:\AvaFlowModels</span>) را برای نصب مدل‌ها، موتور whisper و پیش‌نیاز ffmpeg انتخاب و یا کامل حذف کنید.
          </p>
        )}

        {/* Engine & ffmpeg status + Uninstall all */}
        {desktop && sysInfo && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-[11px]">
            <div className="text-zinc-300 tabular-nums">
              موتور:{" "}
              <span className={sysInfo.whisperBin ? "text-emerald-300" : "text-amber-300"}>
                {sysInfo.whisperBin ? "نصب" : "نصب نشده"}
              </span>
              <span className="mx-1.5 text-zinc-600">·</span>
              ffmpeg:{" "}
              <span className={sysInfo.hasFfmpeg ? "text-emerald-300" : "text-amber-300"}>
                {sysInfo.hasFfmpeg ? "نصب" : "نصب نشده"}
              </span>
              <span className="mx-1.5 text-zinc-600">·</span>
              STT: {localFiles.length}
              <span className="mx-1.5 text-zinc-600">·</span>
              TTS: {localTtsFiles.length}
              {partialFiles.length > 0 && (
                <>
                  <span className="mx-1.5 text-zinc-600">·</span>
                  <span className="text-amber-300">نیمه‌کاره: {partialFiles.length}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => desktop.pickWhisperBin().then(() => refreshDesktopInfo())}
                className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
              >
                انتخاب whisper-cli
              </button>
              {!sysInfo.whisperBin && (
                <button
                  type="button"
                  disabled={dlState?.active || installingEngine}
                  onClick={handleInstallEngine}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.1] px-2.5 py-1 text-zinc-100 hover:bg-white/[0.16] cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Wrench className="h-3 w-3" />
                  <span>{installingEngine ? "در حال نصب..." : "نصب موتور"}</span>
                </button>
              )}
              {(localFiles.length > 0 || localTtsFiles.length > 0 || partialFiles.length > 0) &&
                !confirmDeleteModelsOnly &&
                !confirmDeleteAll && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteModelsOnly(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف همه مدل‌ها</span>
                  </button>
                )}
              {confirmDeleteModelsOnly && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleDeleteAllModelsOnly}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-zinc-950 font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    تأیید حذف STT+TTS
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteModelsOnly(false)}
                    className="rounded-lg bg-white/[0.08] px-2 py-1 text-zinc-300 cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              )}
              {(localFiles.length > 0 || localTtsFiles.length > 0 || partialFiles.length > 0 || sysInfo.whisperBin) &&
                !confirmDeleteAll &&
                !confirmDeleteModelsOnly && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-rose-200 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف کل پک</span>
                  </button>
                )}
              {confirmDeleteAll && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleDeleteAllPacks}
                    className="rounded-lg bg-rose-500 px-2.5 py-1 text-white font-semibold hover:bg-rose-400 cursor-pointer whitespace-nowrap"
                  >
                    تأیید حذف کامل
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="rounded-lg bg-white/[0.08] px-2 py-1 text-zinc-300 cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Detected Partial / Incomplete / Corrupted Downloads */}
        {desktop && partialFiles.length > 0 && (
          <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/25 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center gap-1.5 text-amber-200 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>فایل‌های نیمه‌کاره یا ناقص شناسایی شدند ({partialFiles.length})</span>
              </div>
              <button
                type="button"
                onClick={handleDeletePartialFiles}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[10.5px] font-medium text-amber-100 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" />
                <span>پاکسازی همه نیمه‌کاره‌ها</span>
              </button>
            </div>
            <div className="divide-y divide-amber-400/15">
              {partialFiles.map((pf) => (
                <div key={pf.path} className="flex items-center justify-between gap-2 py-1.5 text-[10.5px]">
                  <div className="min-w-0">
                    <div className="text-amber-100 font-mono truncate" dir="ltr">
                      {pf.name} ({pf.sizeMB} MB{pf.expectedMB ? ` از ~${pf.expectedMB} MB` : ""})
                    </div>
                    <div className="text-amber-300/60 font-mono truncate" dir="ltr">
                      {pf.path}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteLocalModel(pf.path)}
                    className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-rose-200 hover:bg-rose-500/25 cursor-pointer shrink-0"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Always-available copyable PowerShell command to remove ALL local STT & TTS models */}
        <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <div className="inline-flex items-center gap-1.5 text-zinc-400 min-w-0">
            <Terminal className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <span className="truncate">دستور PowerShell برای حذف کامل تمام مدل‌های لوکال (STT + TTS و فایل‌های نیمه‌کاره)</span>
          </div>
          <button
            type="button"
            onClick={() => copyCommand("wipe-all-ps", wipeAllModelsPsCmd)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedId === "wipe-all-ps" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copiedId === "wipe-all-ps" ? "کپی شد" : "کپی دستور پاکسازی"}</span>
          </button>
        </div>
      </div>

      {/* Download Mirror Selector */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-zinc-300 font-medium">منبع / آینه دانلود مدل:</span>
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
            {[
              { id: "hf" as MirrorMode, label: "HuggingFace رسمی" },
              { id: "mirror" as MirrorMode, label: "آینه hf-mirror" },
              { id: "custom" as MirrorMode, label: "لینک ایرانی / دلخواه" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMirrorMode(m.id)}
                className={`rounded-lg px-2.5 py-1 text-[10.5px] font-medium cursor-pointer whitespace-nowrap ${
                  mirrorMode === m.id ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        {mirrorMode === "custom" && (
          <input
            type="url"
            dir="ltr"
            value={customMirrorUrl}
            onChange={(e) => setCustomMirrorUrl(e.target.value)}
            placeholder="https://your-iranian-mirror.ir/whisper/ یا لینک مستقیم .bin"
            className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-[11px] font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
          />
        )}

        {/* Bandwidth limit & Resume / SHA-256 verification strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.025] border border-white/[0.07] px-3 py-2 text-[11px]">
          <div className="flex flex-col">
            <span className="text-zinc-200 font-medium">مدیریت پهنای باند و ادامه دانلود</span>
            <span className="text-[10px] text-zinc-500">
              ادامه خودکار دانلودهای ناقص (HTTP Range) + تایید اصالت SHA-256 پس از اتمام
            </span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {[
              { label: "نامحدود", kbps: 0 },
              { label: "256 KB/s", kbps: 256 },
              { label: "512 KB/s", kbps: 512 },
              { label: "1 MB/s", kbps: 1024 },
              { label: "2 MB/s", kbps: 2048 },
              { label: "5 MB/s", kbps: 5120 },
            ].map((opt) => (
              <button
                key={opt.kbps}
                type="button"
                onClick={() => {
                  setBandwidthKBps(opt.kbps);
                  desktop?.setBandwidthLimit?.(opt.kbps).catch(() => {});
                }}
                dir="ltr"
                className={`rounded-lg px-2 py-0.5 text-[10px] font-mono border transition-colors cursor-pointer ${
                  bandwidthKBps === opt.kbps
                    ? "bg-zinc-100 text-zinc-950 border-transparent font-semibold"
                    : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active in-app download bar (Electron desktop only) */}
      {dlState && (dlState.active || dlState.error || dlState.done) && (
        <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-zinc-100 truncate" dir="ltr">
              {dlState.stepLabel ? `${dlState.stepLabel} — ` : ""}
              {dlState.fileName}
              {dlState.resumed ? " (ادامه از بخش قبل)" : ""}
            </span>
            {dlState.active ? (
              <button
                type="button"
                onClick={() => desktop?.cancelDownload()}
                className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>لغو</span>
              </button>
            ) : dlState.done ? (
              <span className="text-emerald-300 shrink-0">
                تکمیل و تایید شد
              </span>
            ) : (
              <span className="text-rose-300 shrink-0">{dlState.error}</span>
            )}
          </div>
          {dlState.active && (
            <>
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${dlState.percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-zinc-400 tabular-nums" dir="ltr">
                <span>
                  {dlState.downloadedMB} MB / {dlState.totalMB || "?"} MB ({dlState.percent}%)
                </span>
                <span>{dlState.speedMBs} MB/s</span>
              </div>
            </>
          )}
          {dlState.done && dlState.sha256 && (
            <div className="text-[10px] font-mono text-emerald-300/80 truncate" dir="ltr">
              SHA-256 Verified: {dlState.sha256}
            </div>
          )}
        </div>
      )}

      {/* Local running servers probe */}
      {probes.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-zinc-400">وضعیت سرویس‌های محلی روی این دستگاه</div>
          <div className="divide-y divide-white/[0.06] border border-white/[0.07] rounded-xl overflow-hidden">
            {probes.map((p) => (
              <div key={p.url} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                <div className="min-w-0">
                  <div className="text-zinc-200 font-medium truncate">{p.label}</div>
                  <div className="text-zinc-500 font-mono truncate" dir="ltr">
                    {p.url} · {p.reachable ? `${p.latencyMs ?? 0}ms` : "در دسترس نیست"}
                  </div>
                </div>
                {p.reachable ? (
                  <button
                    type="button"
                    onClick={() => onActivateLocalServer(`${p.url}/inference`)}
                    className="rounded-lg bg-emerald-500/15 text-emerald-300 px-2.5 py-1 text-[11px] hover:bg-emerald-500/25 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    استفاده
                  </button>
                ) : (
                  <span className="text-zinc-500 whitespace-nowrap shrink-0">غیرفعال</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual model registration + Installed files with Delete */}
      <div className="space-y-2 pt-2 border-t border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100">مدل‌های نصب‌شده و معرفی دستی</span>
          <button
            type="button"
            onClick={handlePickNativeModel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.12] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>انتخاب فایل مدل (.bin / .gguf / .onnx)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".bin,.gguf,.onnx,.pt,.safetensors"
            className="hidden"
            onChange={handleManualFileSelect}
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            dir="ltr"
            value={manualPath}
            onChange={(e) => setManualPath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddManualPath();
            }}
            placeholder="D:\AvaFlowModels\models\ggml-small.bin"
            className="flex-1 rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
          />
          <button
            type="button"
            onClick={handleAddManualPath}
            className="rounded-xl bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            افزودن مسیر
          </button>
        </div>

        {(localFiles.length > 0 || registeredModels.length > 0) && (
          <div className="divide-y divide-white/[0.06] rounded-xl bg-white/[0.025] border border-white/[0.06]">
            {localFiles.map((lf) => {
              const isActive = sysInfo?.activeModelPath === lf.path;
              return (
                <div key={lf.path} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                  <div className="min-w-0">
                    <div className={`font-medium truncate ${lf.isPartial ? "text-amber-300" : "text-emerald-200"}`}>
                      {lf.name} {lf.isPartial ? "· (ناقص/نیمه‌کاره)" : isActive ? "· فعال" : ""}
                    </div>
                    <div className="text-zinc-500 font-mono truncate" dir="ltr">
                      {lf.path} · {lf.sizeMB} MB{lf.expectedMB ? ` / ~${lf.expectedMB} MB` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!lf.isPartial && (
                      <button
                        type="button"
                        onClick={() => handleUseLocalModel(lf.path, lf.name)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 cursor-pointer transition-colors whitespace-nowrap ${
                          isActive
                            ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/35"
                            : "bg-zinc-100 text-zinc-950 font-semibold hover:bg-white"
                        }`}
                      >
                        <Check className={`h-3 w-3 ${isActive ? "opacity-100" : "hidden"}`} />
                        <span>{isActive ? "فعال" : "استفاده"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteLocalModel(lf.path)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                      title="حذف فایل از سیستم"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              );
            })}
            {registeredModels.map((rm) => (
              <div key={rm.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                <div className="min-w-0">
                  <div className="text-zinc-100 font-medium truncate">{rm.name}</div>
                  <div className="text-zinc-500 font-mono truncate" dir="ltr">
                    {rm.pathOrFile} {rm.sizeBytes > 0 ? `· ${formatBytes(rm.sizeBytes)}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveRegisteredModel(rm.id)}
                  className="p-1 text-zinc-500 hover:text-rose-300 cursor-pointer shrink-0"
                  aria-label="حذف مدل"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* STT Downloadable Local Packs Catalog */}
      {catalogTab === "stt" ? (
        <div className="space-y-2 pt-2 border-t border-white/[0.08]">
          <div className="text-xs font-semibold text-zinc-100">
            پکیج‌های آماده دانلود صوت به متن (مدل + موتور Whisper + پیش‌نیاز ffmpeg)
          </div>
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-2xl overflow-hidden">
            {LOCAL_MODEL_CATALOG.map((m) => {
              const isRecommended = m.id === effectiveRecId;
              const resolvedHref =
                mirrorMode === "custom" && customMirrorUrl.trim()
                  ? customMirrorUrl.trim()
                  : mirrorMode === "mirror"
                    ? m.mirrorUrl
                    : m.downloadUrl;

              return (
                <div
                  key={m.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 transition-colors ${
                    isRecommended ? "bg-white/[0.055]" : "bg-transparent hover:bg-white/[0.025]"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                      <span dir="ltr">{m.name}</span>
                      {isRecommended && (
                        <span className="text-[11px] font-medium text-emerald-300">· پیشنهادی برای سیستم شما</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
                      <span dir="ltr">مدل: {m.sizeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">پک کامل: ~{m.totalPackMB} MB</span>
                      <span aria-hidden="true">·</span>
                      <span>رم {m.minRamGB}+ گیگ</span>
                      <span aria-hidden="true">·</span>
                      <span>فارسی: {m.persianQuality}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">{m.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyCommand(m.id, m.cliCommand)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-1.5 text-[10.5px] text-zinc-200 hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === m.id ? "کپی شد" : "دستور"}</span>
                    </button>
                    {desktop ? (
                      <>
                        <button
                          type="button"
                          disabled={dlState?.active}
                          onClick={() => handleDownloadPack(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-950 hover:bg-white whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          <Package className="h-3 w-3" />
                          <span>نصب پک کامل</span>
                        </button>
                        <button
                          type="button"
                          disabled={dlState?.active}
                          onClick={() => handleDownloadSttModel(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2.5 py-1.5 text-[10.5px] text-zinc-100 hover:bg-white/[0.14] whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          <Download className="h-3 w-3" />
                          <span>فقط مدل</span>
                        </button>
                      </>
                    ) : (
                      <a
                        href={resolvedHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-950 hover:bg-white whitespace-nowrap"
                      >
                        <Download className="h-3 w-3" />
                        <span>دانلود مدل</span>
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4 pt-2 border-t border-white/[0.08]">
          {/* Online TTS Services (No Download Required) */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-sky-400 shrink-0" />
              <div className="text-xs font-semibold text-zinc-100">
                سرویس‌های آنلاین تبدیل متن به صوت (بدون نیاز به دانلود)
              </div>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              اگر نمی‌خواهید مدل حجیم دانلود کنید، یکی از سرویس‌های آنلاین یا ابری زیر را انتخاب کنید تا مستقیماً به بخش تنظیمات TTS منتقل شوید.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ONLINE_TTS_SERVICES.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.055] p-3 flex flex-col justify-between gap-2.5 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">{svc.title}</span>
                      <span className="rounded-full bg-sky-500/15 border border-sky-400/25 px-2 py-0.5 text-[10px] font-medium text-sky-300 whitespace-nowrap">
                        {svc.badge}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono text-zinc-400" dir="ltr">
                      {svc.subtitle}
                    </div>
                    <p className="text-[10.5px] text-zinc-500 leading-relaxed">{svc.desc}</p>
                  </div>
                  {onSelectOnlineTts && (
                    <button
                      type="button"
                      onClick={() => onSelectOnlineTts(svc.patch)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/[0.09] hover:bg-white/[0.16] py-1.5 text-[11px] font-semibold text-zinc-100 cursor-pointer transition-colors"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>انتخاب و تنظیم</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Installed local TTS models */}
          {localTtsFiles.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-emerald-300">
                مدل‌های متن به صوت نصب‌شده در پوشه tts-models ({localTtsFiles.length})
              </div>
              <div className="divide-y divide-white/[0.06] rounded-xl bg-white/[0.025] border border-white/[0.06]">
                {localTtsFiles.map((tf) => (
                  <div key={tf.path} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                    <div className="min-w-0">
                      <div className={`font-medium truncate ${tf.isPartial ? "text-amber-300" : "text-emerald-200"}`}>
                        {tf.name} {tf.isPartial ? "· (ناقص/نیمه‌کاره)" : ""}
                      </div>
                      <div className="text-zinc-500 font-mono truncate" dir="ltr">
                        {tf.path} · {tf.sizeMB} MB{tf.expectedMB ? ` / ~${tf.expectedMB} MB` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteLocalModel(tf.path)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-xs font-semibold text-zinc-100 pt-1">
            مدل‌های لوکال تبدیل متن به صوت (آفلاین — فارسی و چندزبانه)
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            برای اینترنت ایران می‌توانید منبع دانلود بالا را روی <span className="text-zinc-200 font-medium">آینه hf-mirror</span> یا <span className="text-zinc-200 font-medium">لینک ایرانی / دلخواه</span> قرار دهید. در نسخه دسکتاپ (.EXE)، فایل مدل به‌همراه فایل تنظیمات JSON آن به‌صورت خودکار در پوشه <span dir="ltr" className="font-mono text-zinc-300">tts-models</span> ذخیره می‌شود.
          </p>

          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-2xl overflow-hidden">
            {LOCAL_TTS_MODEL_CATALOG.map((tm) => {
              const isRecommended = tm.id === ttsRec.modelId;
              const resolvedHref =
                mirrorMode === "custom" && customMirrorUrl.trim()
                  ? customMirrorUrl.trim().endsWith("/")
                    ? customMirrorUrl.trim() + tm.fileName
                    : customMirrorUrl.trim()
                  : mirrorMode === "mirror"
                    ? tm.mirrorUrl
                    : tm.downloadUrl;
              const resolvedCfgHref =
                mirrorMode === "custom" && customMirrorUrl.trim().endsWith("/") && tm.configFileName
                  ? customMirrorUrl.trim() + tm.configFileName
                  : mirrorMode === "mirror"
                    ? tm.configMirrorUrl
                    : tm.configUrl;

              return (
                <div
                  key={tm.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 transition-colors ${
                    isRecommended ? "bg-white/[0.055]" : "bg-transparent hover:bg-white/[0.025]"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-100">
                      <span>{tm.name}</span>
                      {isRecommended && (
                        <span className="text-[11px] font-medium text-emerald-300">· پیشنهادی برای سیستم شما</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
                      <span>{tm.languageLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tm.voiceLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{tm.sizeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>رم {tm.minRamGB}+ گیگ</span>
                      <span aria-hidden="true">·</span>
                      <span>کیفیت: {tm.qualityLabel}</span>
                      {tm.persianSupport && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-300">پشتیبانی فارسی</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">{tm.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyCommand(tm.id, tm.cliCommand)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-1.5 text-[10.5px] text-zinc-200 hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === tm.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === tm.id ? "کپی شد" : "دستور"}</span>
                    </button>

                    {desktop && desktop.startTtsModelDownload ? (
                      <button
                        type="button"
                        disabled={dlState?.active}
                        onClick={() => handleDownloadTtsModel(tm.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-950 hover:bg-white whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <Download className="h-3 w-3" />
                        <span>دانلود مدل صدا</span>
                      </button>
                    ) : (
                      <>
                        <a
                          href={resolvedHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-950 hover:bg-white whitespace-nowrap"
                        >
                          <Download className="h-3 w-3" />
                          <span>دانلود مدل</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                        </a>
                        {resolvedCfgHref && (
                          <a
                            href={resolvedCfgHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2 py-1.5 text-[10.5px] text-zinc-200 hover:bg-white/[0.14] whitespace-nowrap"
                            title="فایل تنظیمات JSON مورد نیاز مدل"
                          >
                            <span>JSON</span>
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
