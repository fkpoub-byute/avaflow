import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileAudio,
  Keyboard,
  Languages,
  ListChecks,
  Mic,
  Pause,
  Play,
  Redo2,
  Replace,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  TextQuote,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import {
  LANGUAGE_OPTIONS,
  type AppearanceConfig,
  type EngineConfig,
  type LanguageCode,
  type TransformTask,
} from "../../types/app";
import {
  downloadTextFile,
  formatAsSrt,
  formatAsVtt,
  getActiveEngineBadge,
} from "../../utils/customProvider";
import {
  AUDIO_FILE_ACCEPT,
  MAX_AUDIO_DURATION_LABEL,
  MAX_AUDIO_FILE_SIZE_MB,
} from "../../utils/audioValidation";
import { copyToClipboard } from "../../utils/clipboard";
import { estimateReadingTimeLabel, normalizePersianText } from "../../utils/persianText";

interface StudioTabProps {
  currentText: string;
  onTextChange: (next: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  interimText: string;
  isRecording: boolean;
  isProcessing: boolean;
  processingLabel: string;
  recordingSeconds: number;
  lastDurationSec: number;
  lastLatencyMs: number;
  errorMessage: string | null;
  appearance: AppearanceConfig;
  onAppearanceChange: (patch: Partial<AppearanceConfig>) => void;
  engineConfig: EngineConfig;
  onEngineConfigChange: (patch: Partial<EngineConfig>) => void;
  onToggleRecord: () => void;
  onUploadFile: (file: File) => void;
  onTransform: (task: TransformTask, targetLang?: string) => Promise<void>;
  isTransforming: boolean;
  onReadAloud: () => Promise<void>;
  onStopSpeaking: () => void;
  isSpeaking: boolean;
  onNotify: (msg: string) => void;
  focusRemainingSec: number;
  focusRunning: boolean;
  focusTotalSec: number;
  onStartFocus: (minutes: number) => void;
  onToggleFocusPause: () => void;
  onResetFocus: () => void;
}

export function StudioTab({
  currentText,
  onTextChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  interimText,
  isRecording,
  isProcessing,
  processingLabel,
  recordingSeconds,
  lastDurationSec,
  lastLatencyMs,
  errorMessage,
  appearance,
  onAppearanceChange,
  engineConfig,
  onEngineConfigChange,
  onToggleRecord,
  onUploadFile,
  onTransform,
  isTransforming,
  onReadAloud,
  onStopSpeaking,
  isSpeaking,
  onNotify,
  focusRemainingSec,
  focusRunning,
  focusTotalSec,
  onStartFocus,
  onToggleFocusPause,
  onResetFocus,
}: StudioTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [translateTarget, setTranslateTarget] = useState("English");
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceWith, setReplaceWith] = useState("");
  const [showFocus, setShowFocus] = useState(false);

  const wordCount = useMemo(
    () => (currentText.trim() ? currentText.trim().split(/\s+/).length : 0),
    [currentText],
  );
  const charCount = currentText.length;
  const readingLabel = useMemo(() => estimateReadingTimeLabel(wordCount), [wordCount]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleCopy = async () => {
    if (!currentText.trim()) return;
    const ok = await copyToClipboard(currentText);
    if (ok) {
      setCopied(true);
      onNotify("متن در کلیپ‌بورد کپی شد");
      window.setTimeout(() => setCopied(false), 1600);
    } else {
      onNotify("کپی خودکار انجام نشد؛ متن را انتخاب و Ctrl+C بزنید");
    }
  };

  const handleInjectNow = async () => {
    if (!currentText.trim()) return;
    const bridge = window.avaflowDesktop;
    if (!bridge?.typeTextIntoActiveApp) {
      await handleCopy();
      return;
    }
    onNotify("در حال تزریق به آخرین برنامه فعال...");
    const res = await bridge.typeTextIntoActiveApp(currentText, {
      restoreClipboard: appearance.autoTypeRestoreClipboard ?? true,
      trailingSpace: appearance.autoTypeTrailingSpace ?? true,
    });
    if (res?.ok) {
      const target = res.targetProcess || res.targetTitle || "";
      onNotify(target ? `متن در «${target}» تزریق شد` : "متن در برنامه فعال تزریق شد");
    } else {
      onNotify(res?.error || "متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید)");
    }
  };

  const handleFixPersian = () => {
    if (!currentText.trim()) return;
    const fixed = normalizePersianText(currentText);
    if (fixed === currentText) {
      onNotify("نیم‌فاصله‌ها و حروف فارسی مرتب هستند");
    } else {
      onTextChange(fixed);
      onNotify("نیم‌فاصله و نگارش فارسی اصلاح شد (آفلاین)");
    }
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "gi");
    const matches = currentText.match(regex);
    if (!matches || matches.length === 0) {
      onNotify("موردی برای جایگزینی پیدا نشد");
      return;
    }
    onTextChange(currentText.replace(regex, replaceWith));
    onNotify(`${matches.length} مورد جایگزین شد`);
  };

