import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Download,
  Eye,
  Leaf,
  Palette,
  Power,
  SlidersHorizontal,
  Upload,
  Volume2,
} from "lucide-react";
import { THEME_CATEGORIES, THEME_LIST, getThemesByCategory } from "../../data/themes";
import { downloadTextFile } from "../../utils/customProvider";
import { getJalaliCalendarState } from "../../utils/jalaliCalendar";
import {
  EMOTION_LABELS,
  EYE_STYLE_LIST,
  LED_PALETTES,
  SOUND_PACK_LABELS,
  type AppearanceConfig,
  type CapsuleMaterial,
  type DotShape,
  type EyeStyle,
  type FaceEmotion,
  type IslandPosition,
  type IslandScale,
  type LedColorId,
  type MatrixDensity,
  type SeasonalThemeId,
  type SoundPackId,
} from "../../types/app";
import { IslandFace } from "../IslandFace";

type LookSection = "themes" | "eyes" | "more";

interface AppearanceTabProps {
  config: AppearanceConfig;
  onChange: (patch: Partial<AppearanceConfig>) => void;
  previewEmotion: FaceEmotion;
  onPreviewEmotion: (emotion: FaceEmotion) => void;
  onTestSoundPack: (pack: SoundPackId) => void;
  onNotify: (msg: string) => void;
  isLightSurface?: boolean;
}

const POSITIONS: { id: IslandPosition; label: string }[] = [
  { id: "top-center", label: "بالا وسط" },
  { id: "top-right", label: "بالا راست" },
  { id: "top-left", label: "بالا چپ" },
  { id: "bottom-center", label: "پایین وسط" },
];

const DENSITIES: { id: MatrixDensity; label: string }[] = [
  { id: "bold", label: "درشت" },
  { id: "classic", label: "کلاسیک" },
  { id: "fine", label: "ظریف" },
];

const DOT_SHAPES: { id: DotShape; label: string }[] = [
  { id: "circle", label: "دایره‌ای" },
  { id: "squircle", label: "مربع گرد" },
  { id: "diamond", label: "لوزی" },
];

const SCALES: { id: IslandScale; label: string }[] = [
  { id: "compact", label: "جمع‌وجور" },
  { id: "standard", label: "استاندارد" },
  { id: "large", label: "بزرگ" },
];

const MATERIALS: { id: CapsuleMaterial; label: string; desc: string }[] = [
  { id: "glass", label: "شیشه‌ای", desc: "انحنای براق و انعکاس ظریف" },
  { id: "matte", label: "مات مخملی", desc: "آرام، یکدست و بدون انعکاس" },
  { id: "metallic", label: "فلزی برس‌خورده", desc: "نور مورب آلومینیوم آنودایز" },
  { id: "aurora-rim", label: "لبه شفق", desc: "حاشیه نوری متحرک دو‌رنگ" },
];

const SUBTABS: { id: LookSection; label: string; icon: typeof Palette }[] = [
  { id: "themes", label: "تم‌ها", icon: Palette },
  { id: "eyes", label: "چشم و حالت", icon: Eye },
  { id: "more", label: "تنظیمات بیشتر", icon: SlidersHorizontal },
];

