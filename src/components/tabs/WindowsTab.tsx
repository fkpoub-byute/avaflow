import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  FolderArchive,
  Gamepad2,
  Headphones,
  Keyboard,
  Layers,
  Lock,
  Mic,
  Monitor,
  PauseCircle,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";
import type { AppearanceConfig, EngineConfig } from "../../types/app";
import type { DesktopDisplayInfo, DesktopUpdaterStatus } from "../../types/desktop";
import { APP_VERSION, GITHUB_REPO_URL } from "../../utils/diagnostics";

interface WindowsTabProps {
  appearance: AppearanceConfig;
  engine: EngineConfig;
  onAppearanceChange: (patch: Partial<AppearanceConfig>) => void;
  onOpenOnboarding?: () => void;
  onOpenInfo?: () => void;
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

const HOTKEY_PRESETS = [
  { accel: "CommandOrControl+Space", label: "Ctrl + Space" },
  { accel: "CommandOrControl+Shift+Space", label: "Ctrl + Shift + Space" },
  { accel: "Alt+Space", label: "Alt + Space" },
  { accel: "CommandOrControl+Alt+V", label: "Ctrl + Alt + V" },
];

function acceleratorFromKeyEvent(e: React.KeyboardEvent): { accel: string; label: string } | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;
  const mods: string[] = [];
  const labelMods: string[] = [];
  if (e.ctrlKey || e.metaKey) {
    mods.push("CommandOrControl");
    labelMods.push("Ctrl");
  }
  if (e.altKey) {
    mods.push("Alt");
    labelMods.push("Alt");
  }
  if (e.shiftKey) {
    mods.push("Shift");
    labelMods.push("Shift");
  }
  if (mods.length === 0) return null;

  let key = e.code.replace(/^Key/, "").replace(/^Digit/, "");
  if (e.code === "Space") key = "Space";
  else if (e.code.startsWith("F") && e.code.length <= 3) key = e.code;
  else if (key.length > 1) return null;

  return {
    accel: [...mods, key].join("+"),
    label: [...labelMods, key].join(" + "),
  };
}

