import { memo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  Github,
  Headphones,
  Keyboard,
  Lock,
  Mic,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Upload,
  User,
  Wifi,
  WifiOff,
  Wrench,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { THEME_CATEGORIES, getThemesByCategory, type SeasonalThemeSpec } from "../data/themes";
import {
  EYE_STYLE_LIST,
  type AppearanceConfig,
  type CapsuleMaterial,
  type EngineConfig,
  type EyeStyle,
  type FaceEmotion,
  type SeasonalThemeId,
  type ThemeCategory,
} from "../types/app";
import { APP_VERSION, GITHUB_REPO_URL, SUPPORT_EMAIL } from "../utils/diagnostics";
import {
  convertDigits,
  fixKeyboardLayout,
  fixPersianHalfSpaces,
  normalizePersianLetters,
  polishPersianText,
} from "../utils/textPolish";
import { IslandFace } from "./IslandFace";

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
  onOpenToolsTab: () => void;
  onOpenAccountTab: () => void;
  onOpenOnboarding: () => void;
  onTestLiveState: (emotion: FaceEmotion, label: string) => void;
  onSelectTheme: (id: SeasonalThemeId) => void;
  onSelectEyeStyle: (style: EyeStyle) => void;
  onPreviewEmotion: (emotion: FaceEmotion) => void;
  onSelectMaterial: (material: CapsuleMaterial) => void;
  onToggleDesktopTheme: () => void;
  onResumeFromPause: () => void;
  onNotify: (msg: string) => void;
}

const STAGE_STATES: Array<{
  id: FaceEmotion;
  label: string;
  caption: string;
  sample: string;
  icon: typeof Headphones;
}> = [
  {
    id: "idle",
    label: "آماده به کار",
    caption: "دنبال‌کردن نرم ماوس و جمع‌شدن هوشمند به بالای صفحه",
    sample: "«کلید Ctrl + Space را بزنید و فارسی یا انگلیسی صحبت کنید.»",
    icon: Smile,
  },
  {
    id: "listening",
    label: "دیکته زنده",
    caption: "تشخیص گفتار و تزریق مستقیم داخل برنامه فعال",
    sample: "«سلام، لطفاً فایل گزارش فصل پاییز را تا ساعت پنج ارسال کن...»",
    icon: Mic,
  },
  {
    id: "music",
    label: "پخش موسیقی",
    caption: "اکولایزر زنده کنار چشم‌ها هنگام پخش صدا",
    sample: "واکنش خودکار به پخش موسیقی در سیستم شما",
    icon: Headphones,
  },
  {
    id: "offline",
    label: "قطع اینترنت",
    caption: "هشدار بصری ملایم بدون مزاحمت برای کار",
    sample: "در حالت قطع اینترنت می‌توانید با مدل آفلاین Whisper ادامه دهید",
    icon: WifiOff,
  },
  {
    id: "online",
    label: "وصل اینترنت",
    caption: "تأیید کوتاه اتصال مجدد به شبکه",
    sample: "ارتباط برقرار شد — موتور ابری آماده استفاده است",
    icon: Wifi,
  },
];

