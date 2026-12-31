import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  FolderOpen,
  Globe,
  Mic2,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  Wifi,
} from "lucide-react";
import type {
  CustomApiFormat,
  EngineConfig,
  EngineType,
  FreeEndpointCheck,
  OutputFormat,
  TokenUsageStats,
  TtsEngineType,
} from "../../types/app";
import {
  API_PRESETS,
  normalizeSttEndpoint,
  normalizeTtsEndpoint,
  synthesizeSpeechWithConfig,
  testCustomApiConnection,
} from "../../utils/customProvider";
import type { DesktopLocalFile, DesktopSystemInfo } from "../../types/desktop";

interface EngineTabProps {
  config: EngineConfig;
  onChange: (patch: Partial<EngineConfig>) => void;
  cloudAvailable: boolean | null;
  freeChecks: FreeEndpointCheck[];
  isCheckingFree: boolean;
  onCheckFreeEndpoints: () => void;
  usageStats: TokenUsageStats;
  onResetUsage: () => void;
  initialSubTab?: EngineSubTab;
}

type EngineSubTab = "stt" | "tts" | "free";

const ENGINE_CARDS: {
  id: EngineType;
  title: string;
  subtitle: string;
  detail: string;
  icon: typeof Cloud;
}[] = [
  {
    id: "cloud-default",
    title: "موتور ابری پیش‌فرض",
    subtitle: "پیشنهادی · بدون نیاز به کلید",
    detail: "دقت بسیار بالا روی فارسی، انگلیسی و نویز، همراه با SRT و تفکیک گوینده.",
    icon: Cloud,
  },
  {
    id: "local-server",
    title: "مدل لوکال (آفلاین)",
    subtitle: "خصوصی · 127.0.0.1",
    detail: "اتصال مستقیم به whisper.cpp یا Faster-Whisper روی سیستم خودتان.",
    icon: Cpu,
  },
  {
    id: "whisper-api",
    title: "API دلخواه / ایرانی (STT)",
    subtitle: "OpenRouter · Groq · شخصی",
    detail: "پشتیبانی از Multipart، Chat Audio، باینری خام و قالب JSON با پروکسی ضد-CORS.",
    icon: Globe,
  },
  {
    id: "browser-live",
    title: "دیکته زنده مرورگر",
    subtitle: "رایگان · بدون کلید",
    detail: "تبدیل لحظه‌ای هم‌زمان با صحبت کردن مستقیم داخل مرورگر.",
    icon: Mic2,
  },
];

const API_FORMATS: { id: CustomApiFormat; label: string }[] = [
  { id: "multipart-audio", label: "Multipart (OpenAI/Groq/ایران)" },
  { id: "json-base64-chat", label: "Chat Audio (OpenRouter)" },
  { id: "raw-binary", label: "باینری خام (Deepgram/HF)" },
  { id: "custom-json", label: "قالب JSON سفارشی" },
];

const TTS_CARDS: { id: TtsEngineType; title: string; subtitle: string; desc: string }[] = [
  {
    id: "browser-speech",
    title: "مرورگر / سیستم (رایگان)",
    subtitle: "بدون کلید و بدون مصرف توکن",
    desc: "خواندن مستقیم متن با موتور صوتی داخلی ویندوز / مرورگر.",
  },
  {
    id: "cloud-default",
    title: "TTS ابری پیش‌فرض",
    subtitle: "بدون نیاز به کلید",
    desc: "پخش صوتی باکیفیت و طبیعی برای زبان فارسی و انگلیسی.",
  },
  {
    id: "openai-tts",
    title: "OpenAI-Compatible TTS",
    subtitle: "OpenAI / AvalAI / گیت‌وی‌ها",
    desc: "سازگار با استاندارد /v1/audio/speech و انتخاب مدل و صدا.",
  },
  {
    id: "custom-tts",
    title: "API شخصی تبدیل متن به صوت",
    subtitle: "باینری یا JSON Base64",
    desc: "اتصال به هر سرویس TTS دلخواه یا ایرانی با هدر و مسیر پاسخ اختصاصی.",
  },
];

