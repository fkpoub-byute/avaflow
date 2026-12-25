import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Download, Leaf, Power, Upload, Volume2 } from "lucide-react";
import { THEME_CATEGORIES, THEME_LIST, getThemesByCategory } from "../../data/themes";
import { downloadTextFile } from "../../utils/customProvider";
import { getJalaliCalendarState } from "../../utils/jalaliCalendar";
import {
  EMOTION_LABELS,
  LED_PALETTES,
  SOUND_PACK_LABELS,
  type AppearanceConfig,
  type CapsuleMaterial,
  type DotShape,
  type FaceEmotion,
  type IslandPosition,
  type IslandScale,
  type LedColorId,
  type MatrixDensity,
  type SeasonalThemeId,
  type SoundPackId,
} from "../../types/app";

interface AppearanceTabProps {
  config: AppearanceConfig;
  onChange: (patch: Partial<AppearanceConfig>) => void;
  previewEmotion: FaceEmotion;
  onPreviewEmotion: (emotion: FaceEmotion) => void;
  onTestSoundPack: (pack: SoundPackId) => void;
  onNotify: (msg: string) => void;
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

export function AppearanceTab({
  config,
  onChange,
  previewEmotion,
  onPreviewEmotion,
  onTestSoundPack,
  onNotify,
}: AppearanceTabProps) {
  const importSettingsRef = useRef<HTMLInputElement | null>(null);
  const isDesktop =
    typeof window !== "undefined" && Boolean(window.avaflowDesktop?.isDesktop);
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

  return (
    <div className="space-y-5">
      {/* Jalali Calendar Automatic Seasonal/Event Theme Sync */}
      <div className="rounded-2xl border border-white/[0.1] bg-white/[0.03] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <CalendarDays className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-100">
              هماهنگی هوشمند با تقویم شمسی سیستم
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              امروز: <span className="text-zinc-200 font-medium">{jalali.weekdayName} {jalali.formatted}</span>
              {" · "}
              پیشنهاد امروز:{" "}
              <span className="text-emerald-300 font-medium">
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
            className="rounded-xl bg-white/[0.07] px-2.5 py-1.5 text-[11px] text-zinc-100 hover:bg-white/[0.13] transition-colors cursor-pointer whitespace-nowrap"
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
                ? "bg-emerald-500/20 border-emerald-400/35 text-emerald-100"
                : "bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.09]"
            }`}
          >
            {config.autoCalendarTheme ? "خودکار: روشن" : "خودکار: خاموش"}
          </button>
        </div>
      </div>

      {/* Separated Theme Categories: Event / Seasonal / Minimal */}
      <div className="space-y-4 pb-3.5 border-b border-white/[0.08]">
        {THEME_CATEGORIES.map((cat) => {
          const items = getThemesByCategory(cat.id);
          return (
            <div key={cat.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-100">
                  {cat.label} ({items.length})
                </span>
                <span className="text-[10.5px] text-zinc-500">{cat.desc}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {items.map((theme) => {
                  const active = config.themeId === theme.id;
                  const isTodayRec = jalali.recommendedThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => applyTheme(theme.id)}
                      className={`theme-swatch-card relative text-right rounded-2xl p-2 border cursor-pointer ${
                        active
                          ? "bg-white/[0.12] border-white/40"
                          : "bg-white/[0.025] border-white/[0.07] hover:bg-white/[0.07]"
                      }`}
                    >
                      {isTodayRec && (
                        <span className="absolute top-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" title="پیشنهاد تقویم امروز" />
                      )}
                      <div
                        className="mb-1.5 flex h-6 w-full items-center justify-center gap-1.5 rounded-full border border-white/10"
                        style={{
                          backgroundColor: theme.islandBg,
                          boxShadow: active ? `0 0 16px -4px ${theme.islandTopGlow}` : "none",
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: theme.accentHex,
                            boxShadow: `0 0 6px ${theme.accentHex}`,
                          }}
                        />
                        <span
                          className="h-0.5 w-3 rounded-full opacity-80"
                          style={{
                            background: `linear-gradient(90deg, ${theme.accentHex}, ${theme.accentSecondary})`,
                          }}
                        />
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: theme.accentSecondary,
                            boxShadow: `0 0 6px ${theme.accentSecondary}`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] font-semibold text-zinc-100 truncate">{theme.name}</div>
                      <div className="text-[9.5px] text-zinc-400 truncate mt-0.5">{theme.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live emotion tester with distinct sound signatures */}
      <div className="space-y-2 pb-3.5 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100">حالات چهره و افکت صوتی اختصاصی هر احساس</span>
          <span className="text-[11px] text-zinc-400">کلیک کنید تا چهره و صدای مخصوصش پخش شود ({EMOTION_LABELS.length} حالت)</span>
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
                  active
                    ? "bg-zinc-100 text-zinc-950"
                    : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.11]"
                }`}
              >
                <Volume2 className={`h-3 w-3 ${active ? "opacity-90" : "opacity-50"}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Face geometry, dot shape, density, scale */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400">فرم نقاط LED</div>
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
            {DOT_SHAPES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ dotShape: opt.id })}
                className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  config.dotShape === opt.id ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400">تراکم ماتریس نقطه‌ای</div>
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
            {DENSITIES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ density: opt.id })}
                className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  config.density === opt.id ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400">اندازه کلی آیسلند</div>
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
            {SCALES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ scale: opt.id })}
                className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  config.scale === opt.id ? "bg-zinc-100 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Capsule material finish & ambient rim halo */}
      <div className="space-y-2.5 pb-3.5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100">جنس بدنه و هاله نوری کپسول</span>
          <button
            type="button"
            onClick={() => onChange({ ambientRimGlow: config.ambientRimGlow === false })}
            className={`capsule-btn rounded-lg px-2.5 py-1 text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
              config.ambientRimGlow !== false
                ? "bg-white/[0.12] border-white/30 text-zinc-100"
                : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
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
                  active
                    ? "bg-white/[0.11] border-white/35 text-zinc-100"
                    : "bg-white/[0.025] border-white/[0.07] text-zinc-300 hover:bg-white/[0.07]"
                }`}
              >
                <div className="text-xs font-medium">{mat.label}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5 truncate">{mat.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* LED colors */}
      <div className="space-y-2 pb-3.5 border-b border-white/[0.08]">
        <div className="text-[11px] text-zinc-400">رنگ نور ماتریس نقطه‌ای</div>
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
                  active
                    ? "bg-white/[0.12] border-white/35"
                    : "bg-white/[0.025] border-white/[0.07] hover:bg-white/[0.06]"
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{
                    backgroundColor: palette.primary,
                    boxShadow: active ? `0 0 10px ${palette.glow}` : "none",
                  }}
                />
                <span className="text-[10px] text-zinc-200 whitespace-nowrap">{palette.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders: glow, particles, opacity */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pb-3.5 border-b border-white/[0.08]">
        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>شدت درخشش LED</span>
            <span className="font-mono tabular-nums text-zinc-200">{config.glowIntensity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={config.glowIntensity}
            onChange={(e) => onChange({ glowIntensity: Number(e.target.value) })}
            className="w-full accent-zinc-200 cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>تراکم ذرات فصلی</span>
            <span className="font-mono tabular-nums text-zinc-200">{config.particleIntensity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={config.particleIntensity}
            onChange={(e) => onChange({ particleIntensity: Number(e.target.value) })}
            className="w-full accent-zinc-200 cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>شفافیت بدنه آیسلند</span>
            <span className="font-mono tabular-nums text-zinc-200">{config.islandOpacity}%</span>
          </div>
          <input
            type="range"
            min={72}
            max={100}
            value={config.islandOpacity}
            onChange={(e) => onChange({ islandOpacity: Number(e.target.value) })}
            className="w-full accent-zinc-200 cursor-pointer"
          />
        </label>
      </div>

      {/* Sound effects & Emotion Voice Personality */}
      <div className="space-y-2.5 pb-3.5 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
            <Volume2 className="h-3.5 w-3.5 text-zinc-300" />
            <span>پک صدا و افکت‌های احساسی</span>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-zinc-400">
            <span>بلندی صدا</span>
            <input
              type="range"
              min={0}
              max={100}
              value={config.soundVolume}
              onChange={(e) => onChange({ soundVolume: Number(e.target.value) })}
              className="w-24 accent-zinc-200 cursor-pointer"
            />
            <span className="font-mono tabular-nums text-zinc-200 w-8">{config.soundVolume}%</span>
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
                  active
                    ? "bg-white/[0.11] border-white/30"
                    : "bg-white/[0.025] border-white/[0.07] hover:bg-white/[0.06]"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100">{sp.label}</div>
                  <div className="text-[10px] text-zinc-400 truncate">{sp.desc}</div>
                </div>
                <span className="text-[10px] text-zinc-300 whitespace-nowrap shrink-0">
                  {active ? "فعال" : "تست صدا"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Position, wallpaper, and behavior toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-2">
          <div className="text-[11px] text-zinc-400">جایگاه آیسلند روی صفحه (یا از دستگیره بالای آیسلند بکشید)</div>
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
                    ? "bg-zinc-100 text-zinc-950 border-transparent"
                    : "bg-white/[0.03] text-zinc-300 border-white/[0.07] hover:bg-white/[0.08]"
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
          {config.position !== "bottom-center" && (
            <label className="space-y-1 block pt-1">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>مکان دقیق افقی در نوار بالا</span>
                <span className="font-mono tabular-nums text-zinc-200">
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
                  const inferred = pct <= 28 ? "top-left" : pct >= 72 ? "top-right" : "top-center";
                  onChange({ topXPercent: pct, position: inferred });
                }}
                className="w-full accent-zinc-200 cursor-pointer"
              />
            </label>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400">پس‌زمینه پیش‌نمایش ویندوز</div>
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
            <button
              type="button"
              onClick={() => onChange({ desktopTheme: "dark" })}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                config.desktopTheme === "dark" ? "bg-zinc-100 text-zinc-950" : "text-zinc-300"
              }`}
            >
              تیره (Dark)
            </button>
            <button
              type="button"
              onClick={() => onChange({ desktopTheme: "light" })}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                config.desktopTheme === "light" ? "bg-zinc-100 text-zinc-950" : "text-zinc-300"
              }`}
            >
              روشن (Light)
            </button>
          </div>
        </div>
      </div>

      {/* Smart Auto-Hide & Dwell Timing */}
      <div className="space-y-3 pb-3.5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-zinc-100">جمع شدن هوشمند به بالا</div>
            <div className="text-[11px] text-zinc-400">
              وقتی استفاده نمی‌شود به لبه بالا جمع می‌شود و با ماندن ماوس با تاخیر دلخواه باز می‌شود
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ autoHideTop: !config.autoHideTop })}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              config.autoHideTop
                ? "bg-zinc-100 text-zinc-950 border-transparent"
                : "bg-white/[0.04] text-zinc-300 border-white/[0.1]"
            }`}
          >
            {config.autoHideTop ? "فعال" : "غیرفعال"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>تاخیر باز شدن با ماندن ماوس</span>
              <span className="font-mono tabular-nums text-zinc-200">{config.hoverOpenDelayMs} ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={1200}
              step={50}
              value={config.hoverOpenDelayMs}
              onChange={(e) => onChange({ hoverOpenDelayMs: Number(e.target.value) })}
              className="w-full accent-zinc-200 cursor-pointer"
            />
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>مدت باز ماندن پس از خروج ماوس</span>
              <span className="font-mono tabular-nums text-zinc-200">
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
              className="w-full accent-zinc-200 cursor-pointer"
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
                      active
                        ? "bg-zinc-100 text-zinc-950 border-transparent"
                        : "bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-zinc-100 hover:bg-white/[0.09]"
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
                val
                  ? "bg-white/[0.09] border-white/25 text-zinc-100"
                  : "bg-white/[0.025] border-white/[0.07] text-zinc-400"
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span className="text-[10px] font-mono shrink-0">{val ? "روشن" : "خاموش"}</span>
            </button>
          );
        })}
      </div>
      {/* Eco Mode, Autostart & Settings Backup */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !config.ecoMode;
              onChange({ ecoMode: next });
              onNotify(next ? "حالت کم‌مصرف فعال شد (حداقل CPU و باتری)" : "حالت کم‌مصرف غیرفعال شد");
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs border transition-colors cursor-pointer ${
              config.ecoMode
                ? "bg-emerald-500/18 border-emerald-400/40 text-emerald-100"
                : "bg-white/[0.03] border-white/[0.09] text-zinc-300 hover:bg-white/[0.08]"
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
                  ? "bg-emerald-500/18 border-emerald-400/40 text-emerald-100"
                  : "bg-white/[0.03] border-white/[0.09] text-zinc-300 hover:bg-white/[0.08]"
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>ورود تنظیمات</span>
          </button>
          <button
            type="button"
            onClick={handleExportSettings}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>پشتیبان تنظیمات</span>
          </button>
        </div>
      </div>
    </div>
  );
}
