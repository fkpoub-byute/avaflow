import { useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Headphones,
  Keyboard,
  Lock,
  Mic,
  ShieldCheck,
  Smile,
  Sparkles,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
} from "lucide-react";
import heroImg from "../assets/images/avaflow_desktop_hero_1798117745949.jpg";
import dictateImg from "../assets/images/avaflow_guide_dictate_1798117746275.jpg";
import securityImg from "../assets/images/avaflow_guide_security_1798117745583.jpg";
import { THEME_LIST, type SeasonalThemeSpec } from "../data/themes";
import {
  EMOTION_LABELS,
  LED_PALETTES,
  type AppearanceConfig,
  type CapsuleMaterial,
  type EngineConfig,
  type FaceEmotion,
  type SeasonalThemeId,
} from "../types/app";
import { APP_VERSION, GITHUB_REPO_URL, SUPPORT_EMAIL } from "../utils/diagnostics";

interface LandingSectionProps {
  isDark: boolean;
  expanded: boolean;
  isRecording: boolean;
  currentTheme: SeasonalThemeSpec;
  activeEmotion: FaceEmotion;
  appearance: AppearanceConfig;
  engineConfig: EngineConfig;
  activeEngineBadge: { shortLabel: string; detailLabel: string };
  activeBadgeDotHex: string;
  onToggleRecord: () => void;
  onPickFile: () => void;
  onOpenEngineTab: () => void;
  onOpenWindowsTab: () => void;
  onOpenInfoTab: () => void;
  onOpenAppearanceTab: () => void;
  onOpenOnboarding: () => void;
  onTestLiveState: (emotion: FaceEmotion, label: string) => void;
  onSelectTheme: (id: SeasonalThemeId) => void;
  onPreviewEmotion: (emotion: FaceEmotion) => void;
  onSelectMaterial: (material: CapsuleMaterial) => void;
  onResumeFromPause: () => void;
  onNotify: (msg: string) => void;
}

const LIVE_STATE_DEMOS: Array<{
  id: FaceEmotion;
  label: string;
  desc: string;
  icon: typeof Headphones;
  accent: string;
}> = [
  { id: "music", label: "پخش موسیقی", desc: "هدفون + اکولایزر", icon: Headphones, accent: "#C084FC" },
  { id: "offline", label: "قطع اینترنت", desc: "هشدار وای‌فای خط‌دار", icon: WifiOff, accent: "#F59E0B" },
  { id: "online", label: "وصل اینترنت", desc: "موج سیگنال سبز", icon: Wifi, accent: "#34D399" },
  { id: "vpn", label: "اتصال VPN", desc: "سپر امنیتی آبی", icon: ShieldCheck, accent: "#22D3EE" },
  { id: "idle", label: "حالت آرام", desc: "استراحت پیش‌فرض", icon: Smile, accent: "#94A3B8" },
];