const FORMAT_OPTIONS: { id: OutputFormat; label: string }[] = [
  { id: "plain", label: "متن ساده" },
  { id: "timestamps", label: "همراه با زمان" },
  { id: "srt", label: "زیرنویس SRT" },
  { id: "vtt", label: "زیرنویس VTT" },
];

export function EngineTab({
  config,
  onChange,
  cloudAvailable,
  freeChecks,
  isCheckingFree,
  onCheckFreeEndpoints,
  usageStats,
  onResetUsage,
  initialSubTab,
}: EngineTabProps) {
  const [subTab, setSubTab] = useState<EngineSubTab>(initialSubTab || "stt");
  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showLocalAdvanced, setShowLocalAdvanced] = useState(false);
  const [showTtsAdvanced, setShowTtsAdvanced] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [ttsTesting, setTtsTesting] = useState(false);
  const [ttsTestMsg, setTtsTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [desktopInfo, setDesktopInfo] = useState<DesktopSystemInfo | null>(null);
  const [desktopModels, setDesktopModels] = useState<DesktopLocalFile[]>([]);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  const desktop =
    typeof window !== "undefined" ? window.avaflowDesktop : undefined;

  const refreshDesktopLocal = async () => {
    if (!desktop) return;
    try {
      const [info, scanned] = await Promise.all([
        desktop.getSystemInfo(),
        desktop.scanModels(),
      ]);
      setDesktopInfo(info);
      setDesktopModels(scanned.filter((m) => !m.isPartial));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!desktop || config.activeEngine !== "local-server") return;
    refreshDesktopLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(desktop), config.activeEngine]);

  const handleSelectDesktopModel = async (filePath: string, fileName: string) => {
    if (!desktop) return;
    if (desktop.setActiveModel) {
      const res = await desktop.setActiveModel(filePath);
      if (!res.ok) {
        setLocalNotice(res.error || "خطا در فعال‌سازی مدل");
        return;
      }
    }
    onChange({
      activeEngine: "local-server",
      localServerUrl: "http://127.0.0.1:8080/inference",
      localModelId: fileName,
    });
    setLocalNotice(`مدل ${fileName} فعال شد و آماده ضبط است.`);
    refreshDesktopLocal();
  };

  const applyPreset = (presetId: EngineConfig["customPreset"]) => {
    const p = API_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setTestResult(null);
    setSubTab("stt");
    onChange({
      activeEngine: "whisper-api",
      customPreset: p.id,
      customFormat: p.format,
      customEndpoint: p.endpoint || config.customEndpoint,
      customModel: p.model || config.customModel,
      customAuthHeader: p.authHeader,
      customAuthPrefix: p.authPrefix,
      customAudioField: p.audioField,
      customResponsePath: p.responsePath,
      customBodyTemplate: p.bodyTemplate,
      useCorsProxy: true,
    });
  };

  const handleTestApi = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testCustomApiConnection(
      config.customEndpoint,
      config.customAuthHeader,
      config.customAuthPrefix,
      config.customBearerToken,
      config.customExtraHeaders,
      config.useCorsProxy,
      config.customFormat,
    );
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
  };

  const normalizedSttPreview = normalizeSttEndpoint(config.customEndpoint, config.customFormat);
  const sttAutoExpanded =
    Boolean(config.customEndpoint.trim()) &&
    normalizedSttPreview !== config.customEndpoint.trim().replace(/\/+$/, "");

  const normalizedTtsPreview = normalizeTtsEndpoint(config.ttsEndpoint, config.ttsEngine);
  const ttsAutoExpanded =
    Boolean(config.ttsEndpoint.trim()) &&
    normalizedTtsPreview !== config.ttsEndpoint.trim().replace(/\/+$/, "");

  const handleTestTts = async () => {
    setTtsTesting(true);
    setTtsTestMsg(null);
    const sample =
      config.language === "en-US"
        ? "Hello! AvaFlow text to speech is working properly."
        : "سلام! سرویس تبدیل متن به صوت آوا فلو با موفقیت فعال است.";
    try {
      const synth = await synthesizeSpeechWithConfig(sample, config);
      if (synth.mode === "browser") {
        if (!("speechSynthesis" in window)) {
          throw new Error("مرورگر از خواندن صوتی پشتیبانی نمی‌کند.");
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sample);
        u.lang = config.language === "en-US" ? "en-US" : "fa-IR";
        window.speechSynthesis.speak(u);
        setTtsTestMsg({ ok: true, text: "پخش تست از طریق مرورگر شروع شد." });
      } else if (synth.audioBase64) {
        const audio = new Audio(
          `data:${synth.mimeType || "audio/mp3"};base64,${synth.audioBase64}`,
        );
        await audio.play();
        setTtsTestMsg({ ok: true, text: "فایل صوتی دریافت و با موفقیت پخش شد." });
      }
    } catch (err) {
      setTtsTestMsg({
        ok: false,
        text: err instanceof Error ? err.message : "خطا در تست TTS.",
      });
    } finally {
      setTtsTesting(false);
    }
  };

  const fmtNum = (n: number) => n.toLocaleString("en-US");
  const totalMin = (usageStats.totalAudioSec / 60).toFixed(1);

  return (
    <div className="space-y-4">
      {/* Clean 3-way separator: STT API | TTS API | Free Online & Browser */}
      <div className="flex items-center gap-1.5 rounded-2xl bg-white/[0.045] border border-white/[0.07] p-1">
        {[
          { id: "stt" as EngineSubTab, label: "تبدیل صوت به متن (STT)", icon: Mic2 },
          { id: "tts" as EngineSubTab, label: "تبدیل متن به صوت (TTS)", icon: Volume2 },
          { id: "free" as EngineSubTab, label: "سرویس‌های آنلاین رایگان", icon: Wifi },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-zinc-100 text-zinc-950 font-semibold"
                  : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= SUB-TAB 1: DEDICATED STT API ================= */}
      {subTab === "stt" && (
        <div className="space-y-4 animate-panel-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ENGINE_CARDS.map((card) => {
              const Icon = card.icon;
              const active = config.activeEngine === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onChange({ activeEngine: card.id })}
                  className={`text-right rounded-2xl p-3 transition-all cursor-pointer border ${
                    active
                      ? "bg-white/[0.1] border-white/30"
                      : "bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-zinc-100" : "text-zinc-400"}`} />
                      <span className="text-xs font-semibold text-zinc-100">{card.title}</span>
                    </div>
                    {active && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mb-1">
                    {card.subtitle}
                    {card.id === "cloud-default" && cloudAvailable === false ? " · غیرفعال" : ""}
                  </div>
                  <p className="text-[10.5px] leading-relaxed text-zinc-500">{card.detail}</p>
                </button>
              );
            })}
          </div>

          {config.activeEngine === "whisper-api" && (
            <div className="space-y-3 pt-3 border-t border-white/[0.08]">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-zinc-300">
                  پریست سریع STT (یا آدرس API اختصاصی/ایرانی خودتان را وارد کنید):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {API_PRESETS.map((p) => {
                    const active = config.customPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-zinc-100 text-zinc-950 border-transparent font-semibold"
                            : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.09]"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="stt-endpoint" className="text-[11px] text-zinc-400">
                    آدرس Endpoint تبدیل صوت به متن (STT)
                  </label>
                  <input
                    id="stt-endpoint"
                    type="url"
                    dir="ltr"
                    value={config.customEndpoint}
                    onChange={(e) => onChange({ customEndpoint: e.target.value })}
                    placeholder="https://api.gapgpt.ir/v1"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />
                  {sttAutoExpanded && (
                    <div className="text-[10px] text-emerald-300/90 font-mono truncate" dir="ltr">
                      → {normalizedSttPreview}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label htmlFor="stt-model" className="text-[11px] text-zinc-400">
                    نام مدل STT
                  </label>
                  <input
                    id="stt-model"
                    type="text"
                    dir="ltr"
                    value={config.customModel}
                    onChange={(e) => onChange({ customModel: e.target.value })}
                    placeholder="whisper-large-v3-turbo"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="stt-format" className="text-[11px] text-zinc-400">
                    ساختار درخواست STT
                  </label>
                  <select
                    id="stt-format"
                    value={config.customFormat}
                    onChange={(e) => onChange({ customFormat: e.target.value as CustomApiFormat })}
                    className="w-full rounded-xl bg-[#0B0D13] border border-white/[0.12] px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                  >
                    {API_FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="stt-token" className="text-[11px] text-zinc-400">
                    کلید / توکن API تبدیل صوت به متن (فقط محلی)
                  </label>
                  <input
                    id="stt-token"
                    type="password"
                    dir="ltr"
                    value={config.customBearerToken}
                    onChange={(e) => onChange({ customBearerToken: e.target.value })}
                    placeholder="sk-... / gsk_... / token"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ useCorsProxy: !config.useCorsProxy })}
                  className={`rounded-xl px-3 py-1.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                    config.useCorsProxy
                      ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
                      : "bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.08]"
                  }`}
                >
                  پروکسی ضد-CORS: {config.useCorsProxy ? "روشن" : "خاموش"}
                </button>
                <button
                  type="button"
                  onClick={handleTestApi}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3 w-3 ${testing ? "animate-spin" : ""}`} />
                  <span>{testing ? "در حال تست..." : "تست اتصال STT"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-white/[0.1] cursor-pointer whitespace-nowrap"
                >
                  <span>هدرها و JSON پیشرفته</span>
                  {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>

              {testResult && (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] border ${
                    testResult.ok
                      ? "bg-emerald-500/10 border-emerald-400/25 text-emerald-200"
                      : "bg-rose-500/10 border-rose-400/25 text-rose-200"
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              {showAdvanced && (
                <div className="rounded-2xl bg-black/35 border border-white/[0.08] p-3 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">نام هدر</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.customAuthHeader}
                        onChange={(e) => onChange({ customAuthHeader: e.target.value })}
                        placeholder="Authorization"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">پیشوند کلید</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.customAuthPrefix}
                        onChange={(e) => onChange({ customAuthPrefix: e.target.value })}
                        placeholder="Bearer / Token"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">نام فیلد صوت</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.customAudioField}
                        onChange={(e) => onChange({ customAudioField: e.target.value })}
                        placeholder="file"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">مسیر پاسخ JSON</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.customResponsePath}
                        onChange={(e) => onChange({ customResponsePath: e.target.value })}
                        placeholder="text"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                  </div>
                  <label className="space-y-1 block">
                    <span className="text-[10.5px] text-zinc-400">هدرهای اضافه (هر خط Key: Value یا JSON)</span>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={config.customExtraHeaders}
                      onChange={(e) => onChange({ customExtraHeaders: e.target.value })}
                      placeholder={"X-Title: AvaFlow\nHTTP-Referer: https://avaflow.local"}
                      className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2.5 py-1.5 text-[11px] font-mono text-zinc-100"
                    />
                  </label>
                  {config.customFormat === "custom-json" && (
                    <label className="space-y-1 block">
                      <span className="text-[10.5px] text-zinc-400">
                        قالب JSON (متغیرها: {"{{audioBase64}} {{mimeType}} {{model}} {{language}}"})
                      </span>
                      <textarea
                        rows={3}
                        dir="ltr"
                        value={config.customBodyTemplate}
                        onChange={(e) => onChange({ customBodyTemplate: e.target.value })}
                        placeholder={'{\n  "model": "{{model}}",\n  "audio": "{{audioBase64}}"\n}'}
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2.5 py-1.5 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {config.activeEngine === "local-server" && (
            <div className="space-y-3 pt-3 border-t border-white/[0.08]">
              {desktop ? (
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-zinc-100">
                        استفاده ساده از مدل‌های لوکال نصب‌شده
                      </div>
                      <div className="text-[10.5px] text-zinc-400">
                        {desktopInfo?.whisperBin ? (
                          <span className="text-emerald-300">موتور داخلی آماده است</span>
                        ) : (
                          <span className="text-amber-300">موتور whisper-cli نصب نیست (از تب «مدل لوکال» نصب کنید)</span>
                        )}
                        {desktopInfo?.activeModelName && (
                          <>
                            <span className="mx-1.5 text-zinc-600">·</span>
                            <span>
                              مدل فعال:{" "}
                              <span dir="ltr" className="font-mono text-zinc-100">
                                {desktopInfo.activeModelName}
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const picked = await desktop.pickModelFile();
                          if (picked) {
                            const name = picked.split(/[\\/]/).pop() || picked;
                            await handleSelectDesktopModel(picked, name);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2.5 py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.14] cursor-pointer whitespace-nowrap"
                      >
                        <FolderOpen className="h-3 w-3" />
                        <span>انتخاب فایل مدل</span>
                      </button>
                      <button
                        type="button"
                        onClick={refreshDesktopLocal}
                        className="rounded-lg bg-white/[0.05] px-2 py-1.5 text-zinc-300 hover:bg-white/[0.1] cursor-pointer"
                        title="بروزرسانی لیست مدل‌ها"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {localNotice && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-1.5 text-[11px] text-emerald-200">
                      {localNotice}
                    </div>
                  )}

                  {desktopModels.length > 0 ? (
                    <div className="divide-y divide-white/[0.06] rounded-xl bg-black/25 border border-white/[0.07] overflow-hidden">
                      {desktopModels.map((m) => {
                        const isActive = desktopInfo?.activeModelPath === m.path;
                        return (
                          <div
                            key={m.path}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="text-zinc-100 font-mono truncate" dir="ltr">
                                {m.name}
                              </div>
                              <div className="text-[10px] text-zinc-500 font-mono truncate" dir="ltr">
                                {m.sizeMB} MB · {m.path}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSelectDesktopModel(m.path, m.name)}
                              className={`rounded-lg px-2.5 py-1 text-[10.5px] font-medium shrink-0 cursor-pointer transition-colors ${
                                isActive
                                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/35"
                                  : "bg-zinc-100 text-zinc-950 hover:bg-white"
                              }`}
                            >
                              {isActive ? "فعال ✓" : "استفاده"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-400 rounded-xl border border-dashed border-white/[0.1] px-3 py-3 text-center">
                      هنوز مدلی در پوشه نصب پیدا نشد. از تب «مدل لوکال» یک مدل دانلود کنید یا با دکمه «انتخاب فایل مدل» فایل <span dir="ltr" className="font-mono">.bin</span> را معرفی کنید.
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 text-[11px] text-zinc-300 leading-relaxed">
                  در نسخه دسکتاپ (.EXE)، کافی است از تب «مدل لوکال» روی دکمه <span className="text-emerald-300 font-medium">«استفاده»</span> کنار هر مدل نصب‌شده کلیک کنید؛ نیازی به تنظیم آدرس سرور یا پورت نیست.
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowLocalAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
              >
                <span>تنظیمات پیشرفته سرور خارجی (اختیاری — 127.0.0.1)</span>
                {showLocalAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {showLocalAdvanced && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-2xl bg-black/30 border border-white/[0.08] p-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-zinc-400">آدرس سرور لوکال خارجی (در صورت اجرا روی پورت جدا)</span>
                    <input
                      type="url"
                      dir="ltr"
                      value={config.localServerUrl}
                      onChange={(e) => onChange({ localServerUrl: e.target.value })}
                      placeholder="http://127.0.0.1:8080/inference"
                      className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-zinc-400">شناسه مدل لوکال</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={config.localModelId}
                      onChange={(e) => onChange({ localModelId: e.target.value })}
                      placeholder="whisper-large-v3-turbo"
                      className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* STT Output Formatting */}
          <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">قالب خروجی متن</span>
              <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
                {FORMAT_OPTIONS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onChange({ outputFormat: fmt.id })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                      config.outputFormat === fmt.id ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { key: "autoPunctuate", label: "نشانه‌گذاری خودکار" },
                { key: "stripFillers", label: "حذف کلمات اضافه" },
                { key: "diarize", label: "تفکیک گوینده" },
                { key: "autoCopyToClipboard", label: "کپی خودکار" },
              ].map((item) => {
                const val = config[item.key as keyof EngineConfig] as boolean;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onChange({ [item.key]: !val })}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
                      val ? "bg-white/[0.09] border-white/25 text-zinc-100" : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="text-[10px] font-mono shrink-0">{val ? "روشن" : "خاموش"}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={config.glossary}
              onChange={(e) => onChange({ glossary: e.target.value })}
              placeholder="واژه‌نامه اختصاصی (با کاما جدا کنید: Whisper, OpenRouter, Ava Flow, آوا فلو)"
              className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
            />
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-emerald-300/90 bg-emerald-500/8 border border-emerald-400/20 rounded-xl px-3 py-1.5">
              <span>
                {typeof window !== "undefined" && window.avaflowDesktop?.isDesktop
                  ? "امنیت کلیدها: کلیدهای API شما در حافظه رمزنگاری‌شده ویندوز (DPAPI) ذخیره می‌شوند و در فایل متنی قرار نمی‌گیرند."
                  : "امنیت کلیدها: در نسخه دسکتاپ ویندوز، کلیدهای API شما به‌صورت خودکار با رمزنگاری سیستم‌عامل (DPAPI) محافظت می‌شوند."}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: DEDICATED TTS API ================= */}
      {subTab === "tts" && (
        <div className="space-y-4 animate-panel-in">
          <div className="space-y-0.5">
            <h3 className="text-xs font-semibold text-zinc-100">سرویس مستقل تبدیل متن به صوت (TTS)</h3>
            <p className="text-[11px] text-zinc-400">
              این تنظیمات کاملاً از بخش تبدیل صوت به متن (STT) جدا هستند و کلید و آدرس اختصاصی خود را دارند.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TTS_CARDS.map((card) => {
              const active = config.ttsEngine === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    setTtsTestMsg(null);
                    onChange({ ttsEngine: card.id });
                  }}
                  className={`text-right rounded-2xl p-3 border transition-all cursor-pointer ${
                    active ? "bg-white/[0.1] border-white/30" : "bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-zinc-100">{card.title}</span>
                    {active && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mb-1">{card.subtitle}</div>
                  <p className="text-[10.5px] text-zinc-500 leading-relaxed">{card.desc}</p>
                </button>
              );
            })}
          </div>

          {(config.ttsEngine === "openai-tts" || config.ttsEngine === "custom-tts") && (
            <div className="space-y-3 pt-3 border-t border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-400 ml-1">پریست سریع TTS:</span>
                {[
                  {
                    label: "OpenAI",
                    engine: "openai-tts" as const,
                    endpoint: "https://api.openai.com/v1/audio/speech",
                    model: "tts-1",
                    voice: "alloy",
                    authHeader: "Authorization",
                    authPrefix: "Bearer",
                  },
                  {
                    label: "GapGPT (ایران)",
                    engine: "openai-tts" as const,
                    endpoint: "https://api.gapgpt.ir/v1/audio/speech",
                    model: "tts-1",
                    voice: "alloy",
                    authHeader: "Authorization",
                    authPrefix: "Bearer",
                  },
                  {
                    label: "AvalAI (ایران)",
                    engine: "openai-tts" as const,
                    endpoint: "https://api.avalai.ir/v1/audio/speech",
                    model: "tts-1",
                    voice: "alloy",
                    authHeader: "Authorization",
                    authPrefix: "Bearer",
                  },
                  {
                    label: "ElevenLabs",
                    engine: "custom-tts" as const,
                    endpoint: "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL",
                    model: "eleven_multilingual_v2",
                    voice: "EXAVITQu4vr4xnSDxMaL",
                    authHeader: "xi-api-key",
                    authPrefix: "",
                  },
                  {
                    label: "Deepgram Aura",
                    engine: "custom-tts" as const,
                    endpoint: "https://api.deepgram.com/v1/speak?model=aura-asteria-en",
                    model: "aura-asteria-en",
                    voice: "aura-asteria-en",
                    authHeader: "Authorization",
                    authPrefix: "Token",
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onChange({
                        ttsEngine: preset.engine,
                        ttsEndpoint: preset.endpoint,
                        ttsModel: preset.model,
                        ttsVoice: preset.voice,
                        ttsResponseMode: "binary",
                        ttsAuthHeader: preset.authHeader,
                        ttsAuthPrefix: preset.authPrefix,
                        ttsUseCorsProxy: true,
                      })
                    }
                    className="rounded-lg bg-white/[0.05] border border-white/[0.09] px-2.5 py-1 text-[10.5px] text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">آدرس Endpoint TTS</span>
                  <input
                    type="url"
                    dir="ltr"
                    value={config.ttsEndpoint}
                    onChange={(e) => onChange({ ttsEndpoint: e.target.value })}
                    placeholder="https://api.gapgpt.ir/v1"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                  />
                  {ttsAutoExpanded && (
                    <div className="text-[10px] text-emerald-300/90 font-mono truncate" dir="ltr">
                      → {normalizedTtsPreview}
                    </div>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">کلید API اختصاصی TTS (جدا از STT)</span>
                  <input
                    type="password"
                    dir="ltr"
                    value={config.ttsToken}
                    onChange={(e) => onChange({ ttsToken: e.target.value })}
                    placeholder="sk-..."
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">نام مدل TTS</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={config.ttsModel}
                    onChange={(e) => onChange({ ttsModel: e.target.value })}
                    placeholder="tts-1"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">گوینده (Voice)</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={config.ttsVoice}
                    onChange={(e) => onChange({ ttsVoice: e.target.value })}
                    placeholder="alloy / nova / shimmer"
                    className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-1.5 text-xs font-mono text-zinc-100"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ttsResponseMode: config.ttsResponseMode === "binary" ? "json-base64" : "binary",
                    })
                  }
                  className="rounded-xl bg-white/[0.06] px-3 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
                >
                  فرمت پاسخ: {config.ttsResponseMode === "binary" ? "باینری صوتی" : "JSON Base64"}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ttsUseCorsProxy: !config.ttsUseCorsProxy })}
                  className={`rounded-xl px-3 py-1.5 text-[11px] border cursor-pointer ${
                    config.ttsUseCorsProxy
                      ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
                      : "bg-white/[0.04] border-white/[0.1] text-zinc-300"
                  }`}
                >
                  پروکسی ضد-CORS: {config.ttsUseCorsProxy ? "روشن" : "خاموش"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTtsAdvanced((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-white/[0.1] cursor-pointer"
                >
                  <span>تنظیمات هدر TTS</span>
                  {showTtsAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>

              {showTtsAdvanced && (
                <div className="rounded-2xl bg-black/35 border border-white/[0.08] p-3 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">نام هدر احراز هویت</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.ttsAuthHeader}
                        onChange={(e) => onChange({ ttsAuthHeader: e.target.value })}
                        placeholder="Authorization"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">پیشوند کلید</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.ttsAuthPrefix}
                        onChange={(e) => onChange({ ttsAuthPrefix: e.target.value })}
                        placeholder="Bearer"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-zinc-400">مسیر Base64 در JSON</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={config.ttsResponsePath}
                        onChange={(e) => onChange({ ttsResponsePath: e.target.value })}
                        placeholder="audio"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2 py-1 text-[11px] font-mono text-zinc-100"
                      />
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={config.ttsExtraHeaders}
                    onChange={(e) => onChange({ ttsExtraHeaders: e.target.value })}
                    placeholder="هدرهای اضافه TTS (مثلاً xi-api-key: ...)"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/[0.1] px-2.5 py-1.5 text-[11px] font-mono text-zinc-100"
                  />
                </div>
              )}
            </div>
          )}

          {/* Live TTS playback test */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleTestTts}
              disabled={ttsTesting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{ttsTesting ? "در حال تولید صدا..." : "تست پخش صوتی TTS"}</span>
            </button>
            {ttsTestMsg && (
              <span className={`text-[11px] ${ttsTestMsg.ok ? "text-emerald-300" : "text-rose-300"}`}>
                {ttsTestMsg.text}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: FREE ONLINE & BROWSER SERVICES ================= */}
      {subTab === "free" && (
        <div className="space-y-4 animate-panel-in">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold text-zinc-100">اتصال‌های رایگان آنلاین و داخلی مرورگر</h3>
              <p className="text-[11px] text-zinc-400">
                سرویس‌های رایگان کاملاً از APIهای شخصی جدا شده‌اند تا وضعیت دسترسی و نیاز به کلید رایگان کاملاً شفاف باشد.
              </p>
            </div>
            <button
              type="button"
              onClick={onCheckFreeEndpoints}
              disabled={isCheckingFree}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3 w-3 ${isCheckingFree ? "animate-spin" : ""}`} />
              <span>{isCheckingFree ? "در حال اسکن..." : "بررسی زنده سرویس‌های رایگان"}</span>
            </button>
          </div>

          {/* Instant zero-key browser options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.08] p-3 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-100">
                  <span>تبدیل صوت به متن مرورگر (Web Speech)</span>
                  <span className="text-[10px] text-emerald-300">رایگان · بدون کلید</span>
                </div>
                <p className="text-[10.5px] text-zinc-400">
                  دیکته زنده سریع بدون مصرف توکن و بدون نیاز به ثبت‌نام.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChange({ activeEngine: "browser-live" });
                  setSubTab("stt");
                }}
                className="w-full rounded-xl bg-white/[0.08] py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.15] cursor-pointer"
              >
                {config.activeEngine === "browser-live" ? "فعال است (STT)" : "فعال‌سازی برای STT"}
              </button>
            </div>

            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.08] p-3 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-100">
                  <span>خواندن صوتی مرورگر (Speech Synthesis)</span>
                  <span className="text-[10px] text-emerald-300">رایگان · بدون کلید</span>
                </div>
                <p className="text-[10.5px] text-zinc-400">
                  پخش متن به صوت روی موتور داخلی ویندوز / مرورگر بدون هزینه.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChange({ ttsEngine: "browser-speech" });
                  setSubTab("tts");
                }}
                className="w-full rounded-xl bg-white/[0.08] py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.15] cursor-pointer"
              >
                {config.ttsEngine === "browser-speech" ? "فعال است (TTS)" : "فعال‌سازی برای TTS"}
              </button>
            </div>
          </div>

          {/* Live checked online free services */}
          {freeChecks.length > 0 ? (
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
              {freeChecks.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[11px]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-zinc-100 font-medium">
                      <span>{item.label}</span>
                      <span className={item.reachable ? "text-emerald-300" : "text-zinc-500"}>
                        {item.reachable
                          ? `· آنلاین${item.latencyMs ? ` (${item.latencyMs}ms)` : ""}`
                          : "· خارج از دسترس"}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-zinc-400">{item.note}</div>
                  </div>
                  {item.reachable && (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.preset === "cloud-default") {
                          onChange({ activeEngine: "cloud-default" });
                          setSubTab("stt");
                        } else if (item.preset === "browser-live") {
                          onChange({ activeEngine: "browser-live" });
                          setSubTab("stt");
                        } else if (item.preset !== "local-server") {
                          applyPreset(item.preset);
                        }
                      }}
                      className="rounded-lg bg-white/[0.09] px-2.5 py-1 text-[10.5px] text-zinc-100 hover:bg-white/[0.16] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {item.needsKey ? "اتصال با کلید رایگان" : "استفاده"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/[0.12] px-4 py-5 text-center text-[11px] text-zinc-400">
              روی «بررسی زنده سرویس‌های رایگان» بزنید تا وضعیت واقعی OpenRouter (:free)، Groq و HuggingFace همین الان تست شود.
            </div>
          )}
        </div>
      )}

      {/* Compact Token Usage Footer Strip (always visible in Engine hub) */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
            <Activity className="h-3.5 w-3.5 text-zinc-400" />
            <span>مصرف توکن و صوت</span>
          </div>
          <button
            type="button"
            onClick={onResetUsage}
            className="inline-flex items-center gap-1 text-[10.5px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>صفر کردن</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-right">
          {[
            { label: "کل توکن", val: fmtNum(usageStats.totalTokens) },
            { label: "STT / TTS / ویرایش", val: `${fmtNum(usageStats.byKind.stt)} · ${fmtNum(usageStats.byKind.tts)} · ${fmtNum(usageStats.byKind.transform)}` },
            { label: "دقیقه صوت", val: `${totalMin} min` },
            { label: "تعداد درخواست", val: fmtNum(usageStats.totalRequests) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white/[0.025] border border-white/[0.06] px-2.5 py-1.5"
            >
              <div className="text-[10px] text-zinc-400">{stat.label}</div>
              <div className="text-[11px] font-semibold font-mono tabular-nums text-zinc-100 mt-0.5 truncate" dir="ltr">
                {stat.val}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
