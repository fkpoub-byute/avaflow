import { useState } from "react";
import {
  Bug,
  Check,
  Copy,
  ExternalLink,
  HardDrive,
  History,
  Lock,
  Mail,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AppearanceConfig, EngineConfig, HardwareProfile } from "../../types/app";
import { copyToClipboard } from "../../utils/clipboard";
import {
  APP_VERSION,
  GITHUB_REPO_URL,
  SUPPORT_EMAIL,
  buildDiagnosticReportText,
  buildSupportMailtoUrl,
} from "../../utils/diagnostics";

interface InfoTabProps {
  appearance: AppearanceConfig;
  engineConfig: EngineConfig;
  hardware: HardwareProfile;
  lastError: string | null;
  onOpenOnboarding: () => void;
  onNotify: (msg: string) => void;
}

const OPEN_SOURCE_LICENSES = [
  { name: "React & ReactDOM", license: "MIT", role: "هسته رابط کاربری" },
  { name: "Electron & electron-updater", license: "MIT", role: "پوسته دسکتاپ ویندوز و آپدیت خودکار" },
  { name: "Vite & TypeScript", license: "MIT / Apache-2.0", role: "ابزار بیلد و بررسی نوع داده‌ها" },
  { name: "Tailwind CSS", license: "MIT", role: "طراحی مدرن و سبک" },
  { name: "Lucide Icons", license: "ISC", role: "آیکون‌های برداری تمیز" },
  { name: "whisper.cpp & GGML Models", license: "MIT", role: "موتور آفلاین تبدیل صوت به متن" },
  { name: "Faster-Whisper / OpenAI Whisper", license: "MIT", role: "معماری مدل‌های تشخیص گفتار" },
  { name: "Piper TTS", license: "MIT", role: "موتور آفلاین تبدیل متن به صوت" },
  { name: "Vazirmatn Font", license: "SIL OFL 1.1", role: "فونت فارسی خوانا و استاندارد" },
];