const DEMO_SAMPLE_RAW = "sghl";
const DEMO_PERSIAN_RAW = "سلام من امروز میروم و كتاب های جدید را برای 123 نفر میفرستم .";

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: "آوا فلو دقیقاً روی چه سیستم‌هایی اجرا می‌شود؟",
    a: "نسخه دسکتاپ مخصوص ویندوز ۱۰ و ۱۱ (۶۴ بیتی) است. با دانلود پکیج ZIP و اجرای Build_AvaFlow_EXE.bat فایل نصبی AvaFlow-Setup.exe با قابلیت آپدیت خودکار ساخته می‌شود.",
  },
  {
    q: "چطور از مدل آفلاین Whisper بدون اینترنت استفاده کنم؟",
    a: "از داخل آیسلند به بخش «سیستم → موتور و مدل → مدل لوکال Whisper» بروید تا آدرس سرور محلی یا مدل آفلاین خودتان را متصل کنید.",
  },
  {
    q: "بخش «پالایش متن» دقیقاً چه کاری انجام می‌دهد؟",
    a: "اصلاح کیبورد اشتباه (مثل sghl به سلام)، نیم‌فاصله استاندارد فارسی، تبدیل حروف عربی ي/ك به ی/ک، تبدیل اعداد، مرتب‌سازی فاصله‌ها و ذخیره عبارات آماده برای کپی یا تزریق یک‌کلیکه.",
  },
  {
    q: "تنظیمات کلیدهای API و متن‌های من کجا نگهداری می‌شوند؟",
    a: "کلیدهای شخصی شما فقط روی سیستم خودتان با رمزنگاری ویندوز (DPAPI) ذخیره می‌شوند و تاریخچه و عبارات آماده هم صرفاً به‌صورت محلی روی دستگاه شما باقی می‌مانند.",
  },
];