export function WindowsTab({
  appearance,
  onAppearanceChange,
  onOpenOnboarding,
  onOpenInfo,
  onNotify,
}: WindowsTabProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [autoStartBusy, setAutoStartBusy] = useState(false);
  const [autoStartError, setAutoStartError] = useState<string | null>(null);

  const [newAppInput, setNewAppInput] = useState("");
  const [runningApps, setRunningApps] = useState<string[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [hiddenByApp, setHiddenByApp] = useState<string | null>(null);
  const [hiddenByFullscreen, setHiddenByFullscreen] = useState(false);
  const [typeTesting, setTypeTesting] = useState(false);

  // Hotkey recorder
  const [recordingHotkey, setRecordingHotkey] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);

  // Displays & DPI
  const [displays, setDisplays] = useState<DesktopDisplayInfo[]>([]);

  // Security status
  const [secBackend, setSecBackend] = useState<string>("");

  // GitHub auto-updater
  const [updater, setUpdater] = useState<DesktopUpdaterStatus>({
    state: "idle",
    currentVersion: APP_VERSION,
  });

  const isDesktop =
    typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);

  const excludedApps = appearance.excludedApps ?? [];
  const islandPaused = Boolean(appearance.islandPaused);
  const autoHideFullscreen = Boolean(appearance.autoHideFullscreen);
  const autoTypeEnabled = appearance.autoTypeEnabled ?? true;
  const autoTypeRestoreClipboard = appearance.autoTypeRestoreClipboard ?? true;
  const autoTypeTrailingSpace = appearance.autoTypeTrailingSpace ?? true;
  const autoUpdateEnabled = appearance.autoUpdateEnabled ?? true;
  const detectMusic = appearance.detectMusic ?? true;
  const detectNetworkVpn = appearance.detectNetworkVpn ?? true;
  const targetDisplayId = appearance.targetDisplayId || "primary";

  useEffect(() => {
    if (!isDesktop || !window.avaflowDesktop) return;
    const bridge = window.avaflowDesktop;
    let cancelled = false;
    bridge.getStartAtLogin?.().then((enabled) => {
      if (!cancelled) setAutoStart(Boolean(enabled));
    }).catch(() => {});
    bridge.listDisplays?.().then((list) => {
      if (!cancelled && Array.isArray(list)) setDisplays(list);
    }).catch(() => {});
    bridge.getSecurityStatus?.().then((s) => {
      if (!cancelled && s) setSecBackend(s.encrypted ? s.backend : "unavailable");
    }).catch(() => {});

    const unsubRules = bridge.onRulesStatus?.((status) => {
      if (!cancelled) {
        setHiddenByApp(status.hiddenByApp || null);
        setHiddenByFullscreen(Boolean(status.hiddenByFullscreen));
      }
    });
    const unsubUpd = bridge.onUpdaterStatus?.((st) => {
      if (!cancelled && st) setUpdater(st);
    });
    return () => {
      cancelled = true;
      unsubRules?.();
      unsubUpd?.();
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
    onNotify?.(`آوا فلو هنگام اجرای ${normalized} مخفی می‌شود`);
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
      onNotify?.("تزریق مستقیم داخل Word و برنامه‌ها در نسخه دسکتاپ ویندوز (.EXE) کار می‌کند");
      return;
    }
    if (typeTesting) return;
    setTypeTesting(true);
    onNotify?.("تا ۲.۵ ثانیه آینده داخل Word یا Notepad کلیک کنید...");
    window.setTimeout(async () => {
      try {
        const res = await typeFn("سلام! تست تزریق مستقیم آوا فلو (Ava Flow) موفق بود.", {
          restoreClipboard: autoTypeRestoreClipboard,
          trailingSpace: autoTypeTrailingSpace,
        });
        if (res?.ok) {
          onNotify?.("متن تست با موفقیت در برنامه فعال تزریق شد");
        } else {
          onNotify?.(res?.error || "خطا در تزریق مستقیم در برنامه فعال");
        }
      } catch {
        onNotify?.("خطا در تزریق مستقیم در برنامه فعال");
      } finally {
        setTypeTesting(false);
      }
    }, 2500);
  };

  const applyHotkey = async (accel: string, label: string) => {
    setHotkeyError(null);
    const bridge = window.avaflowDesktop;
    if (bridge?.setHotkey) {
      const res = await bridge.setHotkey(accel);
      if (!res?.ok) {
        const msg = res?.error || "این میانبر با برنامه دیگری تداخل دارد.";
        setHotkeyError(msg);
        onNotify?.(msg);
        return;
      }
      onAppearanceChange({
        hotkeyAccelerator: res.accelerator || accel,
        hotkeyLabel: res.label || label,
      });
      onNotify?.(`میانبر سراسری به ${res.label || label} تغییر یافت`);
    } else {
      onAppearanceChange({ hotkeyAccelerator: accel, hotkeyLabel: label });
      onNotify?.(`میانبر روی ${label} ذخیره شد (در نسخه ویندوز به‌صورت سراسری ثبت می‌شود)`);
    }
  };

  const handleCheckUpdates = async () => {
    setUpdater((prev) => ({ ...prev, state: "checking", message: "در حال بررسی مخزن GitHub..." }));
    const bridge = window.avaflowDesktop;
    if (bridge?.checkForUpdates) {
      try {
        const res = await bridge.checkForUpdates();
        if (res) setUpdater(res);
      } catch {
        setUpdater({
          state: "error",
          currentVersion: APP_VERSION,
          message: "خطا در ارتباط با سرور به‌روزرسانی GitHub.",
        });
      }
      return;
    }

    // Web preview check via GitHub Releases public API
    try {
      const resp = await fetch("https://api.github.com/repos/fkpoub-byute/avaflow/releases/latest", {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (resp.status === 404) {
        setUpdater({
          state: "not-available",
          currentVersion: APP_VERSION,
          releaseUrl: `${GITHUB_REPO_URL}/releases`,
          message: "هنوز Release منتشرشده‌ای در مخزن GitHub ثبت نشده است (نسخه فعلی به‌روز است).",
        });
        return;
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json() as { tag_name?: string; html_url?: string; body?: string };
      const latest = String(data.tag_name || "").replace(/^v/i, "");
      if (latest && latest !== APP_VERSION) {
        setUpdater({
          state: "available",
          currentVersion: APP_VERSION,
          latestVersion: latest,
          releaseUrl: data.html_url || `${GITHUB_REPO_URL}/releases`,
          releaseNotes: (data.body || "").slice(0, 300),
          message: `نسخه جدید v${latest} در مخزن GitHub موجود است.`,
        });
      } else {
        setUpdater({
          state: "not-available",
          currentVersion: APP_VERSION,
          releaseUrl: data.html_url || `${GITHUB_REPO_URL}/releases`,
          message: `نسخه فعلی (v${APP_VERSION}) آخرین نسخه منتشرشده است.`,
        });
      }
    } catch {
      setUpdater({
        state: "error",
        currentVersion: APP_VERSION,
        releaseUrl: `${GITHUB_REPO_URL}/releases`,
        message: "امکان بررسی مستقیم GitHub وجود ندارد؛ اتصال اینترنت یا آدرس مخزن را بررسی کنید.",
      });
    }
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

  const handleDownloadStart = () => {
    setDownloaded(true);
    onNotify?.("دانلود پکیج ویندوز (AvaFlow-Windows-Desktop.zip) آغاز شد");
    window.setTimeout(() => setDownloaded(false), 4500);
  };

  const sharedSections = (
    <div className="space-y-3.5">
      {/* 1. GitHub Auto-Updater */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw
              className={`h-4 w-4 text-sky-400 shrink-0 ${
                updater.state === "checking" || updater.state === "downloading" ? "animate-spin" : ""
              }`}
            />
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                به‌روزرسانی خودکار از GitHub
              </div>
              <div className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                github.com/fkpoub-byute/avaflow · v{APP_VERSION}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !autoUpdateEnabled;
                onAppearanceChange({ autoUpdateEnabled: next });
                window.avaflowDesktop?.setAutoUpdate?.(next).catch(() => {});
                onNotify?.(next ? "آپدیت خودکار فعال شد" : "آپدیت خودکار غیرفعال شد");
              }}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                autoUpdateEnabled
                  ? "bg-emerald-500/20 border-emerald-400/35 text-emerald-100"
                  : "bg-white/[0.04] border-white/[0.1] text-zinc-300"
              }`}
            >
              {autoUpdateEnabled ? "خودکار: روشن" : "خودکار: خاموش"}
            </button>
            <button
              type="button"
              onClick={handleCheckUpdates}
              disabled={updater.state === "checking" || updater.state === "downloading"}
              className="rounded-xl bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {updater.state === "checking" ? "در حال بررسی..." : "بررسی نسخه جدید"}
            </button>
          </div>
        </div>

        {updater.message && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] border space-y-2 ${
              updater.state === "available" || updater.state === "downloaded"
                ? "bg-emerald-500/12 border-emerald-400/30 text-emerald-100"
                : updater.state === "error"
                  ? "bg-rose-500/10 border-rose-400/25 text-rose-200"
                  : "bg-white/[0.03] border-white/[0.07] text-zinc-300"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{updater.message}</span>
              <div className="flex items-center gap-1.5">
                {updater.state === "available" && isDesktop && window.avaflowDesktop?.downloadUpdate && (
                  <button
                    type="button"
                    onClick={() => window.avaflowDesktop?.downloadUpdate?.({ autoInstall: true })}
                    className="rounded-lg bg-emerald-400 px-2.5 py-1 text-[10.5px] font-semibold text-zinc-950 cursor-pointer"
                  >
                    دانلود و نصب خودکار
                  </button>
                )}
                {updater.state === "downloaded" && isDesktop && (
                  <button
                    type="button"
                    onClick={() => window.avaflowDesktop?.installUpdate?.()}
                    className="rounded-lg bg-emerald-400 px-2.5 py-1 text-[10.5px] font-semibold text-zinc-950 cursor-pointer"
                  >
                    راه‌اندازی مجدد و نصب
                  </button>
                )}
                {updater.releaseUrl && (
                  <a
                    href={updater.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2 py-1 text-[10.5px] text-zinc-100 hover:bg-white/[0.15]"
                  >
                    <span>مشاهده</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
            {updater.state === "downloading" && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.min(100, Math.round(updater.percent || 0)))}%` }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Smart Direct Auto-Injection (Win32 SendInput) */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                تزریق مستقیم و هوشمند متن در Word و برنامه‌های فعال
              </div>
              <div className="text-[11px] text-zinc-400">
                با ذخیره پنجره فعال قبلی و ارسال Win32 SendInput (بدون نیاز به کپی/پیست دستی و بدون تاخیر)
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
            <span className="truncate">بازگردانی کلیپ‌بورد قبلی پس از تزریق</span>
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
            {typeTesting ? "منتظر کلیک در Word/Notepad..." : "تست تزریق مستقیم"}
          </button>
        </div>
      </div>

      {/* 3. Custom Global Hotkey & Multi-Monitor / DPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-zinc-100">میانبر سراسری (ضد تداخل)</div>
            <span dir="ltr" className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[10.5px] font-mono text-zinc-100">
              {appearance.hotkeyLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setHotkeyError(null);
              setRecordingHotkey((v) => !v);
            }}
            onKeyDown={(e) => {
              if (!recordingHotkey) return;
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") {
                setRecordingHotkey(false);
                return;
              }
              const parsed = acceleratorFromKeyEvent(e);
              if (parsed) {
                setRecordingHotkey(false);
                applyHotkey(parsed.accel, parsed.label);
              }
            }}
            className={`w-full rounded-xl py-2 px-3 text-[11px] font-medium border transition-colors cursor-pointer ${
              recordingHotkey
                ? "bg-amber-500/20 border-amber-400/45 text-amber-100"
                : "bg-white/[0.05] border-white/[0.1] text-zinc-200 hover:bg-white/[0.1]"
            }`}
          >
            {recordingHotkey ? "ترکیب کلید جدید را فشار دهید (Esc انصراف)" : "ضبط میانبر دلخواه"}
          </button>

          <div className="flex flex-wrap gap-1">
            {HOTKEY_PRESETS.map((p) => (
              <button
                key={p.accel}
                type="button"
                dir="ltr"
                onClick={() => applyHotkey(p.accel, p.label)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-mono border cursor-pointer ${
                  appearance.hotkeyLabel === p.label
                    ? "bg-zinc-100 text-zinc-950 border-transparent"
                    : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {hotkeyError && (
            <div className="text-[10.5px] text-rose-300">{hotkeyError}</div>
          )}
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
            <Monitor className="h-4 w-4 text-sky-400 shrink-0" />
            <span>چند مانیتور و مقیاس DPI</span>
          </div>
          <div className="space-y-1.5">
            {[
              { id: "primary", label: "مانیتور اصلی سیستم" },
              { id: "cursor", label: "مانیتوری که ماوس روی آن است" },
              ...displays.map((d) => ({
                id: d.id,
                label: `${d.label} (${d.width}×${d.height} · ${Math.round(d.scaleFactor * 100)}%)`,
              })),
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onAppearanceChange({ targetDisplayId: opt.id });
                  window.avaflowDesktop?.setTargetDisplay?.(opt.id).catch(() => {});
                  onNotify?.(`نمایشگر هدف روی «${opt.label}» تنظیم شد`);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] border transition-colors cursor-pointer ${
                  targetDisplayId === opt.id
                    ? "bg-white/[0.11] border-white/30 text-zinc-100"
                    : "bg-white/[0.025] border-white/[0.07] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {targetDisplayId === opt.id && <Check className="h-3 w-3 text-emerald-400 shrink-0" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Game Mode, Native Auto-Fullscreen & App Exclusion Rules */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-sky-400 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                تشخیص خودکار تمام‌صفحه، حالت بازی و برنامه‌های مستثنی
              </div>
              <div className="text-[11px] text-zinc-400">
                مخفی‌سازی خودکار هنگام بازی، فیلم یا ارائه تمام‌صفحه (با حداقل مصرف CPU) + لیست دستی .exe
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !autoHideFullscreen;
                onAppearanceChange({ autoHideFullscreen: next });
                onNotify?.(
                  next
                    ? "تشخیص خودکار تمام‌صفحه (بازی / فیلم / ارائه) فعال شد"
                    : "تشخیص خودکار تمام‌صفحه غیرفعال شد",
                );
              }}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                autoHideFullscreen
                  ? "bg-sky-500/20 border-sky-400/35 text-sky-100"
                  : "bg-white/[0.04] border-white/[0.1] text-zinc-300"
              }`}
            >
              تمام‌صفحه: {autoHideFullscreen ? "روشن" : "خاموش"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !islandPaused;
                onAppearanceChange({ islandPaused: next });
                onNotify?.(
                  next ? "حالت بازی (مخفی موقت آیسلند) فعال شد" : "آوا فلو مجدداً فعال شد",
                );
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                islandPaused
                  ? "bg-amber-500/20 border-amber-400/35 text-amber-100"
                  : "bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.09]"
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>{islandPaused ? "مخفی موقت روشن" : "مخفی موقت"}</span>
            </button>
          </div>
        </div>

        {(hiddenByApp || hiddenByFullscreen) && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 px-3 py-2 text-[11px] text-amber-100">
            {hiddenByFullscreen
              ? "آوا فلو هم‌اکنون به‌دلیل تمام‌صفحه بودن پنجره فعال مخفی است."
              : <>آوا فلو هم‌اکنون به‌دلیل باز بودن <span dir="ltr" className="font-mono font-semibold">{hiddenByApp}</span> مخفی است.</>}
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

        <div className="pt-2 border-t border-white/[0.07]">
          {excludedApps.length === 0 ? (
            <div className="text-[11px] text-zinc-500">
              هنوز برنامه‌ای به لیست دستی اضافه نشده است (تشخیص تمام‌صفحه به‌تنهایی همه بازی‌ها و فیلم‌ها را پوشش می‌دهد).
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

      {/* 5. Live System State Animations (Music & Internet) */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="text-xs font-semibold text-zinc-100">
          واکنش زنده به وضعیت سیستم (موسیقی و اینترنت)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !detectMusic;
              onAppearanceChange({ detectMusic: next });
              onNotify?.(next ? "تشخیص خودکار پخش موسیقی فعال شد" : "تشخیص خودکار موسیقی غیرفعال شد");
            }}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
              detectMusic
                ? "bg-purple-500/18 border-purple-400/35 text-purple-100"
                : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Headphones className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">انیمیشن هدفون و اکولایزر موسیقی</span>
            </span>
            <span className="font-mono text-[10px] shrink-0">{detectMusic ? "روشن" : "خاموش"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !detectNetworkVpn;
              onAppearanceChange({ detectNetworkVpn: next });
              onNotify?.(
                next
                  ? "هشدار قطع و وصل اینترنت فعال شد"
                  : "هشدار قطع و وصل اینترنت غیرفعال شد",
              );
            }}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
              detectNetworkVpn
                ? "bg-emerald-500/18 border-emerald-400/35 text-emerald-100"
                : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Wifi className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">واکنش به قطع و وصل اینترنت</span>
            </span>
            <span className="font-mono text-[10px] shrink-0">{detectNetworkVpn ? "روشن" : "خاموش"}</span>
          </button>
        </div>
        <div className="text-[10.5px] text-zinc-500 leading-relaxed">
          در نسخه ویندوز (.EXE) پخش موسیقی از WinRT و قطع یا وصل شدن اینترنت به‌صورت زنده شناسایی می‌شود.
        </div>
      </div>

      {/* 6. Brand Icon & Windows Code Signing */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
            <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
            <span>آیکون اختصاصی برند و امضای دیجیتال (Code Signing)</span>
          </div>
          <span className="text-[10.5px] font-mono text-zinc-400" dir="ltr">
            icon.ico · SHA-256
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-400">
          فایل‌های <span dir="ltr" className="font-mono text-zinc-200">build/icon.ico</span> و{" "}
          <span dir="ltr" className="font-mono text-zinc-200">electron/tray.png</span> همراه تنظیمات امضای SHA-256
          داخل پکیج قرار دارند. برای حذف هشدار SmartScreen ویندوز کافی است گواهی{" "}
          <span dir="ltr" className="font-mono text-zinc-200">.pfx</span> خود را در GitHub Secrets با نام‌های{" "}
          <span dir="ltr" className="font-mono text-zinc-200">CSC_LINK</span> و{" "}
          <span dir="ltr" className="font-mono text-zinc-200">CSC_KEY_PASSWORD</span> ثبت کنید (راهنمای کامل در{" "}
          <span dir="ltr" className="font-mono text-zinc-200">CODE_SIGNING_GUIDE_FA.txt</span> و اسکریپت تست محلی{" "}
          <span dir="ltr" className="font-mono text-zinc-200">Sign_SelfTest.ps1</span> داخل ZIP).
        </p>
      </div>

      {/* 7. Security, Onboarding & Support quick footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5 text-[11px]">
        <div className="flex items-center gap-2 text-emerald-200">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {isDesktop
              ? secBackend && secBackend !== "unavailable"
                ? `ذخیره رمزنگاری‌شده کلیدهای API فعال است (${secBackend})`
                : "ذخیره‌سازی کلیدهای API در حافظه امن سیستم‌عامل"
              : "کلیدهای API در نسخه دسکتاپ با DPAPI ویندوز رمزنگاری می‌شوند"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              <span>راه‌اندازی ۳مرحله‌ای</span>
            </button>
          )}
          {onOpenInfo && (
            <button
              type="button"
              onClick={onOpenInfo}
              className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
            >
              حریم خصوصی و پشتیبانی
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (isDesktop && window.avaflowDesktop) {
    const bridge = window.avaflowDesktop;
    return (
      <div className="space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>نسخه دسکتاپ ویندوز آوا فلو (Ava Flow) فعال است</span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400" dir="ltr">
              v{APP_VERSION} · Overlay
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            شما در حال استفاده از اپلیکیشن واقعی دسکتاپ روی ویندوز هستید.
            میانبر سراسری <span dir="ltr" className="font-mono text-zinc-200">{appearance.hotkeyLabel}</span> در
            تمام برنامه‌ها فعال است و آیکون Ava Flow کنار ساعت ویندوز قرار دارد.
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

        {sharedSections}

        <div className="pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => bridge.quitApp()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-400/25 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/25 transition-colors cursor-pointer"
          >
            <Power className="h-3.5 w-3.5" />
            <span>خروج کامل از Ava Flow</span>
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
            <span>نسخه واقعی دسکتاپ ویندوز آوا فلو (Ava Flow .EXE)</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400" dir="ltr">
            v{APP_VERSION} · NSIS
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-400">
          این پکیج شامل همین رابط کاربری، تایپ مستقیم <span dir="ltr" className="font-mono">Win32 SendInput</span>،
          رمزنگاری کلیدها (<span dir="ltr" className="font-mono">safeStorage</span>)، تشخیص خودکار تمام‌صفحه،
          و آپدیت خودکار از مخزن GitHub شماست.
        </p>
      </div>

      <a
        href="/api/export/windows-package"
        download="AvaFlow-Windows-Desktop.zip"
        rel="noopener"
        onClick={handleDownloadStart}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-3 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer"
      >
        {downloaded ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <FolderArchive className="h-4 w-4" />
        )}
        <span>
          {downloaded
            ? "دانلود آغاز شد! AvaFlow-Windows-Desktop.zip"
            : "دانلود پکیج دسکتاپ ویندوز (AvaFlow-Windows-Desktop.zip)"}
        </span>
      </a>

      {sharedSections}

      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2">
        <div className="text-[11px] font-semibold text-zinc-200">
          ساخت فایل نصاب AvaFlow-Setup.exe روی ویندوز (۳ قدم):
        </div>
        <ol className="space-y-1.5 text-[11px] text-zinc-300 leading-relaxed list-decimal list-inside">
          <li>
            فایل <span dir="ltr" className="font-mono text-zinc-100">AvaFlow-Windows-Desktop.zip</span> را
            استخراج کنید.
          </li>
          <li>
            روی <span dir="ltr" className="font-mono text-zinc-100">Build_AvaFlow_EXE.bat</span> دابل‌کلیک کنید
            (یا فایل <span dir="ltr" className="font-mono text-zinc-100">.github/workflows/release-windows.yml</span> را در مخزن GitHub قرار دهید تا خودکار بیلد شود).
          </li>
          <li>
            فایل نصاب <span dir="ltr" className="font-mono text-emerald-300">dist-exe\AvaFlow-Setup.exe</span> را نصب کنید.
          </li>
        </ol>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-400">
        <span>پیش‌نمایش دقیق حالت شناور دسکتاپ:</span>
        <a
          href="/?desktop=1"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-zinc-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap"
        >
          <span>باز کردن پیش‌نمایش شناور</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      </div>
    </div>
  );
}
