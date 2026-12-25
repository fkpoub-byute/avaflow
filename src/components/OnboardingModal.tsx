import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Cloud,
  Cpu,
  Globe,
  Keyboard,
  Mic,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  LANGUAGE_OPTIONS,
  type AppearanceConfig,
  type EngineConfig,
  type EngineType,
  type LanguageCode,
} from "../types/app";
import { getJalaliCalendarState } from "../utils/jalaliCalendar";

interface OnboardingModalProps {
  open: boolean;
  isDesktopOverlay?: boolean;
  appearance: AppearanceConfig;
  engineConfig: EngineConfig;
  onAppearanceChange: (patch: Partial<AppearanceConfig>) => void;
  onEngineConfigChange: (patch: Partial<EngineConfig>) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function OnboardingModal({
  open,
  isDesktopOverlay = false,
  appearance,
  engineConfig,
  onAppearanceChange,
  onEngineConfigChange,
  onClose,
  onNotify,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [micStatus, setMicStatus] = useState<"idle" | "ok" | "err">("idle");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onAppearanceChange({ onboardingDone: true });
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onAppearanceChange, onClose]);

  if (!open) return null;

  const jalali = getJalaliCalendarState();

  const handleTestMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus("ok");
      onNotify("دسترسی میکروفون با موفقیت تایید شد");
    } catch {
      setMicStatus("err");
      onNotify("مجوز میکروفون رد شد — از تنظیمات مرورگر یا ویندوز فعال کنید");
    }
  };

  const finish = () => {
    onAppearanceChange({ onboardingDone: true });
    onClose();
    onNotify("آوا فلو (Ava Flow) آماده استفاده است!");
  };

  return (
    <div
      className={
        isDesktopOverlay
          ? "fixed inset-0 z-[70] flex items-center justify-center bg-transparent p-2"
          : "fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      }
    >
      <div
        dir="rtl"
        className={`w-full rounded-3xl border border-white/[0.14] bg-[#0B0D12]/97 shadow-2xl overflow-hidden animate-panel-in ${
          isDesktopOverlay ? "max-h-full overflow-y-auto island-scroll" : "max-w-lg"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                راه‌اندازی اولیه آوا فلو (Ava Flow)
              </div>
              <div className="text-[11px] text-zinc-400">مرحله {step} از ۳</div>
            </div>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="بستن راهنما"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1.5 px-5 pt-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1 flex-1 rounded-full transition-colors ${
                n <= step ? "bg-zinc-100" : "bg-white/[0.1]"
              }`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="px-5 py-5 space-y-4 min-h-[240px]">
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-zinc-100">
                  به آوا فلو خوش آمدید
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  در کمتر از ۳۰ ثانیه زبان پیش‌فرض، دسترسی میکروفون، موتور پردازش و نحوه تایپ مستقیم در برنامه‌ها را تنظیم کنید.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-zinc-400">زبان اصلی تبدیل صوت به متن</div>
                <div className="grid grid-cols-2 gap-2">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => onEngineConfigChange({ language: opt.code as LanguageCode })}
                      className={`rounded-xl py-2.5 px-3 text-xs font-medium border transition-colors cursor-pointer ${
                        engineConfig.language === opt.code
                          ? "bg-zinc-100 text-zinc-950 border-transparent"
                          : "bg-white/[0.04] text-zinc-200 border-white/[0.09] hover:bg-white/[0.08]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Mic
                    className={`h-4 w-4 ${
                      micStatus === "ok"
                        ? "text-emerald-400"
                        : micStatus === "err"
                          ? "text-rose-400"
                          : "text-zinc-300"
                    }`}
                  />
                  <div>
                    <div className="text-xs font-medium text-zinc-100">تست و تایید مجوز میکروفون</div>
                    <div className="text-[11px] text-zinc-400">
                      {micStatus === "ok"
                        ? "میکروفون آماده ضبط است"
                        : micStatus === "err"
                          ? "دسترسی میکروفون داده نشد"
                          : "برای جلوگیری از درخواست تکراری، یک بار تست کنید"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleTestMic}
                  className="rounded-xl bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-zinc-100 hover:bg-white/[0.14] cursor-pointer whitespace-nowrap"
                >
                  {micStatus === "ok" ? "تایید شد" : "تست صدا"}
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-zinc-100">
                  انتخاب موتور و هماهنگی با تقویم شمسی
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  هر زمان خواستید می‌توانید از نوار بالای آیسلند یا بخش «موتور» آن را تغییر دهید.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: "cloud-default" as EngineType,
                      title: "سرویس ابری پیش‌فرض (سریع و آماده)",
                      desc: "بدون نیاز به کلید یا نصب مدل، دقت عالی روی فارسی و انگلیسی.",
                      icon: Cloud,
                    },
                    {
                      id: "local-server" as EngineType,
                      title: "مدل لوکال (۱۰۰٪ آفلاین و خصوصی)",
                      desc: "صدا هرگز از سیستم خارج نمی‌شود؛ مناسب نسخه دسکتاپ ویندوز.",
                      icon: Cpu,
                    },
                    {
                      id: "whisper-api" as EngineType,
                      title: "API شخصی / ایرانی (رمزنگاری‌شده)",
                      desc: "اتصال به Groq، OpenRouter یا گیت‌وی ایرانی با ذخیره امن کلید.",
                      icon: Globe,
                    },
                  ]
                ).map((item) => {
                  const Icon = item.icon;
                  const active = engineConfig.activeEngine === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onEngineConfigChange({ activeEngine: item.id })}
                      className={`flex items-start gap-3 rounded-2xl border p-3 text-right transition-colors cursor-pointer ${
                        active
                          ? "bg-white/[0.11] border-white/30"
                          : "bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.06]"
                      }`}
                    >
                      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${active ? "text-zinc-100" : "text-zinc-400"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-zinc-100">{item.title}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{item.desc}</div>
                      </div>
                      {active && <Check className="h-4 w-4 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  onAppearanceChange({ autoCalendarTheme: !appearance.autoCalendarTheme })
                }
                className={`w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-right transition-colors cursor-pointer ${
                  appearance.autoCalendarTheme
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-100"
                    : "bg-white/[0.03] border-white/[0.08] text-zinc-300"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <CalendarDays className="h-4 w-4 shrink-0" />
                  <span>
                    هماهنگی خودکار تم با تقویم شمسی ({jalali.formatted} · {jalali.eventLabel || jalali.seasonLabel})
                  </span>
                </span>
                <span className="text-[10px] font-mono shrink-0">
                  {appearance.autoCalendarTheme ? "روشن" : "خاموش"}
                </span>
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-zinc-100">
                  تایپ مستقیم، میانبر و حریم خصوصی
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  همه چیز آماده است؛ در نسخه دسکتاپ می‌توانید با یک میانبر صحبت کنید و متن مستقیم در Word یا تلگرام تایپ شود.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAppearanceChange({ autoTypeEnabled: !(appearance.autoTypeEnabled ?? true) })
                }
                className={`w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-right transition-colors cursor-pointer ${
                  (appearance.autoTypeEnabled ?? true)
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-100"
                    : "bg-white/[0.03] border-white/[0.08] text-zinc-300"
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs">
                  <Keyboard className="h-4 w-4 shrink-0" />
                  <span>تایپ خودکار مستقیم در Word و برنامه‌های فعال</span>
                </span>
                <span className="text-[10px] font-mono shrink-0">
                  {(appearance.autoTypeEnabled ?? true) ? "فعال" : "غیرفعال"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onAppearanceChange({ autoHideFullscreen: !appearance.autoHideFullscreen })
                }
                className={`w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-right transition-colors cursor-pointer ${
                  appearance.autoHideFullscreen
                    ? "bg-sky-500/15 border-sky-400/35 text-sky-100"
                    : "bg-white/[0.03] border-white/[0.08] text-zinc-300"
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>مخفی‌سازی خودکار هنگام بازی، فیلم یا ارائه تمام‌صفحه</span>
                </span>
                <span className="text-[10px] font-mono shrink-0">
                  {appearance.autoHideFullscreen ? "فعال" : "غیرفعال"}
                </span>
              </button>

              <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3.5 py-2.5 text-[11px] text-zinc-400 leading-relaxed">
                میانبر فعلی: <span dir="ltr" className="font-mono text-zinc-200">{appearance.hotkeyLabel}</span>{" "}
                (قابل تغییر در تب ویندوز). همچنین جزئیات کامل حریم خصوصی و گزارش خطا در تب «اطلاعات» همیشه در دسترس است.
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-white/[0.08] bg-white/[0.02]">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.11] cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>مرحله قبل</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer px-2"
            >
              رد شدن
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
            >
              <span>ادامه</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>شروع استفاده</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