export const LandingSection = memo(function LandingSection({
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
  onOpenToolsTab,
  onOpenAccountTab,
  onOpenOnboarding,
  onTestLiveState,
  onSelectTheme,
  onSelectEyeStyle,
  onSelectMaterial,
  onToggleDesktopTheme,
  onResumeFromPause,
  onNotify,
}: LandingSectionProps) {
  const { user, profile } = useAuth();
  const [downloaded, setDownloaded] = useState(false);
  const [stageStateId, setStageStateId] = useState<FaceEmotion>("idle");
  const [customizerTab, setCustomizerTab] = useState<"eyes" | "themes">("eyes");
  const [themeCat, setThemeCat] = useState<ThemeCategory>(currentTheme.category || "minimal");
  const [hoveredEye, setHoveredEye] = useState<EyeStyle | null>(null);
  const [boopEmotion, setBoopEmotion] = useState<FaceEmotion | null>(null);
  const [demoText, setDemoText] = useState(DEMO_PERSIAN_RAW);

  const handleDownloadStart = () => {
    setDownloaded(true);
    onNotify("دانلود پکیج کامل دسکتاپ ویندوز آغاز شد.");
    window.setTimeout(() => setDownloaded(false), 4500);
  };

  const handleStageSwitch = (id: FaceEmotion, label: string) => {
    setStageStateId(id);
    onTestLiveState(id, `حالت «${label}» فعال شد`);
  };

  const handlePreviewBoop = () => {
    const reactions: FaceEmotion[] = ["happy", "wink", "laugh", "starry", "curious"];
    const next = reactions[Math.floor(Math.random() * reactions.length)];
    setBoopEmotion(next);
    window.setTimeout(() => setBoopEmotion(null), 1300);
  };

  const currentEyeNormalized: EyeStyle =
    appearance.eyeStyle === "pixel" || appearance.eyeStyle === "clock"
      ? appearance.eyeStyle
      : "dots";
  const activeStage =
    STAGE_STATES.find((s) => s.id === stageStateId) || STAGE_STATES[0];
  const isLightPill = Boolean(currentTheme.isLight);

  // Calm monochrome editorial tokens (high contrast in both dark and light modes)
  const pageBg = isDark ? "bg-[#090A0E] text-zinc-100" : "bg-[#FAFAFC] text-zinc-900";
  const hairline = isDark ? "border-white/[0.08]" : "border-zinc-900/[0.08]";
  const surface = isDark ? "bg-[#11131A]" : "bg-white";
  const surfaceSoft = isDark ? "bg-white/[0.03]" : "bg-zinc-900/[0.03]";
  const textSub = isDark ? "text-zinc-400" : "text-zinc-600";
  const textMuted = isDark ? "text-zinc-500" : "text-zinc-500";
  const btnPrimary = isDark
    ? "bg-zinc-100 text-zinc-950 hover:bg-white"
    : "bg-zinc-900 text-white hover:bg-zinc-800";
  const btnGhost = isDark
    ? "border-white/[0.12] bg-white/[0.03] text-zinc-200 hover:bg-white/[0.08]"
    : "border-zinc-900/[0.12] bg-white text-zinc-800 hover:bg-zinc-100";

  return (
    <div
      className={`relative z-20 min-h-screen transition-opacity duration-300 ${pageBg} ${
        expanded ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* ===== 1. ULTRA-CLEAN STICKY HEADER (center left open for floating Dynamic Island) ===== */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-colors ${
          isDark
            ? "bg-[#090A0E]/75 border-white/[0.07]"
            : "bg-[#FAFAFC]/80 border-zinc-900/[0.07]"
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-7 shrink-0">
            <a href="#top" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
              <img src="/icon.png" alt="آوا فلو" className="h-7 w-7 rounded-[10px]" />
              <span className="text-sm font-bold tracking-tight">آوا فلو</span>
            </a>

            <nav
              aria-label="پیمایش"
              className={`hidden lg:flex items-center gap-6 text-[13px] font-medium ${textSub}`}
            >
              <a href="#looks" className="hover:text-current transition-colors whitespace-nowrap">
                شخصی‌سازی
              </a>
              <a href="#features" className="hover:text-current transition-colors whitespace-nowrap">
                قابلیت‌ها
              </a>
              <a href="#download" className="hover:text-current transition-colors whitespace-nowrap">
                دانلود
              </a>
              <a href="#faq" className="hover:text-current transition-colors whitespace-nowrap">
                سؤال‌ها
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDesktopTheme}
              aria-label={isDark ? "پس‌زمینه روشن" : "پس‌زمینه تیره"}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${btnGhost}`}
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenAccountTab}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${btnGhost}`}
            >
              {user && (profile?.photoURL || user.photoURL) ? (
                <img
                  src={profile?.photoURL || user.photoURL || ""}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-4 w-4 rounded-full object-cover"
                />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span className="max-w-[96px] truncate">
                {user ? profile?.displayName?.split(" ")[0] || "حساب" : "ورود"}
              </span>
            </button>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="مخزن گیت‌هاب"
              className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${btnGhost}`}
            >
              <Github className="h-3.5 w-3.5" />
            </a>
            <a
              href="/api/export/windows-package"
              download="AvaFlow-Windows-Desktop.zip"
              rel="noopener"
              onClick={handleDownloadStart}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${btnPrimary}`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>دانلود</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ===== 2. SERENE, FLAGSHIP HERO ===== */}
        <section
          className={`relative overflow-hidden border-b ${hairline} ${
            isDark ? "ava-hero-aurora-dark" : "ava-hero-aurora-light"
          }`}
        >
          <div className="mx-auto max-w-5xl px-5 sm:px-8 pt-20 sm:pt-28 pb-16 sm:pb-24">
            <div className="text-center space-y-6">
              <p className={`text-xs font-medium tracking-wide ${textSub}`}>
                ویندوز ۱۰ و ۱۱ · نسخه{" "}
                <span dir="ltr" className="font-mono">
                  v{APP_VERSION}
                </span>
                {" · "}سبک و بدون تبلیغ
              </p>

              <h1
                className="mx-auto max-w-3xl text-4xl sm:text-5xl lg:text-[64px] font-bold leading-[1.14] tracking-[-0.025em]"
                style={{ textWrap: "balance" }}
              >
                گفتار تو، مستقیم روی صفحه.
              </h1>

              <p className={`mx-auto max-w-xl text-base sm:text-lg leading-relaxed ${textSub}`}>
                یک داینامیک آیسلند سبک و دقیق بالای صفحه‌ی ویندوز که گفتار فارسی و انگلیسی را
                در لحظه به متن تمیز تبدیل و مستقیماً در برنامه فعال تایپ می‌کند.
              </p>

              {/* Confident Minimal CTA Pair */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href="/api/export/windows-package"
                  download="AvaFlow-Windows-Desktop.zip"
                  rel="noopener"
                  onClick={handleDownloadStart}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${btnPrimary}`}
                >
                  {downloaded ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>{downloaded ? "دانلود آغاز شد" : "دانلود نسخه ویندوز"}</span>
                </a>

                <button
                  type="button"
                  onClick={onToggleRecord}
                  className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isRecording
                      ? "bg-rose-500 border-rose-500 text-white hover:bg-rose-400"
                      : btnGhost
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  <span>{isRecording ? "توقف و تبدیل صوت" : "شروع ضبط تست"}</span>
                </button>

                <button
                  type="button"
                  onClick={onPickFile}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${textSub} hover:text-current`}
                >
                  <Upload className="h-4 w-4" />
                  <span>فایل صوتی</span>
                </button>
              </div>

              {/* Quiet Inline Status Line */}
              <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 text-xs ${textMuted}`}>
                <button
                  type="button"
                  onClick={onOpenEngineTab}
                  className="inline-flex items-center gap-1.5 hover:underline underline-offset-4 cursor-pointer"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeBadgeDotHex }}
                  />
                  <span>موتور: {activeEngineBadge.shortLabel}</span>
                </button>
                <span aria-hidden="true">·</span>
                <span>زبان: {engineConfig.language === "en-US" ? "English" : "فارسی"}</span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="font-mono">
                  {appearance.hotkeyLabel}
                </span>
                {appearance.islandPaused && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onResumeFromPause}
                      className="text-amber-500 hover:underline cursor-pointer"
                    >
                      خروج از حالت بازی
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Single Focused Interactive Stage (replaces duplicate stacked pills) */}
            <div className={`mt-14 rounded-[28px] border shadow-[0_30px_90px_-36px_rgba(0,0,0,0.45)] overflow-hidden ${surface} ${hairline}`}>
              {/* Top Minimal Mode Strip */}
              <div className={`flex items-center gap-1 overflow-x-auto border-b px-3 py-2.5 ${hairline}`}>
                {STAGE_STATES.map((st) => {
                  const Icon = st.icon;
                  const active = stageStateId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleStageSwitch(st.id, st.label)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active ? btnPrimary : `${textSub} hover:text-current`
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Generous Breathing Stage Body */}
              <div className="px-6 sm:px-12 py-12 sm:py-16 flex flex-col items-center text-center gap-6">
                <p className={`text-lg sm:text-xl font-medium max-w-2xl leading-relaxed ${isDark ? "text-zinc-200" : "text-zinc-800"}`}>
                  {activeStage.sample}
                </p>
                <p className={`text-xs ${textMuted}`}>{activeStage.caption}</p>
              </div>
            </div>
          </div>
        </section>

        {/* ===== 3. SIGNATURE CUSTOMIZATION STAGE (Clean 2-Column, Zero Card Soup) ===== */}
        <section id="looks" className={`border-b ${hairline} py-24 sm:py-32 px-5 sm:px-8`}>
          <div className="mx-auto max-w-6xl space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className={`text-xs font-semibold ${textMuted}`}>شخصی‌سازی</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                ظاهر آیسلند، دقیقاً به سلیقه تو
              </h2>
              <p className={`text-sm sm:text-base leading-relaxed ${textSub}`}>
                ۹ سبک چشم زنده (با دنبال‌کردن حرکت ماوس) و پوسته‌های مینیمال، روشن و متحرک.
                تغییرات همان لحظه روی کپسول بالای صفحه اعمال می‌شوند.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Right (5 cols): Single Generous Live Preview Stage */}
              <div className="lg:col-span-5 space-y-4">
                <div
                  className={`flex flex-col items-center justify-center rounded-[28px] border min-h-[290px] p-8 gap-6 ${surface} ${hairline}`}
                >
                  <button
                    type="button"
                    onClick={handlePreviewBoop}
                    title="کلیک کن تا واکنش نشان دهد"
                    aria-label="پیش‌نمایش زنده کپسول آوا فلو"
                    className={`flex h-24 w-full max-w-[290px] items-center justify-center rounded-full border shadow-[0_24px_54px_-20px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.03] active:scale-[0.98] cursor-pointer ${
                      isLightPill ? "border-zinc-900/15" : "border-white/15"
                    } ${currentTheme.animatedClass || ""}`}
                    style={{
                      backgroundColor: currentTheme.animatedClass
                        ? undefined
                        : currentTheme.islandBg,
                    }}
                  >
                    <IslandFace
                      emotion={boopEmotion || activeEmotion}
                      eyeStyle={currentEyeNormalized}
                      dotShape={appearance.dotShape}
                      ledColor={appearance.ledColor}
                      density={appearance.density}
                      blushEnabled={appearance.blushEnabled}
                      blushColor={currentTheme.blushColor}
                      glowIntensity={appearance.glowIntensity}
                      followCursor={appearance.followCursor}
                      ecoMode={appearance.ecoMode}
                      inkColor={isLightPill ? currentTheme.inkHex || "#18181B" : undefined}
                      isLightSurface={isLightPill}
                      width={196}
                      height={58}
                    />
                  </button>

                  <div className="text-center space-y-2.5">
                    <div className="text-sm font-semibold">
                      {currentTheme.name} ·{" "}
                      {EYE_STYLE_LIST.find((e) => e.id === currentEyeNormalized)?.label}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {(
                        [
                          { id: "happy", label: "خوشحال" },
                          { id: "love", label: "عشق" },
                          { id: "starry", label: "ذوق‌زده" },
                          { id: "wink", label: "چشمک" },
                          { id: "music", label: "موسیقی" },
                          { id: "thinking", label: "فکر" },
                          { id: "sleepy", label: "خواب" },
                        ] as const
                      ).map((emo) => (
                        <button
                          key={emo.id}
                          type="button"
                          onClick={() => onTestLiveState(emo.id, `حالت «${emo.label}» فعال شد`)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                            (boopEmotion || activeEmotion) === emo.id
                              ? btnPrimary
                              : `${surfaceSoft} ${textSub} hover:text-current`
                          }`}
                        >
                          {emo.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Clean single-line material selector */}
                <div className={`grid grid-cols-4 gap-1 rounded-2xl p-1 ${surfaceSoft}`}>
                  {(
                    [
                      { id: "glass", label: "شیشه‌ای" },
                      { id: "matte", label: "مات" },
                      { id: "metallic", label: "فلزی" },
                      { id: "aurora-rim", label: "شفق" },
                    ] as const
                  ).map((m) => {
                    const active = (appearance.capsuleMaterial || "glass") === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMaterial(m.id)}
                        className={`rounded-xl py-2 text-xs font-medium cursor-pointer transition-colors ${
                          active ? btnPrimary : `${textSub} hover:text-current`
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Left (7 cols): Tabbed Selector (NEVER dumps 25 cards at once) */}
              <div className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className={`inline-flex items-center gap-1 rounded-2xl p-1 ${surfaceSoft}`}>
                    <button
                      type="button"
                      onClick={() => setCustomizerTab("eyes")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        customizerTab === "eyes" ? btnPrimary : `${textSub} hover:text-current`
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>سبک چشم‌ها</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomizerTab("themes")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        customizerTab === "themes" ? btnPrimary : `${textSub} hover:text-current`
                      }`}
                    >
                      <Palette className="h-3.5 w-3.5" />
                      <span>پوسته‌ها</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenAppearanceTab}
                    className={`inline-flex items-center gap-1 text-xs font-medium hover:underline underline-offset-4 cursor-pointer whitespace-nowrap ${textSub}`}
                  >
                    <span>تنظیمات کامل ظاهر و صدا</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                </div>

                {customizerTab === "eyes" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {EYE_STYLE_LIST.map((style) => {
                      const active = currentEyeNormalized === style.id;
                      const isHover = hoveredEye === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => {
                            onSelectEyeStyle(style.id);
                            onNotify(`سبک چشم «${style.label}» فعال شد`);
                          }}
                          onMouseEnter={() => setHoveredEye(style.id)}
                          onMouseLeave={() => setHoveredEye(null)}
                          className={`rounded-2xl border p-3.5 text-right transition-colors cursor-pointer ${
                            active
                              ? isDark
                                ? "bg-white/[0.09] border-white/35"
                                : "bg-zinc-900 text-white border-zinc-900"
                              : `${surface} ${hairline} hover:border-zinc-500/40`
                          }`}
                        >
                          <div
                            className={`mb-3 flex h-12 w-full items-center justify-center rounded-full border ${
                              active && !isDark
                                ? "bg-zinc-800 border-white/10"
                                : isLightPill
                                  ? "bg-[#F4F4F5] border-zinc-900/15"
                                  : "bg-[#06070A] border-white/12"
                            }`}
                          >
                            <IslandFace
                              emotion={isHover ? "happy" : active ? activeEmotion : "idle"}
                              eyeStyle={style.id}
                              ledColor={appearance.ledColor}
                              dotShape={appearance.dotShape}
                              density="bold"
                              width={90}
                              height={28}
                              forceStatic={!isHover && !active}
                              followCursor={false}
                              inkColor={
                                !(active && !isDark) && isLightPill ? "#18181B" : undefined
                              }
                              isLightSurface={!(active && !isDark) && isLightPill}
                            />
                          </div>
                          <div className="text-xs font-semibold">{style.label}</div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className={`inline-flex flex-wrap items-center gap-1 rounded-xl p-1 ${surfaceSoft}`}>
                      {THEME_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setThemeCat(cat.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                            themeCat === cat.id ? btnPrimary : `${textSub} hover:text-current`
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {getThemesByCategory(themeCat).map((t) => {
                        const active = appearance.themeId === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => onSelectTheme(t.id)}
                            className={`rounded-2xl border p-3 text-right transition-colors cursor-pointer ${
                              active
                                ? isDark
                                  ? "bg-white/[0.09] border-white/35"
                                  : "bg-zinc-900 text-white border-zinc-900"
                                : `${surface} ${hairline} hover:border-zinc-500/40`
                            }`}
                          >
                            <div
                              className={`mb-2.5 flex h-12 w-full items-center justify-center rounded-full border overflow-hidden ${
                                t.isLight ? "border-zinc-900/15" : "border-white/15"
                              } ${t.animatedClass || ""}`}
                              style={{
                                backgroundColor: t.animatedClass ? undefined : t.islandBg,
                              }}
                            >
                              <IslandFace
                                emotion="idle"
                                eyeStyle={currentEyeNormalized}
                                ledColor={t.defaultLed}
                                dotShape={t.defaultDotShape}
                                density="bold"
                                width={82}
                                height={26}
                                forceStatic
                                followCursor={false}
                                inkColor={t.inkHex}
                                isLightSurface={Boolean(t.isLight)}
                              />
                            </div>
                            <div className="text-xs font-semibold truncate">{t.name}</div>
                            <div className={`text-[10.5px] truncate mt-0.5 ${active && !isDark ? "text-zinc-300" : textMuted}`}>
                              {t.subtitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ===== 4. CORE CAPABILITIES — EDITORIAL 3-ROW LAYOUT (No nested box clutter!) ===== */}
        <section id="features" className="mx-auto max-w-6xl px-5 sm:px-8 py-24 sm:py-32">
          <div className={`divide-y ${hairline}`}>
            {/* Row 01: Direct Voice Injection */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-16 sm:pb-20 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className={`text-xs font-mono ${textMuted}`}>01</span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  تایپ صوتی مستقیم در هر برنامه
                </h2>
                <p className={`text-sm sm:text-base leading-relaxed ${textSub}`}>
                  متن تبدیل‌شده بدون نیاز به کپی و پیست دستی، با تزریق پایدار Win32 مستقیماً
                  در Word، تلگرام، VS Code یا مرورگر تایپ می‌شود.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onOpenWindowsTab}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4 cursor-pointer`}
                  >
                    <span>تنظیمات تزریق و میانبر ویندوز</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className={`rounded-[26px] border p-6 sm:p-8 space-y-5 ${surface} ${hairline}`}>
                  <div className={`flex items-center justify-between text-xs ${textMuted}`}>
                    <span className="inline-flex items-center gap-2">
                      <Keyboard className="h-4 w-4" />
                      <span>چرخه تایپ مستقیم</span>
                    </span>
                    <span dir="ltr" className="font-mono">
                      {appearance.hotkeyLabel}
                    </span>
                  </div>
                  <div className={`rounded-2xl p-5 space-y-2 ${surfaceSoft}`}>
                    <div className={`text-[11px] ${textMuted}`}>خروجی تزریق‌شده در پنجره فعال</div>
                    <p className="text-sm sm:text-base leading-relaxed">
                      «فردا ساعت ده صبح جلسه بررسی طراحی برگزار می‌شود و نسخه نهایی بعد از
                      اصلاحات منتشر خواهد شد.»
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 02: Interactive Live Persian Text Polish Demo */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 py-16 sm:py-20 items-center">
              <div className="lg:col-span-5 lg:order-2 space-y-4">
                <span className={`text-xs font-mono ${textMuted}`}>02</span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  پالایش هوشمند متن فارسی، مرتبط با کار واقعی
                </h2>
                <p className={`text-sm sm:text-base leading-relaxed ${textSub}`}>
                  به‌جای ابزارهای بی‌ربط، فقط قابلیت‌هایی که واقعاً کنار تایپ صوتی به کار
                  می‌آیند اضافه شده‌اند: اصلاح کیبورد اشتباه، نیم‌فاصله، حروف ي/ك، اعداد و
                  عبارات آماده یک‌کلیکه.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={onOpenToolsTab}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4 cursor-pointer"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>باز کردن بخش پالایش متن</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 lg:order-1">
                <div className={`rounded-[26px] border p-6 sm:p-8 space-y-4 ${surface} ${hairline}`}>
                  <div className={`flex items-center justify-between gap-2 text-xs ${textMuted}`}>
                    <span>پیش‌نمایش زنده — دکمه‌ها را امتحان کنید</span>
                    <button
                      type="button"
                      onClick={() => setDemoText(DEMO_PERSIAN_RAW)}
                      className="inline-flex items-center gap-1 hover:text-current cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>بازنشانی</span>
                    </button>
                  </div>

                  <textarea
                    value={demoText}
                    onChange={(e) => setDemoText(e.target.value)}
                    rows={3}
                    dir="auto"
                    aria-label="نمونه پالایش متن فارسی"
                    className={`w-full rounded-2xl border p-4 text-sm leading-relaxed outline-none resize-none ${
                      isDark
                        ? "bg-white/[0.03] border-white/[0.1] text-zinc-100 focus:border-white/30"
                        : "bg-zinc-50 border-zinc-900/[0.1] text-zinc-900 focus:border-zinc-900/30"
                    }`}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDemoText((t) => polishPersianText(t))}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${btnPrimary}`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>پالایش کامل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoText((t) => fixPersianHalfSpaces(t))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${btnGhost}`}
                    >
                      نیم‌فاصله
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoText((t) => normalizePersianLetters(t))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${btnGhost}`}
                    >
                      اصلاح ي/ك
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoText((t) => convertDigits(t, "fa"))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${btnGhost}`}
                    >
                      اعداد فارسی
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoText(fixKeyboardLayout(DEMO_SAMPLE_RAW).output)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${btnGhost}`}
                    >
                      تست «sghl» → سلام
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 03: Privacy, Offline Whisper & Silent Auto-Update */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-16 sm:pt-20 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className={`text-xs font-mono ${textMuted}`}>03</span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  سبک، آفلاین و امن روی ویندوز
                </h2>
                <p className={`text-sm sm:text-base leading-relaxed ${textSub}`}>
                  می‌توانی بین سرویس ابری، API شخصی (با رمزنگاری DPAPI) یا مدل کاملاً آفلاین
                  Whisper جابه‌جا شوی. آپدیت‌ها نیز به‌صورت خودکار و بی‌دردسر از منبع خودش
                  نصب می‌شوند.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={onOpenEngineTab}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>تنظیم موتور و مدل</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenInfoTab}
                    className={`inline-flex items-center gap-1 text-xs font-medium hover:underline underline-offset-4 cursor-pointer ${textSub}`}
                  >
                    <span>حریم خصوصی</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className={`grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden rounded-[26px] border ${hairline} ${isDark ? "bg-white/[0.08]" : "bg-zinc-900/[0.08]"}`}>
                  <div className={`p-6 space-y-2.5 ${surface}`}>
                    <Cpu className="h-5 w-5 opacity-75" />
                    <div className="text-sm font-semibold">مدل آفلاین Whisper</div>
                    <p className={`text-xs leading-relaxed ${textSub}`}>
                      اجرای محلی بدون خروج صدا از سیستم شما.
                    </p>
                  </div>
                  <div className={`p-6 space-y-2.5 ${surface}`}>
                    <Lock className="h-5 w-5 opacity-75" />
                    <div className="text-sm font-semibold">رمزنگاری DPAPI</div>
                    <p className={`text-xs leading-relaxed ${textSub}`}>
                      ذخیره ایمن کلیدهای API فقط روی سیستم خودتان.
                    </p>
                  </div>
                  <div className={`p-6 space-y-2.5 ${surface}`}>
                    <ShieldCheck className="h-5 w-5 opacity-75" />
                    <div className="text-sm font-semibold">آپدیت خودکار</div>
                    <p className={`text-xs leading-relaxed ${textSub}`}>
                      دریافت و نصب یک‌کلیکه نسخه‌های جدید از گیت‌هاب.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== 5. QUIET DOWNLOAD BAND ===== */}
        <section id="download" className={`border-t ${hairline} py-24 sm:py-28 px-5 sm:px-8`}>
          <div className="mx-auto max-w-4xl text-center space-y-7">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              آماده نصب روی ویندوز
            </h2>
            <p className={`mx-auto max-w-xl text-sm sm:text-base leading-relaxed ${textSub}`}>
              فایل نصبی همراه اسکریپت ساخت <span dir="ltr" className="font-mono">AvaFlow-Setup.exe</span> و جادوگر راه‌اندازی ۳ مرحله‌ای.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href="/api/export/windows-package"
                download="AvaFlow-Windows-Desktop.zip"
                rel="noopener"
                onClick={handleDownloadStart}
                className={`inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap ${btnPrimary}`}
              >
                {downloaded ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>دانلود پکیج ویندوز (v{APP_VERSION})</span>
              </a>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className={`rounded-full border px-6 py-3.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${btnGhost}`}
              >
                راهنمای راه‌اندازی ۳ مرحله‌ای
              </button>
            </div>
          </div>
        </section>

        {/* ===== 6. CLEAN FAQ ACCORDION ===== */}
        <section id="faq" className="mx-auto max-w-3xl px-5 sm:px-8 pb-24 space-y-6">
          <h2 className="text-2xl font-bold tracking-tight text-center">سؤال‌های پرتکرار</h2>
          <div className={`divide-y border-y ${hairline}`}>
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-50 transition-transform group-open:rotate-180" />
                </summary>
                <p className={`mt-3 text-xs sm:text-sm leading-relaxed ${textSub}`}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* ===== 7. MINIMAL FOOTER ===== */}
      <footer className={`border-t py-8 px-5 sm:px-8 ${hairline}`}>
        <div className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs ${textMuted}`}>
          <div className="flex items-center gap-2.5">
            <img src="/icon.png" alt="آوا فلو" className="h-5 w-5 rounded-md" />
            <span className={isDark ? "font-semibold text-zinc-200" : "font-semibold text-zinc-900"}>
              آوا فلو
            </span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono">
              v{APP_VERSION}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>GitHub</span>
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
              حریم خصوصی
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
        </div>
      </footer>
    </div>
  );
});
