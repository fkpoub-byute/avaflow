import { useMemo, useRef, useState } from "react";
import { ArrowUpLeft, Check, Copy, Download, Pin, Search, Trash2, Upload } from "lucide-react";
import type { TranscriptEntry } from "../../types/app";
import { copyToClipboard } from "../../utils/clipboard";
import { downloadTextFile, formatAsSrt } from "../../utils/customProvider";

interface HistoryTabProps {
  entries: TranscriptEntry[];
  onLoadEntry: (entry: TranscriptEntry) => void;
  onTogglePin: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onImportEntries: (entries: TranscriptEntry[]) => void;
  onNotify: (msg: string) => void;
}

const ENGINE_LABELS: Record<TranscriptEntry["engine"], string> = {
  "cloud-default": "موتور ابری",
  "whisper-api": "API سفارشی",
  "local-server": "سرور لوکال",
  "browser-live": "دیکته مرورگر",
};

type FilterMode = "all" | "pinned" | TranscriptEntry["engine"];

export function HistoryTab({
  entries,
  onLoadEntry,
  onTogglePin,
  onDeleteEntry,
  onClearAll,
  onImportEntries,
  onNotify,
}: HistoryTabProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    let words = 0;
    let totalSec = 0;
    for (const e of entries) {
      if (e.text.trim()) words += e.text.trim().split(/\s+/).length;
      totalSec += e.durationSec || 0;
    }
    return { count: entries.length, words, totalSec };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
      .filter((e) => {
        if (filter === "pinned" && !e.pinned) return false;
        if (filter !== "all" && filter !== "pinned" && e.engine !== filter) return false;
        if (q && !e.text.toLowerCase().includes(q) && !(e.fileName || "").toLowerCase().includes(q)) return false;
        return true;
      });
  }, [entries, query, filter]);

  const handleCopy = async (e: TranscriptEntry) => {
    const ok = await copyToClipboard(e.text);
    if (ok) {
      setCopiedId(e.id);
      onNotify("متن در کلیپ‌بورد کپی شد");
      window.setTimeout(() => setCopiedId(null), 1400);
    } else {
      onNotify("خطا در کپی متن");
    }
  };

  const handleExportAll = () => {
    const payload = JSON.stringify(entries, null, 2);
    downloadTextFile(
      payload,
      `avaflow-history-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json",
    );
    onNotify("پشتیبان تاریخچه ذخیره شد");
  };

  const handleImportFile = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("فرمت نامعتبر");
      const valid = parsed.filter(
        (x): x is TranscriptEntry => Boolean(x && typeof x.id === "string" && typeof x.text === "string"),
      );
      if (valid.length === 0) throw new Error("موردی یافت نشد");
      onImportEntries(valid);
      onNotify(`${valid.length} مورد از پشتیبان بازیابی شد`);
    } catch {
      onNotify("فایل پشتیبان تاریخچه معتبر نیست");
    }
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3200);
      return;
    }
    setConfirmClear(false);
    onClearAll();
    onNotify("تاریخچه پاکسازی شد");
  };

  const formatDuration = (sec: number) => {
    if (sec < 60) return `${sec} ثانیه`;
    const m = Math.floor(sec / 60);
    return `${m} دقیقه`;
  };

  return (
    <div className="space-y-3">
      {/* Compact statistics strip */}
      {entries.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums px-1">
          <div className="flex flex-wrap items-center gap-2">
            <span>{stats.count} مورد ثبت‌شده</span>
            <span aria-hidden="true">·</span>
            <span>{stats.words.toLocaleString("fa-IR")} کلمه</span>
            {stats.totalSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatDuration(stats.totalSec)} صوت</span>
              </>
            )}
          </div>
          <span className="text-[10px] text-zinc-500">ذخیره‌سازی ۱۰۰٪ محلی روی سیستم شما</span>
        </div>
      )}

      {/* Search + filter + backup controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-3.5 w-3.5 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در متن‌های تبدیل‌شده..."
            className="w-full rounded-xl bg-white/[0.04] border border-white/[0.09] pr-9 pl-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="فیلتر تاریخچه"
            value={filter}
            onChange={(e) => setFilter(e.target.value as FilterMode)}
            className="rounded-lg bg-white/[0.05] border border-white/[0.09] px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-zinc-900">همه ({entries.length})</option>
            <option value="pinned" className="bg-zinc-900">سنجاق‌شده</option>
            <option value="cloud-default" className="bg-zinc-900">موتور ابری</option>
            <option value="whisper-api" className="bg-zinc-900">API سفارشی</option>
            <option value="local-server" className="bg-zinc-900">سرور لوکال</option>
            <option value="browser-live" className="bg-zinc-900">دیکته مرورگر</option>
          </select>

          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            title="بازیابی تاریخچه از فایل JSON"
            className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3 w-3" />
            <span>ورود</span>
          </button>

          {entries.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>پشتیبان</span>
              </button>
              <button
                type="button"
                onClick={handleClearClick}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                  confirmClear
                    ? "bg-rose-500 text-white font-medium"
                    : "bg-white/[0.05] text-zinc-400 hover:text-rose-300"
                }`}
              >
                <Trash2 className="h-3 w-3" />
                <span>{confirmClear ? "مطمئنید؟" : "پاکسازی"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center space-y-1">
          <div className="text-xs font-medium text-zinc-300">موردی برای نمایش وجود ندارد</div>
          <p className="text-[11px] text-zinc-500">
            پس از ضبط صدا یا بارگذاری فایل صوتی، متن‌های تبدیل‌شده به‌صورت خودکار این‌جا ذخیره می‌شوند.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-2xl overflow-hidden">
          {filtered.map((entry) => (
            <div key={entry.id} className="p-3 hover:bg-white/[0.03] transition-colors space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs leading-relaxed text-zinc-100 line-clamp-2 flex-1" dir="auto">
                  {entry.text}
                </p>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTogglePin(entry.id)}
                    aria-label="سنجاق کردن"
                    className={`p-1.5 rounded-lg hover:bg-white/[0.08] cursor-pointer ${
                      entry.pinned ? "text-amber-300" : "text-zinc-500"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(entry)}
                    aria-label="کپی متن"
                    className="p-1.5 rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
                  >
                    {copiedId === entry.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(formatAsSrt(entry.text, entry.durationSec), `ava-${entry.id}.srt`);
                      onNotify("زیرنویس SRT دانلود شد");
                    }}
                    title="خروجی SRT"
                    className="px-1.5 py-1 rounded-lg text-[10px] font-mono text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
                  >
                    SRT
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadEntry(entry)}
                    aria-label="باز کردن در ویرایشگر"
                    className="p-1.5 rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
                  >
                    <ArrowUpLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="حذف مورد"
                    className="p-1.5 rounded-lg text-zinc-500 hover:bg-white/[0.08] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 tabular-nums">
                <span>{entry.createdAt}</span>
                <span aria-hidden="true">·</span>
                <span>{ENGINE_LABELS[entry.engine]}</span>
                {entry.durationSec > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{entry.durationSec} ثانیه</span>
                  </>
                )}
                {entry.latencyMs > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{(entry.latencyMs / 1000).toFixed(2)}s</span>
                  </>
                )}
                {entry.fileName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[180px]" dir="ltr">{entry.fileName}</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