export function LandingSection({
  isDark,
  expanded,
  isRecording,
  currentTheme,
  activeEmotion,
  appearance,
  engineConfig,
  activeEngineBadge,
  activeBadgeDotHex,
  onToggleRecord,
  onPickFile,
  onOpenEngineTab,
  onOpenWindowsTab,
  onOpenInfoTab,
  onOpenAppearanceTab,
  onOpenOnboarding,
  onTestLiveState,
  onSelectTheme,
  onPreviewEmotion,
  onSelectMaterial,
  onResumeFromPause,
  onNotify,
}: LandingSectionProps) {
  const [downloaded, setDownloaded] = useState(false);

  const handleDownloadStart = () => {
    setDownloaded(true);
    onNotify("دانلود پکیج کامل دسکتاپ ویندوز آغاز شد.");
    window.setTimeout(() => setDownloaded(false), 4500);
  };

  const borderSubtle = isDark ? "border-white/[0.08]" : "border-zinc-200/90";
  const surfaceSoft = isDark ? "bg-white/[0.025]" : "bg-white/80";
  const textPrimary = isDark ? "text-zinc-100" : "text-zinc-900";
  const textSecondary = isDark ? "text-zinc-400" : "text-zinc-600";
  const textMuted = isDark ? "text-zinc-500" : "text-zinc-500";

  return (
    <main
      className={`relative z-20 min-h-screen px-5 sm:px-8 pt-28 sm:pt-32 pb-16 transition-opacity duration-300 ${
        expanded ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="mx-auto w-full max-w-6xl space-y-20 sm:space-y-24">
        {/* 1. Asymmetric Editorial Hero + Studio Mockup */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 text-right">
            <div className={`flex flex-wrap items-center gap-2 text-xs ${textMuted}`}>
              <img
                src="/icon.png"
                alt="Ava Flow"
                className="h-6 w-6 rounded-lg shadow-sm"
              />
              <span className={`font-semibold ${textPrimary}`}>آوا فلو</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono tabular-nums">
                v{APP_VERSION}
              </span>
              <span aria-hidden="true">·</span>
              <span>ویندوز ۱۰ و ۱۱</span>
            </div>

            <h1
              className={`text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.18] tracking-tight ${textPrimary}`}
              style={{ textWrap: "balance" }}
            >
              تایپ صوتی دقیق، داخل یک داینامیک آیسلند زنده
            </h1>

            <p className={`text-base sm:text-lg leading-relaxed max-w-xl ${textSecondary}`}>
              صحبت کنید تا متن فارسی و انگلیسی مستقیماً در Word، تلگرام یا هر برنامه باز دیگر تایپ شود؛
              همراه مدل‌های آفلاین لوکال، ۲۲ حالت چهره و افکت صوتی اختصاصی، و واکنش زنده به موسیقی، اینترنت و VPN.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="/api/export/windows-package"
                download="AvaFlow-Windows-Desktop.zip"
                rel="noopener"
                onClick={handleDownloadStart}
                className={`capsule-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 shadow-sm ${
                  isDark
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white"
                    : "bg-zinc-900 text-white hover:bg-zinc-800"
                }`}
              >
                {downloaded ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>
                  {downloaded
                    ? "دانلود آغاز شد"
                    : "دانلود نسخه ویندوز (.ZIP / .EXE)"}
                </span>
              </a>

              <button
                type="button"
                onClick={onToggleRecord}
                className={`capsule-btn inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium border cursor-pointer whitespace-nowrap shrink-0 ${
                  isRecording
                    ? "bg-rose-500 border-rose-400 text-white hover:bg-rose-400"
                    : isDark
                      ? "bg-white/[0.04] border-white/[0.12] text-zinc-100 hover:bg-white/[0.09]"
                      : "bg-white border-zinc-300 text-zinc-900 hover:bg-zinc-50"
                }`}
              >
                <Mic className="h-4 w-4" />
                <span>{isRecording ? "توقف و تبدیل صوت" : "شروع ضبط تست"}</span>
              </button>

              <button
                type="button"
                onClick={onPickFile}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-sm font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isDark
                    ? "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                    : "text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                <Upload className="h-4 w-4" />
                <span>فایل صوتی</span>
              </button>
            </div>

            {/* Quiet Unboxed Metadata */}
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 pt-2 text-xs ${textSecondary}`}>
              <button
                type="button"
                onClick={onOpenEngineTab}
                className="inline-flex items-center gap-2 hover:underline underline-offset-4 cursor-pointer"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeBadgeDotHex }}
                />
                <span>موتور: {activeEngineBadge.shortLabel}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span>زبان: {engineConfig.language === "en-US" ? "English" : "فارسی"}</span>
              <span aria-hidden="true">·</span>
              <span>
                میانبر:{" "}
                <span dir="ltr" className="font-mono tabular-nums">
                  {appearance.hotkeyLabel}
                </span>
              </span>
              {appearance.islandPaused && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onResumeFromPause}
                    className="text-amber-400 hover:underline cursor-pointer"
                  >
                    حالت بازی روشن (نمایش مجدد)
                  </button>
                </>
              )}
            </div>
          </div>

          {/* 16:9 Studio Visual Frame */}
          <div className="lg:col-span-6">
            <figure
              className={`relative overflow-hidden rounded-3xl border shadow-2xl ${borderSubtle} ${
                isDark ? "bg-[#090B10]" : "bg-zinc-900"
              }`}
            >
              <img
                src={heroImg}
                alt="نمای استودیویی داینامیک آیسلند آوا فلو روی دسکتاپ"
                referrerPolicy="no-referrer"
                className="w-full aspect-video object-cover block"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(6,8,12,0) 58%, rgba(6,8,12,0.72) 100%)",
                }}
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-5 py-3.5 text-xs text-zinc-200">
                <span>آیکون اختصاصی، تم‌های فصلی و تایپ مستقیم ویندوز</span>
                <span dir="ltr" className="font-mono text-[11px] text-zinc-300/90 tabular-nums">
                  60fps · Win32
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* 2. Interactive Live System States Bar */}
        <section className={`border-y py-8 space-y-5 ${borderSubtle}`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className={`text-xl sm:text-2xl font-semibold tracking-tight ${textPrimary}`}>
                واکنش زنده به موسیقی، اینترنت و VPN
              </h2>
              <p className={`text-sm ${textSecondary}`}>
                روی هر حالت کلیک کنید تا انیمیشن اختصاصی در داینامیک آیسلند بالای صفحه و صدای چندلایه آن اجرا شود.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWindowsTab}
              className={`text-xs font-medium hover:underline underline-offset-4 cursor-pointer whitespace-nowrap ${
                isDark ? "text-zinc-300" : "text-zinc-700"
              }`}
            >
              تنظیمات تشخیص خودکار در ویندوز
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {LIVE_STATE_DEMOS.map((demo) => {
              const Icon = demo.icon;
              const isCurrent = activeEmotion === demo.id;
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => onTestLiveState(demo.id, `حالت «${demo.label}» فعال شد`)}
                  className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-right transition-colors cursor-pointer ${
                    isCurrent
                      ? isDark
                        ? "bg-white/[0.1] border-white/30 text-white"
                        : "bg-zinc-900 border-zinc-900 text-white"
                      : isDark
                        ? "bg-white/[0.025] border-white/[0.08] text-zinc-200 hover:bg-white/[0.07]"
                        : "bg-white/90 border-zinc-200 text-zinc-800 hover:bg-white"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={{ color: isCurrent ? demo.accent : undefined }}
                    />
                    <Volume2 className="h-3.5 w-3.5 opacity-45 shrink-0" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">{demo.label}</div>
                    <div
                      className={`text-[11px] ${
                        isCurrent ? "text-zinc-300" : textMuted
                      }`}
                    >
                      {demo.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Capabilities Asymmetric Bento (Human numbering 01–04) */}
        <section className="space-y-8">
          <div className="space-y-1.5">
            <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${textPrimary}`}>
              طراحی‌شده برای کار روزمره روی ویندوز
            </h2>
            <p className={`text-sm sm:text-base max-w-2xl ${textSecondary}`}>
              بدون شلوغی اضافه: سبک در پس‌زمینه، هوشمند در تشخیص بازی‌ها و فیلم‌ها، و آماده برای استفاده آفلاین یا ابری.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`rounded-3xl border p-6 space-y-3 ${borderSubtle} ${surfaceSoft}`}>
                <div className={`flex items-center justify-between text-xs font-mono ${textMuted}`}>
                  <span>01.</span>
                  <Keyboard className="h-4 w-4" />
                </div>
                <h3 className={`text-base font-semibold ${textPrimary}`}>
                  تایپ مستقیم در هر برنامه
                </h3>
                <p className={`text-sm leading-relaxed ${textSecondary}`}>
                  متن تبدیل‌شده بدون نیاز به کپی و پیست، با بازیابی پنجره قبلی و Win32 SendInput داخل Word، Chrome یا Telegram تزریق می‌شود.
                </p>
              </div>

              <div className={`rounded-3xl border p-6 space-y-3 ${borderSubtle} ${surfaceSoft}`}>
                <div className={`flex items-center justify-between text-xs font-mono ${textMuted}`}>
                  <span>02.</span>
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className={`text-base font-semibold ${textPrimary}`}>
                  صوت چندلایه و چهره زنده
                </h3>
                <p className={`text-sm leading-relaxed ${textSecondary}`}>
                  ۲۲ حالت چهره دات‌ماتریکس و سینتی‌سایزر صوتی Web Audio با کمپرسور، ریورب، افکت فولی و ۴ پک صدای کاملاً متفاوت.
                </p>
              </div>

              <div className={`rounded-3xl border p-6 space-y-3 ${borderSubtle} ${surfaceSoft}`}>
                <div className={`flex items-center justify-between text-xs font-mono ${textMuted}`}>
                  <span>03.</span>
                  <Lock className="h-4 w-4" />
                </div>
                <h3 className={`text-base font-semibold ${textPrimary}`}>
                  حریم خصوصی و رمزنگاری DPAPI
                </h3>
                <p className={`text-sm leading-relaxed ${textSecondary}`}>
                  کلیدهای API در حافظه امن ویندوز رمزنگاری می‌شوند و مدل‌های لوکال Whisper کاملاً بدون اینترنت روی سیستم خودتان اجرا می‌شوند.
                </p>
              </div>

              <div className={`rounded-3xl border p-6 space-y-3 ${borderSubtle} ${surfaceSoft}`}>
                <div className={`flex items-center justify-between text-xs font-mono ${textMuted}`}>
                  <span>04.</span>
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h3 className={`text-base font-semibold ${textPrimary}`}>
                  آپدیت خودکار و امضای دیجیتال
                </h3>
                <p className={`text-sm leading-relaxed ${textSecondary}`}>
                  متصل به GitHub Releases برای آپدیت خودکار، همراه تنظیمات SHA-256 Code Signing، اسکریپت تست محلی و آیکون اختصاصی برند.
                </p>
              </div>
            </div>

            <div className={`lg:col-span-5 overflow-hidden rounded-3xl border flex flex-col justify-between ${borderSubtle} ${surfaceSoft}`}>
              <img
                src={securityImg}
                alt="سپر امنیتی و امضای دیجیتال آوا فلو"
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] object-cover block"
              />
              <div className="p-5 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className={`text-sm font-semibold ${textPrimary}`}>
                    ساختار امن و شفاف برای انتشار عمومی
                  </div>
                  <div className={`text-xs ${textSecondary}`}>
                    شامل CODE_SIGNING_GUIDE_FA.txt و Sign_SelfTest.ps1 داخل فایل ZIP
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenInfoTab}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isDark
                      ? "border-white/15 text-zinc-200 hover:bg-white/[0.07]"
                      : "border-zinc-300 text-zinc-800 hover:bg-zinc-100"
                  }`}
                >
                  حریم خصوصی
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Illustrated 3-Step Getting Started Guide */}
        <section className={`rounded-3xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 ${borderSubtle} ${surfaceSoft}`}>
          <div className="lg:col-span-5 bg-[#090B10]">
            <img
              src={dictateImg}
              alt="راهنمای مصور تبدیل صوت به متن آوا فلو"
              referrerPolicy="no-referrer"
              className="w-full h-full min-h-[260px] object-cover block"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-6">
            <div className="space-y-1.5">
              <h2 className={`text-2xl font-semibold tracking-tight ${textPrimary}`}>
                راهنمای مصور شروع در ۳ قدم
              </h2>
              <p className={`text-sm ${textSecondary}`}>
                از دانلود پکیج تا تایپ مستقیم در Word کمتر از چند دقیقه زمان می‌برد.
              </p>
            </div>

            <ol className="space-y-4">
              <li className="flex items-start gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-mono font-semibold ${
                    isDark ? "bg-zinc-100 text-zinc-950" : "bg-zinc-900 text-white"
                  }`}
                >
                  ۱
                </span>
                <div className="space-y-0.5">
                  <div className={`text-sm font-semibold ${textPrimary}`}>
                    دانلود و ساخت نصاب ویندوز با آیکون اختصاصی
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${textSecondary}`}>
                    فایل <span dir="ltr" className="font-mono">AvaFlow-Windows-Desktop.zip</span> را استخراج کنید و روی{" "}
                    <span dir="ltr" className="font-mono">Build_AvaFlow_EXE.bat</span> بزنید تا{" "}
                    <span dir="ltr" className="font-mono">AvaFlow-Setup.exe</span> ساخته شود.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-mono font-semibold ${
                    isDark ? "bg-zinc-100 text-zinc-950" : "bg-zinc-900 text-white"
                  }`}
                >
                  ۲
                </span>
                <div className="space-y-0.5">
                  <div className={`text-sm font-semibold ${textPrimary}`}>
                    راه‌اندازی اولیه ۳مرحله‌ای
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${textSecondary}`}>
                    موتور ابری یا مدل آفلاین Whisper، زبان (فارسی/انگلیسی) و میانبر سراسری دلخواه خودتان را انتخاب کنید.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-mono font-semibold ${
                    isDark ? "bg-zinc-100 text-zinc-950" : "bg-zinc-900 text-white"
                  }`}
                >
                  ۳
                </span>
                <div className="space-y-0.5">
                  <div className={`text-sm font-semibold ${textPrimary}`}>
                    صحبت و تایپ در لحظه
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${textSecondary}`}>
                    داخل Word، تلگرام یا مرورگر کلیک کنید، کلید{" "}
                    <span dir="ltr" className="font-mono">{appearance.hotkeyLabel}</span> را بزنید و صحبت کنید.
                  </p>
                </div>
              </li>
            </ol>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenOnboarding}
                className={`capsule-btn rounded-full px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  isDark
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white"
                    : "bg-zinc-900 text-white hover:bg-zinc-800"
                }`}
              >
                باز کردن جادوگر راه‌اندازی ۳مرحله‌ای
              </button>
              <button
                type="button"
                onClick={onOpenWindowsTab}
                className={`rounded-full border px-4 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  isDark
                    ? "border-white/15 text-zinc-200 hover:bg-white/[0.08]"
                    : "border-zinc-300 text-zinc-800 hover:bg-zinc-100"
                }`}
              >
                تنظیمات ویندوز و Code Signing
              </button>
            </div>
          </div>
        </section>

        {/* 5. Interactive Theme, Material & 22-Emotion Sound Lab */}
        <section className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className={`text-2xl font-semibold tracking-tight ${textPrimary}`}>
                آزمایشگاه تم‌ها، جنس بدنه و ۲۲ افکت صوتی
              </h2>
              <p className={`text-sm ${textSecondary}`}>
                تم فعال: {currentTheme.name} · هماهنگ با تقویم شمسی و مناسبت‌های سال
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-1 rounded-full p-1 border ${
                  isDark ? "bg-white/[0.03] border-white/[0.08]" : "bg-white/85 border-zinc-200"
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
                      onClick={() => onSelectMaterial(m.id)}
                      className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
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
              <button
                type="button"
                onClick={onOpenAppearanceTab}
                className={`text-xs font-medium hover:underline underline-offset-4 cursor-pointer whitespace-nowrap ${
                  isDark ? "text-zinc-300" : "text-zinc-700"
                }`}
              >
                تنظیمات کامل چهره و صدا
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {THEME_LIST.map((t) => {
              const active = appearance.themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`theme-swatch-card flex flex-col items-center gap-1.5 rounded-2xl px-2 py-2.5 border cursor-pointer ${
                    active
                      ? isDark
                        ? "bg-white/[0.11] border-white/30 text-white"
                        : "bg-zinc-900 border-zinc-900 text-white"
                      : isDark
                        ? "bg-white/[0.025] border-white/[0.07] text-zinc-300 hover:bg-white/[0.07]"
                        : "bg-white/85 border-zinc-200/90 text-zinc-700 hover:bg-white"
                  }`}
                >
                  <div
                    className="flex h-6 w-full max-w-[76px] items-center justify-center gap-1.5 rounded-full border border-white/10"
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

          <div className={`pt-4 border-t space-y-3 ${borderSubtle}`}>
            <div className={`text-xs ${textMuted}`}>
              برای شنیدن ساندافکت چندلایه و دیدن انیمیشن هر حالت، روی نام آن کلیک کنید:
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {EMOTION_LABELS.map((em) => {
                const active = activeEmotion === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => onPreviewEmotion(em.id)}
                    className={`capsule-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs cursor-pointer whitespace-nowrap ${
                      active
                        ? isDark
                          ? "bg-white/[0.13] border-white/30 text-white font-medium"
                          : "bg-zinc-900 border-zinc-900 text-white font-medium"
                        : isDark
                          ? "bg-white/[0.025] border-white/[0.07] text-zinc-300 hover:bg-white/[0.07]"
                          : "bg-white/80 border-zinc-200 text-zinc-700 hover:bg-white"
                    }`}
                  >
                    {active && (
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: LED_PALETTES[appearance.ledColor].primary,
                        }}
                      />
                    )}
                    <span>{em.label}</span>
                    <Volume2 className="h-3 w-3 opacity-40" />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. Quiet Minimal Footer */}
        <footer className={`border-t pt-8 flex flex-wrap items-center justify-between gap-4 text-xs ${borderSubtle} ${textMuted}`}>
          <div className="flex items-center gap-2.5">
            <img src="/icon.png" alt="آوا فلو" className="h-6 w-6 rounded-lg" />
            <span className={`font-semibold ${textPrimary}`}>آوا فلو (Ava Flow)</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono">
              v{APP_VERSION}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>مخزن GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="hover:underline underline-offset-4 whitespace-nowrap"
              dir="ltr"
            >
              {SUPPORT_EMAIL}
            </a>
            <button
              type="button"
              onClick={onOpenInfoTab}
              className="hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              حریم خصوصی و مجوزها
            </button>
            <a
              href="/?desktop=1"
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4 whitespace-nowrap"
            >
              پیش‌نمایش شناور
            </a>
          </div>
        </footer>
      </div>
    </main>
  );
}