  const handleExport = (kind: "txt" | "srt" | "vtt" | "md") => {
    if (!currentText.trim()) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "txt") {
      downloadTextFile(currentText, `ava-transcript-${stamp}.txt`);
    } else if (kind === "md") {
      downloadTextFile(
        `# متن تبدیل‌شده\n\n${currentText}\n`,
        `ava-transcript-${stamp}.md`,
        "text/markdown;charset=utf-8",
      );
    } else if (kind === "srt") {
      downloadTextFile(formatAsSrt(currentText, lastDurationSec), `ava-subtitles-${stamp}.srt`);
    } else {
      downloadTextFile(
        formatAsVtt(currentText, lastDurationSec),
        `ava-subtitles-${stamp}.vtt`,
        "text/vtt;charset=utf-8",
      );
    }
    onNotify(`خروجی ${kind.toUpperCase()} ذخیره شد`);
  };

  const focusActive = focusTotalSec > 0 && focusRemainingSec > 0;
  const activeBadge = useMemo(() => getActiveEngineBadge(engineConfig), [engineConfig]);
  const badgeColorMap = {
    emerald: { dot: "bg-emerald-400", text: "text-emerald-200", ring: "border-emerald-400/30 bg-emerald-500/10" },
    sky: { dot: "bg-sky-400", text: "text-sky-200", ring: "border-sky-400/30 bg-sky-500/10" },
    amber: { dot: "bg-amber-400", text: "text-amber-200", ring: "border-amber-400/30 bg-amber-500/10" },
    violet: { dot: "bg-violet-400", text: "text-violet-200", ring: "border-violet-400/30 bg-violet-500/10" },
  } as const;
  const badgeStyle = badgeColorMap[activeBadge.tone];

  return (
    <div className="space-y-3.5">
      {/* Clear Active Engine Indicator & 1-Click Switcher + Auto-Type Quick Toggles */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${badgeStyle.ring}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2 w-2 rounded-full shrink-0 ${badgeStyle.dot}`} />
          <span className={`text-[11px] font-semibold whitespace-nowrap ${badgeStyle.text}`}>
            موتور فعال: {activeBadge.shortLabel}
          </span>
          <span className="text-[11px] text-zinc-400 truncate max-w-[180px]" dir="ltr">
            {activeBadge.detailLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-0.5 rounded-lg bg-black/30 p-0.5 border border-white/[0.08]">
            {(
              [
                { id: "cloud-default", label: "ابری" },
                { id: "whisper-api", label: "API شخصی" },
                { id: "local-server", label: "مدل لوکال" },
              ] as const
            ).map((opt) => {
              const active = engineConfig.activeEngine === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onEngineConfigChange({ activeEngine: opt.id });
                    onNotify(`موتور تبدیل روی «${opt.label}» قرار گرفت`);
                  }}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !(appearance.autoTypeEnabled ?? true);
              onAppearanceChange({ autoTypeEnabled: next });
              onNotify(next ? "تایپ مستقیم در Word و برنامه‌های فعال روشن شد" : "تایپ مستقیم غیرفعال شد");
            }}
            title="هنگام استفاده از نسخه دسکتاپ، متن بلافاصله در Word، Chrome یا PowerPoint تایپ می‌شود"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              (appearance.autoTypeEnabled ?? true)
                ? "bg-emerald-500/20 border-emerald-400/35 text-emerald-100"
                : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
            }`}
          >
            <Keyboard className="h-3 w-3" />
            <span>تایپ مستقیم: {(appearance.autoTypeEnabled ?? true) ? "روشن" : "خاموش"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !(appearance.liveStreamInjectEnabled ?? true);
              onAppearanceChange({ liveStreamInjectEnabled: next });
              onNotify(
                next
                  ? "تزریق زنده حین صحبت روشن شد (بدون معطلی برای توقف یا تصحیح)"
                  : "تزریق زنده خاموش شد؛ متن پس از توقف ضبط ارسال می‌شود",
              );
            }}
            title="هنگام صحبت کردن، متن در لحظه تبدیل و مستقیم به برنامه فعال تزریق می‌شود"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              (appearance.liveStreamInjectEnabled ?? true)
                ? "bg-sky-500/20 border-sky-400/35 text-sky-100"
                : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
            }`}
          >
            <span>تزریق زنده: {(appearance.liveStreamInjectEnabled ?? true) ? "روشن" : "خاموش"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !(appearance.voicePunctuationEnabled ?? true);
              onAppearanceChange({ voicePunctuationEnabled: next });
              onNotify(next ? "تبدیل علائم نگارشی صوتی (نقطه، ویرگول، خط جدید) فعال شد" : "علائم نگارشی صوتی غیرفعال شد");
            }}
            title="تبدیل گفتاری «نقطه»، «ویرگول»، «علامت سوال» و «خط جدید» به علائم واقعی"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              (appearance.voicePunctuationEnabled ?? true)
                ? "bg-white/[0.13] border-white/25 text-zinc-100"
                : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
            }`}
          >
            <span>علائم صوتی</span>
          </button>
        </div>
      </div>
      {/* Top action strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRecord}
            disabled={isProcessing}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isRecording
                ? "bg-rose-500 text-white hover:bg-rose-400"
                : "bg-zinc-100 text-zinc-950 hover:bg-white"
            }`}
          >
            {isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
            <span>{isRecording ? `توقف ضبط (${formatTimer(recordingSeconds)})` : "شروع ضبط صدا"}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRecording || isProcessing}
            title={`فقط فایل صوتی · حداکثر ${MAX_AUDIO_FILE_SIZE_MB} مگابایت و ${MAX_AUDIO_DURATION_LABEL}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <FileAudio className="h-3.5 w-3.5" />
            <span>فایل صوتی</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={AUDIO_FILE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            onClick={() => setShowFocus((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              focusActive || showFocus
                ? "bg-white/[0.14] text-zinc-100"
                : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              {focusActive ? formatTimer(focusRemainingSec) : "تایمر تمرکز"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-lg bg-white/[0.05] p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="برگشت (Undo)"
              aria-label="برگشت به ویرایش قبل"
              className="rounded-md p-1.5 text-zinc-300 hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="جلو (Redo)"
              aria-label="بازگردانی ویرایش"
              className="rounded-md p-1.5 text-zinc-300 hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <select
            id="island-lang"
            aria-label="زبان تبدیل"
            value={engineConfig.language}
            onChange={(e) => onEngineConfigChange({ language: e.target.value as LanguageCode })}
            className="rounded-lg bg-white/[0.06] border border-white/[0.1] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-white/30 cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code} className="bg-zinc-900 text-zinc-100">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Collapsible Pomodoro / Focus Timer mini-panel */}
      {showFocus && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-2.5 animate-panel-in">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-200">تایمر تمرکز</span>
            {focusActive ? (
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {formatTimer(focusRemainingSec)}
              </span>
            ) : (
              <span className="text-[11px] text-zinc-400">زمان دلخواه را انتخاب کنید:</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {[5, 15, 25, 45].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onStartFocus(mins)}
                className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/[0.14] cursor-pointer tabular-nums"
              >
                {mins} دقیقه
              </button>
            ))}
            {focusActive && (
              <>
                <button
                  type="button"
                  onClick={onToggleFocusPause}
                  aria-label={focusRunning ? "توقف موقت" : "ادامه"}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white cursor-pointer"
                >
                  {focusRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onResetFocus}
                  aria-label="بازنشانی تایمر"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.08] text-zinc-300 hover:bg-white/[0.15] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Error banner */}
      {errorMessage && (
        <div className="rounded-xl bg-rose-500/12 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-200">
          {errorMessage}
        </div>
      )}

      {/* Main transcript canvas */}
      <div className="relative">
        <textarea
          value={currentText}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={
            isProcessing
              ? processingLabel
              : isRecording
                ? "در حال شنیدن صدای شما... پس از پایان، دکمه توقف را بزنید."
                : `روی «شروع ضبط صدا» بزنید، میانبر Ctrl+Space را فشار دهید، یا فقط فایل صوتی (حداکثر ${MAX_AUDIO_FILE_SIZE_MB} مگابایت / ${MAX_AUDIO_DURATION_LABEL}) را روی آیسلند رها کنید...`
          }
          rows={6}
          dir="auto"
          className="w-full resize-none rounded-2xl bg-white/[0.035] border border-white/[0.08] px-4 py-3 text-sm leading-7 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25 island-scroll transition-colors"
        />

        {interimText && (
          <div className="mt-1.5 text-xs text-zinc-400 leading-relaxed" dir="auto">
            پیش‌نمایش زنده: <span className="text-zinc-200">{interimText}</span>
          </div>
        )}
      </div>

      {/* Inline Find & Replace strip */}
      {showFind && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] p-2 animate-panel-in">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="عبارت مورد جستجو..."
            className="flex-1 min-w-[120px] rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <input
            type="text"
            value={replaceWith}
            onChange={(e) => setReplaceWith(e.target.value)}
            placeholder="جایگزین با..."
            className="flex-1 min-w-[120px] rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-[11px] font-medium text-zinc-950 hover:bg-white cursor-pointer whitespace-nowrap"
          >
            جایگزینی همه
          </button>
        </div>
      )}

      {/* Smart post-processing row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={!currentText.trim()}
          onClick={handleFixPersian}
          title="اصلاح خودکار نیم‌فاصله، ی/ک فارسی و فاصله علائم (آفلاین و بدون مصرف توکن)"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-1.5 text-[11px] text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="h-3 w-3" />
          <span>اصلاح نیم‌فاصله (آفلاین)</span>
        </button>

        <button
          type="button"
          disabled={!currentText.trim()}
          onClick={() => setShowFind((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 ${
            showFind ? "bg-white/[0.15] text-white" : "bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]"
          }`}
        >
          <Replace className="h-3 w-3" />
          <span>جایگزینی</span>
        </button>

        <button
          type="button"
          disabled={!currentText.trim() || isTransforming}
          onClick={() => onTransform("cleanup")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Wand2 className="h-3 w-3" />
          <span>حذف تپق</span>
        </button>
        <button
          type="button"
          disabled={!currentText.trim() || isTransforming}
          onClick={() => onTransform("punctuation")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <TextQuote className="h-3 w-3" />
          <span>نگارش</span>
        </button>
        <button
          type="button"
          disabled={!currentText.trim() || isTransforming}
          onClick={() => onTransform("formal")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>لحن رسمی</span>
        </button>
        <button
          type="button"
          disabled={!currentText.trim() || isTransforming}
          onClick={() => onTransform("bullets")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ListChecks className="h-3 w-3" />
          <span>نکات کلیدی</span>
        </button>
        <button
          type="button"
          disabled={!currentText.trim() || isTransforming}
          onClick={() => onTransform("summarize")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>خلاصه</span>
        </button>
        <div className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-1.5 py-1">
          <select
            value={translateTarget}
            onChange={(e) => setTranslateTarget(e.target.value)}
            className="bg-transparent text-[11px] text-zinc-300 focus:outline-none cursor-pointer"
          >
            <option value="English" className="bg-zinc-900">English</option>
            <option value="Persian" className="bg-zinc-900">فارسی</option>
          </select>
          <button
            type="button"
            disabled={!currentText.trim() || isTransforming}
            onClick={() => onTransform("translate", translateTarget)}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-100 hover:bg-white/10 disabled:opacity-35 whitespace-nowrap cursor-pointer"
          >
            <Languages className="h-3 w-3" />
            <span>ترجمه</span>
          </button>
        </div>
      </div>

      {/* Bottom metadata & export controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
          <span>{wordCount} کلمه</span>
          <span aria-hidden="true">·</span>
          <span>{charCount} نویسه</span>
          {readingLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{readingLabel}</span>
            </>
          )}
          {lastLatencyMs > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{(lastLatencyMs / 1000).toFixed(2)}s</span>
            </>
          )}
          {isTransforming && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-200">در حال اعمال ویرایش...</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isSpeaking ? (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/35 px-2.5 py-1.5 text-[11px] text-rose-200 hover:bg-rose-500/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>توقف پخش</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!currentText.trim()}
              onClick={onReadAloud}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>پخش صوتی</span>
            </button>
          )}

          {typeof window !== "undefined" && window.avaflowDesktop?.typeTextIntoActiveApp && (
            <button
              type="button"
              disabled={!currentText.trim()}
              onClick={handleInjectNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-1.5 text-[11px] text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="تزریق مستقیم متن به آخرین برنامه یا نوار آدرس مرورگر"
            >
              <Send className="h-3.5 w-3.5" />
              <span>تزریق</span>
            </button>
          )}

          <button
            type="button"
            disabled={!currentText.trim()}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "کپی شد" : "کپی"}</span>
          </button>

          <div className="inline-flex items-center gap-0.5 rounded-lg bg-white/[0.06] p-0.5">
            {(["txt", "srt", "vtt", "md"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled={!currentText.trim()}
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] uppercase font-mono text-zinc-300 hover:bg-white/10 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
              >
                <Download className="h-2.5 w-2.5" />
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