export function InfoTab({
  appearance,
  engineConfig,
  hardware,
  lastError,
  onOpenOnboarding,
  onNotify,
}: InfoTabProps) {
  const [section, setSection] = useState<"privacy" | "support" | "changelog" | "licenses">("privacy");
  const [userNote, setUserNote] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);
  const [busyReport, setBusyReport] = useState(false);

  const handleCopyReport = async () => {
    setBusyReport(true);
    try {
      const report = await buildDiagnosticReportText({
        engineConfig,
        appearance,
        hardware,
        lastError,
        userNote,
      });
      const ok = await copyToClipboard(report);
      if (ok) {
        setCopiedReport(true);
        onNotify("گزارش فنی (بدون کلید API و متن صوتی) کپی شد");
        window.setTimeout(() => setCopiedReport(false), 1800);
      } else {
        onNotify("خطا در کپی گزارش فنی");
      }
    } catch {
      onNotify("خطا در کپی گزارش فنی");
    } finally {
      setBusyReport(false);
    }
  };

  const handleEmailReport = async () => {
    setBusyReport(true);
    try {
      const report = await buildDiagnosticReportText({
        engineConfig,
        appearance,
        hardware,
        lastError,
        userNote,
      });
      const mailto = buildSupportMailtoUrl(report, `گزارش باگ / پشتیبانی — Ava Flow v${APP_VERSION}`);
      window.location.href = mailto;
      onNotify("در حال باز کردن برنامه ایمیل با متن آماده...");
    } finally {
      setBusyReport(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header identity bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <span>آوا فلو (Ava Flow)</span>
            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-mono text-zinc-300" dir="ltr">
              v{APP_VERSION}
            </span>
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5">
            شفافیت حریم خصوصی، گزارش فنی ایمن، پشتیبانی مستقیم و مجوز کتابخانه‌ها
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenOnboarding}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] border border-white/[0.1] px-3 py-1.5 text-[11px] text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>راهنمای راه‌اندازی اولیه</span>
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 rounded-xl bg-white/[0.04] p-1 border border-white/[0.07]">
        {[
          { id: "privacy" as const, label: "حریم خصوصی", icon: ShieldCheck },
          { id: "changelog" as const, label: "نسخه‌ها", icon: History },
          { id: "support" as const, label: "پشتیبانی", icon: Bug },
          { id: "licenses" as const, label: "مجوزها", icon: Scale },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active ? "bg-zinc-100 text-zinc-950" : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* PRIVACY POLICY */}
      {section === "privacy" && (
        <div className="space-y-3 animate-panel-in">
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <HardDrive className="h-4 w-4 text-emerald-300" />
              <span>چه زمانی صدا ۱۰۰٪ روی سیستم شما پردازش می‌شود؟</span>
            </div>
            <p className="text-[11px] leading-relaxed text-emerald-100/85">
              هنگام انتخاب <strong>مدل لوکال (آفلاین)</strong>، فایل صوتی شما هرگز از رایانه‌تان خارج نمی‌شود.
              تبدیل صوت به متن توسط موتور <span dir="ltr" className="font-mono">whisper.cpp</span> مستقیماً
              روی CPU یا کارت گرافیک خودتان انجام می‌شود و تاریخچه نیز فقط به‌صورت محلی ذخیره می‌گردد.
            </p>
          </div>

          <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-100">
              <ShieldCheck className="h-4 w-4 text-sky-300" />
              <span>چه زمانی صدا به سرور ارسال می‌شود؟</span>
            </div>
            <ul className="text-[11px] leading-relaxed text-sky-100/85 space-y-1 list-disc list-inside">
              <li>
                <strong>سرویس ابری پیش‌فرض:</strong> صدا فقط در لحظه تبدیل برای پردازش به سرور ابری ارسال می‌شود و پس از تولید متن، هیچ نسخه دائمی نزد آوا فلو نگه داشته نمی‌شود.
              </li>
              <li>
                <strong>API شخصی / ایرانی:</strong> صدا مستقیماً به آدرس سرویسی که خودتان ثبت کرده‌اید (مثل Groq یا گیت‌وی ایرانی) فرستاده می‌شود.
              </li>
              <li>
                <strong>دیکته زنده مرورگر:</strong> از سرویس تشخیص گفتار داخلی مرورگر استفاده می‌شود.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Lock className="h-4 w-4 text-zinc-300" />
              <span>حفاظت از کلیدهای API و داده‌های کاربر</span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              در نسخه دسکتاپ ویندوز، کلیدهای API شما در فایل متنی ساده ذخیره نمی‌شوند، بلکه با{" "}
              <strong className="text-zinc-200">رمزنگاری سیستم‌عامل ویندوز (DPAPI / Electron safeStorage)</strong>{" "}
              محافظت می‌شوند. گزارش‌های فنی پشتیبانی نیز هیچ متن صوتی، تاریخچه یا کلید API را در خود جای نمی‌دهند.
            </p>
          </div>
        </div>
      )}

      {/* SUPPORT & BUG REPORT */}
      {section === "support" && (
        <div className="space-y-3 animate-panel-in">
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <Mail className="h-4 w-4 text-sky-400" />
                <span>کانال رسمی پشتیبانی و دریافت گزارش خطا</span>
              </div>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                dir="ltr"
                className="font-mono text-[11px] text-sky-300 hover:text-sky-200 underline underline-offset-4"
              >
                {SUPPORT_EMAIL}
              </a>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              اگر مشکلی در ضبط، تایپ مستقیم، دانلود مدل یا اتصال API دیدید، یک توضیح کوتاه بنویسید.
              اطلاعات سیستم (ویندوز، رم، DPI مانیتور، موتور فعال و آخرین خطا) به‌صورت خودکار و{" "}
              <span className="text-zinc-200 font-medium">بدون متن‌های صوتی و بدون کلید API</span> آماده ارسال می‌شود.
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[11px] text-zinc-400">توضیح کوتاه مشکل (اختیاری):</span>
            <textarea
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              rows={3}
              placeholder="مثلاً: هنگام تایپ مستقیم داخل Word در ویندوز ۱۱، متن با تاخیر یا بدون فاصله ثبت می‌شود..."
              className="w-full resize-none rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-2 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyReport}
              onClick={handleEmailReport}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>ارسال گزارش آماده به ایمیل</span>
            </button>

            <button
              type="button"
              disabled={busyReport}
              onClick={handleCopyReport}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/[0.07] border border-white/[0.12] px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-50"
            >
              {copiedReport ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedReport ? "گزارش فنی کپی شد" : "کپی گزارش فنی (امن)"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="h-3 w-3" />
              <span>مخزن رسمی و به‌روزرسانی‌ها:</span>
            </span>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              dir="ltr"
              className="inline-flex items-center gap-1 font-mono text-zinc-200 hover:text-white"
            >
              <span>github.com/fkpoub-byute/avaflow</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          </div>
        </div>
      )}

      {/* VERSION CHANGELOG */}
      {section === "changelog" && (
        <div className="space-y-2.5 animate-panel-in">
          {[
            {
              ver: "3.2.0",
              badge: "فعلی",
              items: [
                "رفع خطای بیلد ویندوز در GitHub Actions با ارتقاء اکشن‌ها به Node.js 24، افزودن Timeout، کش و دورزدن قفل Defender و winCodeSign در بیلد بدون امضا",
                "سیستم کامل پرداخت کارت‌به‌کارت و ارسال رسید با آپلود تصویر فشرده، ذخیره امن خصوصی و صف تأیید/رد مدیر همراه با شارژ خودکار و اعلان به کاربر",
                "اصلاح اساسی تشخیص بازی‌ها و برنامه‌های تمام‌صفحه (ava-injector-v4.dll با SHQueryUserNotificationState، DWM Bounds، پشتیبانی DPI و فعال‌سازی پیش‌فرض)",
                "نمایش سرویس‌های آنلاین تبدیل متن به صوت (TTS) شامل ابری پیش‌فرض، مرورگر، OpenAI، GapGPT، AvalAI، ElevenLabs و Deepgram Aura در بخش مدل‌ها",
              ],
            },
            {
              ver: "3.1.0",
              badge: "",
              items: [
                "دیکته زنده و تزریق لحظه‌ای مستقیم حین صحبت در Word، PowerPoint، Chrome، Telegram، Notepad و VS Code",
                "ارتقاء موتور تزریق Win32 به ava-injector-v3.dll با مسیر فوق‌سریع unicode-fast (بدون دست‌کاری کلیپ‌بورد) و صف FIFO ضد تداخل",
                "تزریق فوری بدون انتظار برای تصحیح/پالایش هوش مصنوعی، همراه با حفظ دکمه‌های دستی «تزریق» و «پالایش»",
                "بررسی خودکار نسخه‌های جدید GitHub Releases هر ۴ ساعت یک‌بار و نصب درون‌برنامه‌ای بدون نیاز به نصب مجدد",
              ],
            },
            {
              ver: "3.0.1",
              badge: "",
              items: [
                "سوالات متداول جامع (۱۶ سوال دسته‌بندی‌شده) با مدیریت و انتشار لحظه‌ای از پنل ادمین",
                "تأییدیه و پیام دلیل هنگام تغییر زمان کاربر + اعلان داخل حساب و لغو مستقل هر شارژ دستی",
                "حذف تب «به‌زودی» و یادداشت‌های داخلی توسعه‌دهنده از رابط کاربری",
                "رفع پایداری راه‌اندازی خودکار در ویندوز با همگام‌سازی رجیستری و بررسی مجدد هنگام بوت",
              ],
            },
            {
              ver: "3.0.0",
              badge: "",
              items: [
                "تبدیل پلن‌ها به بسته‌های زمانی دائمی (دقیقه/ثانیه واقعی) با نام‌گذاری استارتر، پلاس، پرو و استودیو",
                "افزودن پس‌زمینه و آیکون مجزا برای هر بسته + تضمین دائمی بودن و بخش سوالات متداول (FAQ)",
                "بررسی مدت صوت در سمت سرور و همگام‌سازی کامل نسخه‌ها برای انتشار GitHub",
              ],
            },
            {
              ver: "2.9.0",
              badge: "",
              items: [
                "افزایش سرعت تبدیل صوت لوکال و ابری + تشخیص هوشمند فارسی-انگلیسی و اعداد",
                "رفع خطای موتور تزریق مستقیم متن ویندوز و کش ابزار بومی",
                "حفظ فقط چشم‌های نقطه‌ای، پیکسلی و ساعت + رفع کنتراست تم‌های روشن",
                "حذف خط بالای داینامیک آیلند، بازطراحی داک هاور و افزودن کد تخفیف و پنل مدیریت",
              ],
            },
            {
              ver: "2.8.0",
              badge: "",
              items: [
                "بهینه‌سازی سنگین سرعت بارگذاری، تقسیم باندل‌ها و فشرده‌سازی پاسخ‌های سرور",
              ],
            },
            {
              ver: "2.7.0",
              badge: "",
              items: [
                "سخت‌سازی امنیت پرداخت‌ها، حفاظت از داده‌های محلی و افزودن گزارش ممیزی امنیتی",
              ],
            },
            {
              ver: "2.5.0",
              badge: "",
              items: [
                "پیاده‌سازی درگاه پرداخت ایرانی زرین‌پال، کد هدیه و پنل مدیریت کاربران",
              ],
            },
            {
              ver: "2.3.0",
              badge: "",
              items: [
                "افزودن حساب کاربری گوگل و همگام‌سازی ابری واژه‌نامه، عبارات آماده و تنظیمات ظاهر",
              ],
            },
          ].map((rel) => (
            <div
              key={rel.ver}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-zinc-100" dir="ltr">
                  v{rel.ver}
                </span>
                {rel.badge && (
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    {rel.badge}
                  </span>
                )}
              </div>
              <ul className="space-y-1 text-[11px] text-zinc-400 list-disc pr-4 leading-relaxed">
                {rel.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* OPEN SOURCE LICENSES */}
      {section === "licenses" && (
        <div className="space-y-2.5 animate-panel-in">
          <div className="text-[11px] text-zinc-400 leading-relaxed">
            آوا فلو (Ava Flow) از کتابخانه‌ها، فونت‌ها و مدل‌های متن‌باز زیر استفاده می‌کند و تمامی مجوزهای قانونی آن‌ها را رعایت می‌نماید:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OPEN_SOURCE_LICENSES.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-zinc-100 truncate" dir="ltr">
                    {item.name}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">{item.role}</div>
                </div>
                <span
                  dir="ltr"
                  className="shrink-0 rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-mono text-zinc-300"
                >
                  {item.license}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
