import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  FolderArchive,
  Gamepad2,
  Keyboard,
  Layers,
  Mic,
  PauseCircle,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import type { AppearanceConfig, EngineConfig } from "../../types/app";

interface WindowsTabProps {
  appearance: AppearanceConfig;
  engine: EngineConfig;
  onAppearanceChange: (patch: Partial<AppearanceConfig>) => void;
  onNotify?: (msg: string) => void;
}

const COMMON_GAME_PRESETS = [
  { exe: "cs2.exe", label: "CS2" },
  { exe: "valorant.exe", label: "Valorant" },
  { exe: "GTA5.exe", label: "GTA V" },
  { exe: "FortniteClient-Win64-Shipping.exe", label: "Fortnite" },
  { exe: "dota2.exe", label: "Dota 2" },
  { exe: "eldenring.exe", label: "Elden Ring" },
  { exe: "javaw.exe", label: "Minecraft" },
  { exe: "obs64.exe", label: "OBS" },
  { exe: "vlc.exe", label: "VLC" },
];

export function WindowsTab({ appearance, onAppearanceChange, onNotify }: WindowsTabProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoStart, setAutoStart] = useState(false);
  const [autoStartBusy, setAutoStartBusy] = useState(false);
  const [autoStartError, setAutoStartError] = useState<string | null>(null);

  const [newAppInput, setNewAppInput] = useState("");
  const [runningApps, setRunningApps] = useState<string[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [hiddenByApp, setHiddenByApp] = useState<string | null>(null);
  const [typeTesting, setTypeTesting] = useState(false);

  const isDesktop =
    typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);

  const excludedApps = appearance.excludedApps ?? [];
  const islandPaused = Boolean(appearance.islandPaused);
  const autoTypeEnabled = appearance.autoTypeEnabled ?? true;
  const autoTypeRestoreClipboard = appearance.autoTypeRestoreClipboard ?? true;
  const autoTypeTrailingSpace = appearance.autoTypeTrailingSpace ?? true;

  useEffect(() => {
    if (!isDesktop || !window.avaflowDesktop) return;
    const bridge = window.avaflowDesktop;
    let cancelled = false;
    if (bridge.getStartAtLogin) {
      bridge
        .getStartAtLogin()
        .then((enabled) => {
          if (!cancelled) setAutoStart(Boolean(enabled));
        })
        .catch(() => {});
    }
    const unsubRules = bridge.onRulesStatus?.((status) => {
      if (!cancelled) setHiddenByApp(status.hiddenByApp || null);
    });
    return () => {
      cancelled = true;
      unsubRules?.();
    };
  }, [isDesktop]);

  const normalizeExe = (raw: string) => {
    const clean = raw.trim().replace(/^["']|["']$/g, "");
    if (!clean) return "";
    const parts = clean.split(/[\\/]/);
    const file = parts[parts.length - 1].trim();
    if (!file) return "";
    return file.includes(".") ? file : `${file}.exe`;
  };

  const addExcludedApp = (raw: string) => {
    const normalized = normalizeExe(raw);
    if (!normalized) return;
    if (excludedApps.some((x) => x.toLowerCase() === normalized.toLowerCase())) {
      onNotify?.(`«${normalized}» قبلاً در لیست مخفی‌سازی ثبت شده است`);
      return;
    }
    onAppearanceChange({ excludedApps: [...excludedApps, normalized] });
    setNewAppInput("");
    onNotify?.(`آیسلند هنگام اجرای ${normalized} مخفی می‌شود`);
  };

  const removeExcludedApp = (exe: string) => {
    onAppearanceChange({
      excludedApps: excludedApps.filter((x) => x.toLowerCase() !== exe.toLowerCase()),
    });
  };

  const handleLoadRunningApps = async () => {
    const bridge = window.avaflowDesktop;
    if (!bridge?.listRunningApps) {
      onNotify?.("اسکن برنامه‌های باز در نسخه نصب‌شده ویندوز (.EXE) فعال است");
      return;
    }
    setLoadingApps(true);
    try {
      const list = await bridge.listRunningApps();
      setRunningApps(Array.isArray(list) ? list : []);
      if (!list || list.length === 0) {
        onNotify?.("برنامه در حال اجرای دیگری شناسایی نشد");
      }
    } catch {
      onNotify?.("خطا در خواندن لیست برنامه‌های باز");
    } finally {
      setLoadingApps(false);
    }
  };

  const handleTestAutoType = () => {
    const typeFn = window.avaflowDesktop?.typeTextIntoActiveApp;
    if (!typeFn) {
      onNotify?.("تایپ مستقیم داخل Word و برنامه‌ها در نسخه دسکتاپ ویندوز (.EXE) کار می‌کند");
      return;
    }
    if (typeTesting) return;
    setTypeTesting(true);
    onNotify?.("تا ۲.۵ ثانیه آینده داخل Word یا Notepad کلیک کنید...");
    window.setTimeout(async () => {
      try {
        const res = await typeFn("سلام! تست تایپ مستقیم آوا آیسلند موفق بود.", {
          restoreClipboard: autoTypeRestoreClipboard,
          trailingSpace: autoTypeTrailingSpace,
        });
        if (res?.ok) {
          onNotify?.("متن تست با موفقیت در برنامه فعال تایپ شد");
        } else {
          onNotify?.(res?.error || "خطا در تایپ مستقیم در برنامه فعال");
        }
      } catch {
        onNotify?.("خطا در تایپ مستقیم در برنامه فعال");
      } finally {
        setTypeTesting(false);
      }
    }, 2500);
  };

  const handleToggleAutoStart = async () => {
    const bridge = window.avaflowDesktop;
    if (!bridge || autoStartBusy) return;
    const next = !autoStart;
    setAutoStartBusy(true);
    setAutoStartError(null);
    try {
      const res = await bridge.setStartAtLogin(next);
      if (res && typeof res === "object" && "ok" in res && !res.ok) {
        setAutoStartError(res.error || "خطا در تغییر تنظیمات راه‌اندازی خودکار.");
      } else {
        setAutoStart(
          res && typeof res === "object" && typeof res.enabled === "boolean"
            ? res.enabled
            : next,
        );
      }
    } catch (err) {
      setAutoStartError(
        err instanceof Error ? err.message : "خطا در تغییر تنظیمات راه‌اندازی خودکار.",
      );
    } finally {
      setAutoStartBusy(false);
    }
  };

  const handleDownloadPackage = async () => {
    setDownloading(true);
    setError(null);
    setDownloaded(false);
    try {
      const res = await fetch("/api/export/windows-package");
      if (!res.ok) {
        const raw = await res.text().catch(() => "");
        let serverMsg = "";
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          serverMsg = parsed.error || "";
        } catch {
          serverMsg = "";
        }
        throw new Error(
          serverMsg || `خطا در آماده‌سازی فایل نصب ویندوز (کد ${res.status}).`,
        );
      }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!ct.includes("zip") && !ct.includes("octet-stream")) {
        throw new Error("پاسخ سرور فایل ZIP معتبر نبود. لطفاً صفحه را رفرش کنید و دوباره امتحان کنید.");
      }
      const blob = await res.blob();
      if (blob.size < 1000) {
        throw new Error("فایل دانلودشده ناقص است. دوباره تلاش کنید.");
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "AvaFlow-Windows-Desktop.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDownloaded(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در دانلود پکیج دسکتاپ ویندوز.",
      );
    } finally {
      setDownloading(false);
    }
  };

  const sharedRulesSection = (
    <>
      {/* Direct Auto-Typing into Word & Any Active App */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                تایپ مستقیم در Word و برنامه‌های فعال
              </div>
              <div className="text-[11px] text-zinc-400">
                متن تبدیل‌شده بدون نیاز به کپی و پیست، دقیقاً در محل نشانگر برنامه باز تایپ می‌شود
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAppearanceChange({ autoTypeEnabled: !autoTypeEnabled })}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              autoTypeEnabled
                ? "bg-emerald-500/20 border-emerald-400/35 text-emerald-100"
                : "bg-white/[0.04] border-white/[0.1] text-zinc-300"
            }`}
          >
            {autoTypeEnabled ? "فعال" : "غیرفعال"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onAppearanceChange({ autoTypeRestoreClipboard: !autoTypeRestoreClipboard })
            }
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
              autoTypeRestoreClipboard
                ? "bg-white/[0.09] border-white/25 text-zinc-100"
                : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
            }`}
          >
            <span className="truncate">بازگردانی کلیپ‌بورد قبلی پس از تایپ</span>
            <span className="font-mono text-[10px] shrink-0">
              {autoTypeRestoreClipboard ? "روشن" : "خاموش"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onAppearanceChange({ autoTypeTrailingSpace: !autoTypeTrailingSpace })}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
              autoTypeTrailingSpace
                ? "bg-white/[0.09] border-white/25 text-zinc-100"
                : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
            }`}
          >
            <span className="truncate">افزودن فاصله خودکار در انتها</span>
            <span className="font-mono text-[10px] shrink-0">
              {autoTypeTrailingSpace ? "روشن" : "خاموش"}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[10px] text-zinc-500">
            پشتیبانی کامل از فارسی (RTL)، Word، Notepad، Telegram، Chrome و VS Code
          </span>
          <button
            type="button"
            disabled={typeTesting}
            onClick={handleTestAutoType}
            className="rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.13] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {typeTesting ? "منتظر کلیک در Word/Notepad..." : "تست تایپ خودکار"}
          </button>
        </div>
      </div>

      {/* Game Mode & App Exclusion Rules */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-sky-400 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                حالت بازی و مخفی‌سازی خودکار در برنامه‌های انتخابی
              </div>
              <div className="text-[11px] text-zinc-400">
                اگر هر یک از برنامه‌ها یا بازی‌های زیر باز باشد، آیسلند تحت هیچ شرایطی نمایش داده نمی‌شود
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !islandPaused;
              onAppearanceChange({ islandPaused: next });
              onNotify?.(
                next
                  ? "حالت بازی (مخفی موقت آیسلند) فعال شد"
                  : "آیسلند مجدداً فعال شد",
              );
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              islandPaused
                ? "bg-amber-500/20 border-amber-400/35 text-amber-100"
                : "bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.09]"
            }`}
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>{islandPaused ? "حالت بازی روشن" : "مخفی موقت"}</span>
          </button>
        </div>

        {hiddenByApp && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 px-3 py-2 text-[11px] text-amber-100">
            آیسلند هم‌اکنون به‌دلیل باز بودن <span dir="ltr" className="font-mono font-semibold">{hiddenByApp}</span> به‌صورت خودکار مخفی است.
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addExcludedApp(newAppInput);
          }}
          className="flex flex-wrap items-center gap-1.5"
        >
          <input
            type="text"
            dir="ltr"
            value={newAppInput}
            onChange={(e) => setNewAppInput(e.target.value)}
            placeholder="نام فایل اجرایی، مثلاً: cs2.exe یا valorant.exe"
            className="flex-1 min-w-[180px] rounded-xl bg-white/[0.05] border border-white/[0.1] px-3 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-500 placeholder:font-sans focus:outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>افزودن</span>
          </button>
          <button
            type="button"
            onClick={handleLoadRunningApps}
            disabled={loadingApps}
            className="inline-flex items-center gap-1 rounded-xl bg-white/[0.07] border border-white/[0.1] px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingApps ? "animate-spin" : ""}`} />
            <span>خواندن برنامه‌های باز</span>
          </button>
        </form>

        {/* Active running apps picker (Electron) */}
        {runningApps.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] text-zinc-400">
              برنامه‌های در حال اجرا (برای مخفی‌سازی کلیک کنید):
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto island-scroll">
              {runningApps.map((app) => {
                const already = excludedApps.some((x) => x.toLowerCase() === app.toLowerCase());
                return (
                  <button
                    key={app}
                    type="button"
                    onClick={() => (already ? removeExcludedApp(app) : addExcludedApp(app))}
                    dir="ltr"
                    className={`rounded-lg px-2 py-1 text-[10px] font-mono border transition-colors cursor-pointer ${
                      already
                        ? "bg-sky-500/20 border-sky-400/35 text-sky-100"
                        : "bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.1]"
                    }`}
                  >
                    {already ? "✓ " : "+ "}
                    {app}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick game presets */}
        <div className="space-y-1.5">
          <div className="text-[10px] text-zinc-400">افزودن سریع بازی‌ها و برنامه‌های رایج:</div>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_GAME_PRESETS.map((preset) => {
              const added = excludedApps.some(
                (x) => x.toLowerCase() === preset.exe.toLowerCase(),
              );
              return (
                <button
                  key={preset.exe}
                  type="button"
                  onClick={() => (added ? removeExcludedApp(preset.exe) : addExcludedApp(preset.exe))}
                  className={`rounded-lg px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    added
                      ? "bg-sky-500/20 border-sky-400/35 text-sky-100"
                      : "bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:bg-white/[0.09]"
                  }`}
                >
                  {added ? "✓ " : "+ "}
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected excluded list */}
        <div className="pt-2 border-t border-white/[0.07]">
          {excludedApps.length === 0 ? (
            <div className="text-[11px] text-zinc-500">
              هنوز برنامه‌ای برای مخفی‌سازی خودکار اضافه نشده است.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {excludedApps.map((exe) => (
                <span
                  key={exe}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/12 border border-rose-400/25 px-2.5 py-1 text-[11px] text-rose-100 font-mono"
                  dir="ltr"
                >
                  <span>{exe}</span>
                  <button
                    type="button"
                    onClick={() => removeExcludedApp(exe)}
                    aria-label={`حذف ${exe}`}
                    className="rounded hover:bg-white/15 p-0.5 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );

  if (isDesktop && window.avaflowDesktop) {
    const bridge = window.avaflowDesktop;
    return (
      <div className="space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>نسخه دسکتاپ ویندوز AvaFlow فعال است</span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400" dir="ltr">
              Transparent Overlay
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            شما در حال استفاده از اپلیکیشن واقعی دسکتاپ روی ویندوز هستید.
            میانبر سراسری <span dir="ltr" className="font-mono text-zinc-200">Ctrl + Space</span> در
            تمام برنامه‌ها فعال است و آیکون AvaFlow کنار ساعت ویندوز قرار دارد.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => bridge.openMicSettings()}
            className="flex items-center justify-center gap-2 rounded-xl bg-white/[0.07] border border-white/[0.1] px-3 py-2.5 text-xs text-zinc-100 hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5" />
            <span>تنظیمات میکروفون ویندوز</span>
          </button>

          <button
            type="button"
            onClick={handleToggleAutoStart}
            disabled={autoStartBusy}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors cursor-pointer disabled:opacity-60 ${
              autoStart
                ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
                : "bg-white/[0.07] border-white/[0.1] text-zinc-100 hover:bg-white/[0.12]"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Check className={`h-3.5 w-3.5 shrink-0 ${autoStart ? "opacity-100" : "opacity-35"}`} />
              <span className="truncate">راه‌اندازی خودکار با ویندوز</span>
            </span>
            <span className="text-[10px] font-mono shrink-0">
              {autoStart ? "فعال" : "غیرفعال"}
            </span>
          </button>
        </div>

        {autoStartError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-3 py-2 text-[11px] text-rose-200">
            {autoStartError}
          </div>
        )}

        {sharedRulesSection}

        <div className="text-[11px] leading-relaxed text-zinc-400">
          وضعیت فعلی اجرای خودکار هنگام روشن شدن ویندوز:{" "}
          <span className={autoStart ? "text-emerald-300 font-medium" : "text-zinc-200 font-medium"}>
            {autoStart ? "فعال" : "غیرفعال"}
          </span>{" "}
          (هماهنگ با منوی راست‌کلیک آیکون کنار ساعت).
        </div>

        <div className="pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => bridge.quitApp()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-400/25 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/25 transition-colors cursor-pointer"
          >
            <Power className="h-3.5 w-3.5" />
            <span>خروج کامل از AvaFlow</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
            <Layers className="h-4 w-4 text-emerald-400" />
            <span>نسخه واقعی دسکتاپ ویندوز (.EXE)</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400" dir="ltr">
            Electron · NSIS Setup
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-400">
          این پکیج دقیقاً <span className="text-zinc-200 font-medium">همین رابط کاربری واقعی پیش‌نمایش</span> را
          داخل یک پنجره‌ی کاملاً شفاف، بدون کادر و همیشه در بالای صفحه‌ی ویندوز بسته‌بندی می‌کند.
          با دانلود و اجرای فایل سازنده، نصاب <span dir="ltr" className="font-mono">AvaFlow-Setup.exe</span> ساخته می‌شود.
        </p>
      </div>

      {/* Primary One-Click ZIP Download */}
      <button
        type="button"
        onClick={handleDownloadPackage}
        disabled={downloading}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-3 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
      >
        {downloaded ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <FolderArchive className="h-4 w-4" />
        )}
        <span>
          {downloading
            ? "در حال بسته‌بندی رابط کاربری واقعی..."
            : downloaded
              ? "دانلود شد! AvaFlow-Windows-Desktop.zip"
              : "دانلود پکیج دسکتاپ ویندوز (AvaFlow-Windows-Desktop.zip)"}
        </span>
      </button>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-3 py-2 text-[11px] text-rose-200">
          {error}
        </div>
      )}

      {sharedRulesSection}

      {/* Clean 3-step build guide */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2">
        <div className="text-[11px] font-semibold text-zinc-200">
          ساخت فایل نصاب AvaFlow-Setup.exe روی ویندوز (فقط ۳ قدم ساده):
        </div>
        <ol className="space-y-1.5 text-[11px] text-zinc-300 leading-relaxed list-decimal list-inside">
          <li>
            فایل <span dir="ltr" className="font-mono text-zinc-100">AvaFlow-Windows-Desktop.zip</span> را
            در یک پوشه خالی (مثلاً <span dir="ltr" className="font-mono">D:\AvaFlow</span>) استخراج کنید.
          </li>
          <li>
            روی فایل <span dir="ltr" className="font-mono text-zinc-100">Build_AvaFlow_EXE.bat</span> دابل‌کلیک کنید
            (اگر Node.js نصب نباشد خودش پیشنهاد نصب می‌دهد).
          </li>
          <li>
            در پایان، فایل نصاب <span dir="ltr" className="font-mono text-emerald-300">dist-exe\AvaFlow-Setup.exe</span> ساخته می‌شود؛
            نصب کنید تا شورتکات دسکتاپ و منوی استارت هم اضافه شود.
          </li>
        </ol>
      </div>

      {/* Preview floating mode button */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-400">
        <span>برای دیدن ظاهر دقیق حالت شناور دسکتاپ قبل از دانلود:</span>
        <a
          href="/?desktop=1"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-zinc-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap"
        >
          <span>پیش‌نمایش حالت شناور</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      </div>

      {/* Key guarantees */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-zinc-300 pt-2 border-t border-white/[0.07]">
        <div>· تایپ مستقیم در Word و هر برنامه باز</div>
        <div>· مخفی‌سازی خودکار هنگام اجرای بازی‌ها</div>
        <div>· پنجره کاملاً شفاف و عبور کلیک روی سایر برنامه‌ها</div>
        <div>· همیشه در بالا + باز ماندن طولانی پس از هاور</div>
        <div>· راه‌اندازی خودکار با ویندوز (قابل فعال/غیرفعال‌سازی)</div>
        <div>· میانبر سراسری Ctrl+Space + آیکون System Tray</div>
        <div>· نصب موتور Whisper و دانلود مدل لوکال داخل برنامه</div>
        <div>· مصرف بسیار کم رم و پردازنده با کش داخلی و Eco Mode</div>
      </div>
    </div>
  );
}