export function AppearanceTab({
  config,
  onChange,
  previewEmotion,
  onPreviewEmotion,
  onTestSoundPack,
  onNotify,
  isLightSurface = false,
}: AppearanceTabProps) {
  const importSettingsRef = useRef<HTMLInputElement | null>(null);
  const isDesktop =
    typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);
  const [section, setSection] = useState<LookSection>("themes");
  const [themeCat, setThemeCat] = useState<"minimal" | "animated" | "event" | "seasonal">(
    () => THEME_LIST.find((t) => t.id === config.themeId)?.category || "minimal",
  );
  const [hoveredEye, setHoveredEye] = useState<EyeStyle | null>(null);
  const [autoStart, setAutoStart] = useState(false);
  const [autoStartBusy, setAutoStartBusy] = useState(false);

  useEffect(() => {
    if (!isDesktop || !window.avaflowDesktop?.getStartAtLogin) return;
    let cancelled = false;
    window.avaflowDesktop
      .getStartAtLogin()
      .then((enabled) => {
        if (!cancelled) setAutoStart(Boolean(enabled));
      })
      .catch(() => {
        // ignore startup query errors
      });
    return () => {
      cancelled = true;
    };
  }, [isDesktop]);

  const handleToggleAutoStart = async () => {
    const bridge = window.avaflowDesktop;
    if (!bridge || autoStartBusy) return;
    const next = !autoStart;
    setAutoStartBusy(true);
    try {
      const res = await bridge.setStartAtLogin(next);
      if (res && typeof res === "object" && "ok" in res && !res.ok) {
        onNotify(res.error || "خطا در تغییر راه‌اندازی خودکار با ویندوز");
      } else {
        const applied =
          res && typeof res === "object" && typeof res.enabled === "boolean"
            ? res.enabled
            : next;
        setAutoStart(applied);
        onNotify(
          applied
            ? "راه‌اندازی خودکار با ویندوز فعال شد"
            : "راه‌اندازی خودکار با ویندوز غیرفعال شد",
        );
      }
    } catch {
      onNotify("خطا در تغییر راه‌اندازی خودکار با ویندوز");
    } finally {
      setAutoStartBusy(false);
    }
  };

  const applyTheme = (themeId: SeasonalThemeId) => {
    const theme = THEME_LIST.find((t) => t.id === themeId);
    if (!theme) return;
    onChange({
      themeId: theme.id,
      ledColor: theme.defaultLed,
      dotShape: theme.defaultDotShape,
      particleIntensity: theme.particleKind === "none" ? 0 : Math.max(config.particleIntensity, 55),
    });
  };

  const handleExportSettings = () => {
    downloadTextFile(
      JSON.stringify(config, null, 2),
      `avaflow-settings-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json",
    );
    onNotify("تنظیمات ظاهر ذخیره شد");
  };

  const handleImportSettings = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad");
      onChange(parsed as Partial<AppearanceConfig>);
      onNotify("تنظیمات ظاهر بازیابی شد");
    } catch {
      onNotify("فایل تنظیمات معتبر نیست");
    }
  };

  const jalali = useMemo(() => getJalaliCalendarState(), []);
  const recommendedTheme = THEME_LIST.find((t) => t.id === jalali.recommendedThemeId);
  const currentEyeNormalized: EyeStyle =
    config.eyeStyle === "pixel" || config.eyeStyle === "clock" ? config.eyeStyle : "dots";

  // Adaptive contrast classes so light themes (`paper`, `sand`) stay crystal crisp
  const textMain = isLightSurface ? "text-zinc-900" : "text-zinc-100";
  const textSub = isLightSurface ? "text-zinc-600" : "text-zinc-400";
  const textMuted = isLightSurface ? "text-zinc-500" : "text-zinc-500";
  const borderLine = isLightSurface ? "border-zinc-900/[0.1]" : "border-white/[0.08]";
  const cardIdle = isLightSurface
    ? "bg-zinc-900/[0.04] border-zinc-900/[0.1] hover:bg-zinc-900/[0.08]"
    : "bg-white/[0.025] border-white/[0.07] hover:bg-white/[0.07]";
  const cardActive = isLightSurface
    ? "bg-zinc-900/[0.11] border-zinc-900/40"
    : "bg-white/[0.12] border-white/40";
  const segTrack = isLightSurface ? "bg-zinc-900/[0.07]" : "bg-white/[0.05]";
  const segActive = isLightSurface
    ? "bg-zinc-900 text-white"
    : "bg-zinc-100 text-zinc-950";
  const segIdle = isLightSurface
    ? "text-zinc-600 hover:text-zinc-950"
    : "text-zinc-300 hover:text-white";
  const btnSoft = isLightSurface
    ? "bg-zinc-900/[0.06] text-zinc-900 hover:bg-zinc-900/[0.12]"
    : "bg-white/[0.06] text-zinc-100 hover:bg-white/[0.12]";
  const accentInput = isLightSurface ? "accent-zinc-900" : "accent-zinc-200";

  return (
    <div className="space-y-4">
      {/* Clean 3-subtab Look header */}
      <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${borderLine}`}>
        <div>
          <h3 className={`text-sm font-semibold ${textMain}`}>ظاهر و چهره (Look)</h3>
          <p className={`text-[11px] mt-0.5 ${textSub}`}>
            تم‌ها، سبک چشم‌ها و تنظیمات رفتاری کپسول را به‌صورت کاملاً جداگانه تنظیم کنید.
          </p>
        </div>

        <div className={`inline-flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
          {SUBTABS.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active ? segActive : segIdle
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== SUBTAB 1: THEMES ===== */}
      {section === "themes" && (
        <div className="space-y-5">
          {/* Jalali Calendar Automatic Seasonal/Event Theme Sync */}
          <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${cardIdle}`}>
            <div className="flex items-start gap-2.5 min-w-0">
              <CalendarDays
                className={`h-4 w-4 mt-0.5 shrink-0 ${
                  isLightSurface ? "text-emerald-700" : "text-emerald-400"
                }`}
              />
              <div className="min-w-0">
                <div className={`text-xs font-semibold ${textMain}`}>
                  هماهنگی هوشمند با تقویم شمسی سیستم
                </div>
                <div className={`text-[11px] mt-0.5 ${textSub}`}>
                  امروز:{" "}
                  <span className={`font-medium ${textMain}`}>
                    {jalali.weekdayName} {jalali.formatted}
                  </span>
                  {" · "}
                  پیشنهاد امروز:{" "}
                  <span
                    className={`font-medium ${
                      isLightSurface ? "text-emerald-700" : "text-emerald-300"
                    }`}
                  >
                    {recommendedTheme?.name || jalali.seasonLabel}
                  </span>
                  {jalali.eventLabel ? ` (${jalali.eventLabel})` : ` (فصل ${jalali.seasonLabel})`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  applyTheme(jalali.recommendedThemeId);
                  onNotify(`تم «${recommendedTheme?.name}» متناسب با امروز اعمال شد`);
                }}
                className={`rounded-xl px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${btnSoft}`}
              >
                اعمال تم امروز
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !config.autoCalendarTheme;
                  onChange({ autoCalendarTheme: next });
                  if (next) applyTheme(jalali.recommendedThemeId);
                  onNotify(
                    next
                      ? "تغییر خودکار تم بر اساس تقویم شمسی فعال شد"
                      : "تغییر خودکار تم تقویم غیرفعال شد",
                  );
                }}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  config.autoCalendarTheme
                    ? isLightSurface
                      ? "bg-emerald-600 border-emerald-700 text-white"
                      : "bg-emerald-500/20 border-emerald-400/35 text-emerald-100"
                    : cardIdle + " " + textSub
                }`}
              >
                {config.autoCalendarTheme ? "خودکار: روشن" : "خودکار: خاموش"}
              </button>
            </div>
          </div>

          {/* Clean single-category theme showcase (lighter DOM + zero visual clutter) */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`inline-flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
                {THEME_CATEGORIES.map((cat) => {
                  const active = themeCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setThemeCat(cat.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active ? segActive : segIdle
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
              <span className={`text-[11px] ${textMuted}`}>
                {THEME_CATEGORIES.find((c) => c.id === themeCat)?.desc}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {getThemesByCategory(themeCat).map((theme) => {
                const active = config.themeId === theme.id;
                const isTodayRec = jalali.recommendedThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => applyTheme(theme.id)}
                    className={`theme-swatch-card relative text-right rounded-2xl p-3 border cursor-pointer ${
                      active ? cardActive : cardIdle
                    }`}
                  >
                    {isTodayRec && (
                      <span
                        className="absolute top-2 left-2 h-1.5 w-1.5 rounded-full bg-emerald-500"
                        title="پیشنهاد تقویم امروز"
                      />
                    )}
                    <div
                      className={`mb-2.5 flex h-12 w-full items-center justify-center rounded-full border overflow-hidden ${
                        theme.isLight ? "border-zinc-900/15" : "border-white/12"
                      } ${theme.animatedClass || ""}`}
                      style={{
                        backgroundColor: theme.animatedClass ? undefined : theme.islandBg,
                        boxShadow: active ? `0 0 18px -4px ${theme.islandTopGlow}` : "none",
                      }}
                    >
                      <IslandFace
                        emotion="idle"
                        eyeStyle={currentEyeNormalized}
                        ledColor={theme.defaultLed}
                        dotShape={theme.defaultDotShape}
                        density="bold"
                        width={86}
                        height={28}
                        forceStatic
                        followCursor={false}
                        inkColor={theme.inkHex}
                        isLightSurface={Boolean(theme.isLight)}
                      />
                    </div>
                    <div className={`text-xs font-semibold truncate ${textMain}`}>
                      {theme.name}
                    </div>
                    <div className={`text-[10px] truncate mt-0.5 ${textSub}`}>
                      {theme.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===== SUBTAB 2: EYES & EXPRESSIONS ===== */}
      {section === "eyes" && (
        <div className="space-y-5">
          {/* All 9 Eye Styles + Clock live mini-pills */}
          <div className={`space-y-2.5 pb-4 border-b ${borderLine}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${textMain}`}>
                سبک چشم و نمایشگر کپسول ({EYE_STYLE_LIST.length} حالت)
              </span>
              <span className={`text-[11px] ${textSub}`}>
                ماوس را روی هر کارت ببرید تا واکنش زنده را ببینید
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {EYE_STYLE_LIST.map((style) => {
                const active = currentEyeNormalized === style.id;
                const isHover = hoveredEye === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      onChange({ eyeStyle: style.id });
                      onNotify(`سبک چشم «${style.label}» فعال شد`);
                    }}
                    onMouseEnter={() => setHoveredEye(style.id)}
                    onMouseLeave={() => setHoveredEye(null)}
                    className={`rounded-2xl border p-2.5 text-right transition-colors cursor-pointer ${
                      active ? cardActive : cardIdle
                    }`}
                  >
                    <div
                      className={`mb-2 flex h-12 w-full items-center justify-center rounded-full border ${
                        isLightSurface
                          ? "bg-[#F3F4F6] border-zinc-900/15"
                          : "bg-[#06070A] border-white/12"
                      }`}
                    >
                      <IslandFace
                        emotion={isHover ? "happy" : active ? previewEmotion : "idle"}
                        eyeStyle={style.id}
                        ledColor={config.ledColor}
                        dotShape={config.dotShape}
                        density="classic"
                        width={102}
                        height={32}
                        forceStatic={!isHover && !active}
                        followCursor={false}
                        inkColor={isLightSurface ? "#18181B" : undefined}
                        isLightSurface={isLightSurface}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${textMain}`}>{style.label}</span>
                      {active && (
                        <span className={`text-[10px] font-medium ${textSub}`}>فعال</span>
                      )}
                    </div>
                    <div className={`text-[10px] mt-0.5 truncate ${textSub}`}>{style.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 21-Emotion tester with live reactive preview & distinct sound signatures */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${textMain}`}>
                حالات احساسی و افکت صوتی ({EMOTION_LABELS.length} حالت روی تمام سبک‌ها)
              </span>
              <span className={`text-[11px] ${textSub}`}>
                حالت فعال:{" "}
                <strong className={textMain}>
                  {EMOTION_LABELS.find((e) => e.id === previewEmotion)?.label || "آرام"}
                </strong>
              </span>
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 ${cardIdle}`}>
              <div
                className={`flex h-12 w-40 items-center justify-center rounded-full border shrink-0 ${
                  isLightSurface
                    ? "bg-[#F3F4F6] border-zinc-900/15"
                    : "bg-[#06070A] border-white/12"
                }`}
              >
                <IslandFace
                  emotion={previewEmotion}
                  eyeStyle={currentEyeNormalized}
                  ledColor={config.ledColor}
                  dotShape={config.dotShape}
                  density="classic"
                  blushEnabled={config.blushEnabled}
                  glowIntensity={config.glowIntensity}
                  width={118}
                  height={34}
                  followCursor={false}
                  inkColor={isLightSurface ? "#18181B" : undefined}
                  isLightSurface={isLightSurface}
                />
              </div>
              <p className={`text-[11px] flex-1 min-w-[180px] leading-relaxed ${textSub}`}>
                هر ۲۱ احساس (شامل موسیقی، قطع و وصل اینترنت، عشق، خنده، ذوق‌زده، چشمک، فکر و خواب‌آلود)
                روی سبک چشم انتخاب‌شده به‌صورت زنده اجرا می‌شوند.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EMOTION_LABELS.map((item) => {
                const active = previewEmotion === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPreviewEmotion(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? segActive : btnSoft
                    }`}
                  >
                    <Volume2 className={`h-3 w-3 ${active ? "opacity-90" : "opacity-50"}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===== SUBTAB 3: MORE SETTINGS ===== */}
      {section === "more" && (
        <div className="space-y-5">
          {/* Face geometry, dot shape, density, scale */}
          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3.5 pb-4 border-b ${borderLine}`}>
            <div className="space-y-1.5">
              <div className={`text-[11px] ${textSub}`}>فرم نقاط LED</div>
              <div className={`flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
                {DOT_SHAPES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ dotShape: opt.id })}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      config.dotShape === opt.id ? segActive : segIdle
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className={`text-[11px] ${textSub}`}>تراکم ماتریس نقطه‌ای</div>
              <div className={`flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
                {DENSITIES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ density: opt.id })}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      config.density === opt.id ? segActive : segIdle
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className={`text-[11px] ${textSub}`}>اندازه کلی آیسلند</div>
              <div className={`flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
                {SCALES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ scale: opt.id })}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      config.scale === opt.id ? segActive : segIdle
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Capsule material finish & ambient rim halo */}
          <div className={`space-y-2.5 pb-4 border-b ${borderLine}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${textMain}`}>
                جنس بدنه و هاله نوری کپسول
              </span>
              <button
                type="button"
                onClick={() => onChange({ ambientRimGlow: config.ambientRimGlow === false })}
                className={`capsule-btn rounded-lg px-2.5 py-1 text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                  config.ambientRimGlow !== false ? cardActive + " " + textMain : cardIdle + " " + textSub
                }`}
              >
                {config.ambientRimGlow !== false ? "هاله زنده: روشن" : "هاله زنده: خاموش"}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MATERIALS.map((mat) => {
                const active = (config.capsuleMaterial || "glass") === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => onChange({ capsuleMaterial: mat.id })}
                    className={`capsule-btn text-right rounded-xl px-3 py-2 border cursor-pointer ${
                      active ? cardActive + " " + textMain : cardIdle + " " + textSub
                    }`}
                  >
                    <div className={`text-xs font-medium ${textMain}`}>{mat.label}</div>
                    <div className={`text-[10px] mt-0.5 truncate ${textSub}`}>{mat.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LED colors */}
          <div className={`space-y-2 pb-4 border-b ${borderLine}`}>
            <div className={`text-[11px] ${textSub}`}>رنگ نور ماتریس نقطه‌ای</div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {(Object.keys(LED_PALETTES) as LedColorId[]).map((cid) => {
                const palette = LED_PALETTES[cid];
                const active = config.ledColor === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onChange({ ledColor: cid })}
                    className={`flex flex-col items-center gap-1.5 rounded-xl py-2 px-1 border transition-all cursor-pointer ${
                      active ? cardActive : cardIdle
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{
                        backgroundColor: palette.primary,
                        boxShadow: active ? `0 0 10px ${palette.glow}` : "none",
                      }}
                    />
                    <span className={`text-[10px] whitespace-nowrap ${textMain}`}>
                      {palette.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders: glow, particles, opacity */}
          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3.5 pb-4 border-b ${borderLine}`}>
            <label className="space-y-1.5 block">
              <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                <span>شدت درخشش LED</span>
                <span className={`font-mono tabular-nums ${textMain}`}>{config.glowIntensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={config.glowIntensity}
                onChange={(e) => onChange({ glowIntensity: Number(e.target.value) })}
                className={`w-full cursor-pointer ${accentInput}`}
              />
            </label>

            <label className="space-y-1.5 block">
              <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                <span>تراکم ذرات فصلی</span>
                <span className={`font-mono tabular-nums ${textMain}`}>
                  {config.particleIntensity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={config.particleIntensity}
                onChange={(e) => onChange({ particleIntensity: Number(e.target.value) })}
                className={`w-full cursor-pointer ${accentInput}`}
              />
            </label>

            <label className="space-y-1.5 block">
              <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                <span>شفافیت بدنه آیسلند</span>
                <span className={`font-mono tabular-nums ${textMain}`}>{config.islandOpacity}%</span>
              </div>
              <input
                type="range"
                min={72}
                max={100}
                value={config.islandOpacity}
                onChange={(e) => onChange({ islandOpacity: Number(e.target.value) })}
                className={`w-full cursor-pointer ${accentInput}`}
              />
            </label>
          </div>

          {/* Sound effects & Emotion Voice Personality */}
          <div className={`space-y-2.5 pb-4 border-b ${borderLine}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`flex items-center gap-1.5 text-xs font-semibold ${textMain}`}>
                <Volume2 className="h-3.5 w-3.5" />
                <span>پک صدا و افکت‌های احساسی</span>
              </div>
              <label className={`flex items-center gap-2 text-[11px] ${textSub}`}>
                <span>بلندی صدا</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.soundVolume}
                  onChange={(e) => onChange({ soundVolume: Number(e.target.value) })}
                  className={`w-24 cursor-pointer ${accentInput}`}
                />
                <span className={`font-mono tabular-nums w-8 ${textMain}`}>
                  {config.soundVolume}%
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SOUND_PACK_LABELS.map((sp) => {
                const active = config.soundPack === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      onChange({ soundPack: sp.id });
                      onTestSoundPack(sp.id);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border text-right transition-colors cursor-pointer ${
                      active ? cardActive : cardIdle
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`text-xs font-medium ${textMain}`}>{sp.label}</div>
                      <div className={`text-[10px] truncate ${textSub}`}>{sp.desc}</div>
                    </div>
                    <span className={`text-[10px] whitespace-nowrap shrink-0 ${textSub}`}>
                      {active ? "فعال" : "تست صدا"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Position & wallpaper */}
          <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-4 border-b ${borderLine}`}>
            <div className="space-y-2">
              <div className={`text-[11px] ${textSub}`}>
                جایگاه آیسلند روی صفحه (یا از دستگیره بالای آیسلند بکشید)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        position: pos.id,
                        ...(pos.id === "top-left"
                          ? { topXPercent: 8 }
                          : pos.id === "top-center"
                            ? { topXPercent: 50 }
                            : pos.id === "top-right"
                              ? { topXPercent: 92 }
                              : {}),
                      })
                    }
                    className={`rounded-xl py-1.5 px-2 text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      config.position === pos.id
                        ? segActive + " border-transparent"
                        : cardIdle + " " + textSub
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
              {config.position !== "bottom-center" && (
                <label className="space-y-1 block pt-1">
                  <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                    <span>مکان دقیق افقی در نوار بالا</span>
                    <span className={`font-mono tabular-nums ${textMain}`}>
                      {Math.round(config.topXPercent ?? 50)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={94}
                    step={1}
                    value={Math.round(config.topXPercent ?? 50)}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      const inferred =
                        pct <= 28 ? "top-left" : pct >= 72 ? "top-right" : "top-center";
                      onChange({ topXPercent: pct, position: inferred });
                    }}
                    className={`w-full cursor-pointer ${accentInput}`}
                  />
                </label>
              )}
            </div>

            <div className="space-y-1.5">
              <div className={`text-[11px] ${textSub}`}>پس‌زمینه پیش‌نمایش و صفحه وب</div>
              <div className={`flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
                <button
                  type="button"
                  onClick={() => onChange({ desktopTheme: "dark" })}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    config.desktopTheme === "dark" ? segActive : segIdle
                  }`}
                >
                  تیره (Dark)
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ desktopTheme: "light" })}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    config.desktopTheme === "light" ? segActive : segIdle
                  }`}
                >
                  روشن (Light)
                </button>
              </div>
            </div>
          </div>

          {/* Smart Auto-Hide & Dwell Timing */}
          <div className={`space-y-3 pb-4 border-b ${borderLine}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className={`text-xs font-semibold ${textMain}`}>جمع شدن هوشمند به بالا</div>
                <div className={`text-[11px] ${textSub}`}>
                  وقتی استفاده نمی‌شود به لبه بالا جمع می‌شود و با ماندن ماوس با تاخیر دلخواه باز می‌شود
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange({ autoHideTop: !config.autoHideTop })}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                  config.autoHideTop
                    ? segActive + " border-transparent"
                    : cardIdle + " " + textSub
                }`}
              >
                {config.autoHideTop ? "فعال" : "غیرفعال"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1.5 block">
                <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                  <span>تاخیر باز شدن با ماندن ماوس</span>
                  <span className={`font-mono tabular-nums ${textMain}`}>
                    {config.hoverOpenDelayMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1200}
                  step={50}
                  value={config.hoverOpenDelayMs}
                  onChange={(e) => onChange({ hoverOpenDelayMs: Number(e.target.value) })}
                  className={`w-full cursor-pointer ${accentInput}`}
                />
              </label>

              <div className="space-y-1.5">
                <div className={`flex items-center justify-between text-[11px] ${textSub}`}>
                  <span>مدت باز ماندن پس از خروج ماوس</span>
                  <span className={`font-mono tabular-nums ${textMain}`}>
                    {((config.hoverCloseDelayMs ?? 2600) / 1000).toFixed(1)} ثانیه
                  </span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={10000}
                  step={100}
                  value={Math.max(300, Math.min(10000, config.hoverCloseDelayMs ?? 2600))}
                  onChange={(e) => onChange({ hoverCloseDelayMs: Number(e.target.value) })}
                  className={`w-full cursor-pointer ${accentInput}`}
                />
                <div className="flex items-center gap-1 pt-0.5">
                  {[
                    { label: "۱.۵ث", ms: 1500 },
                    { label: "۳ث", ms: 3000 },
                    { label: "۵ث", ms: 5000 },
                    { label: "۸ث", ms: 8000 },
                  ].map((preset) => {
                    const active = (config.hoverCloseDelayMs ?? 2600) === preset.ms;
                    return (
                      <button
                        key={preset.ms}
                        type="button"
                        onClick={() => onChange({ hoverCloseDelayMs: preset.ms })}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium border transition-colors cursor-pointer ${
                          active ? segActive + " border-transparent" : cardIdle + " " + textSub
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Behavior Toggles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { key: "blushEnabled", label: "گونه‌های بامزه" },
              { key: "hoverToExpand", label: "باز شدن با هاور" },
              { key: "followCursor", label: "دنبال کردن ماوس" },
              { key: "islandEffects", label: "افکت فصلی اطراف آیسلند" },
              { key: "idlePeekEnabled", label: "سرک کشیدن بامزه در حالت بیکار" },
              { key: "soundEffects", label: "افکت‌های صوتی" },
              { key: "emotionSounds", label: "صدای اختصاصی احساسات" },
            ].map((item) => {
              const val = config[item.key as keyof AppearanceConfig] as boolean;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onChange({ [item.key]: !val })}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border transition-colors cursor-pointer ${
                    val ? cardActive + " " + textMain : cardIdle + " " + textSub
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="text-[10px] font-mono shrink-0">{val ? "روشن" : "خاموش"}</span>
                </button>
              );
            })}
          </div>

          {/* Eco Mode, Autostart & Settings Backup */}
          <div className={`flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t ${borderLine}`}>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !config.ecoMode;
                  onChange({ ecoMode: next });
                  onNotify(
                    next ? "حالت کم‌مصرف فعال شد (حداقل CPU و باتری)" : "حالت کم‌مصرف غیرفعال شد",
                  );
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs border transition-colors cursor-pointer ${
                  config.ecoMode
                    ? isLightSurface
                      ? "bg-emerald-600 border-emerald-700 text-white"
                      : "bg-emerald-500/18 border-emerald-400/40 text-emerald-100"
                    : cardIdle + " " + textSub
                }`}
              >
                <Leaf className="h-3.5 w-3.5" />
                <span>حالت کم‌مصرف سیستم (Eco Mode): {config.ecoMode ? "روشن" : "خاموش"}</span>
              </button>

              {isDesktop && (
                <button
                  type="button"
                  onClick={handleToggleAutoStart}
                  disabled={autoStartBusy}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs border transition-colors cursor-pointer disabled:opacity-60 ${
                    autoStart
                      ? isLightSurface
                        ? "bg-emerald-600 border-emerald-700 text-white"
                        : "bg-emerald-500/18 border-emerald-400/40 text-emerald-100"
                      : cardIdle + " " + textSub
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>اجرای خودکار با ویندوز: {autoStart ? "روشن" : "خاموش"}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={importSettingsRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportSettings(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => importSettingsRef.current?.click()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] cursor-pointer ${btnSoft}`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>ورود تنظیمات</span>
              </button>
              <button
                type="button"
                onClick={handleExportSettings}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] cursor-pointer ${btnSoft}`}
              >
                <Download className="h-3.5 w-3.5" />
                <span>پشتیبان تنظیمات</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
