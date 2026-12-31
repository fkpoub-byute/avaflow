import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Feather,
  Gem,
  HelpCircle,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  KeyRound,
  Landmark,
  Loader2,
  Receipt,
  ShieldCheck,
  Tag,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { copyToClipboard } from "../../utils/clipboard";
import { safeZarinpalCheckoutUrl } from "../../utils/safeUrl";
import { formatDurationFa, formatFaNumber, formatMinutesLabel, formatToman } from "../../utils/timeFormat";

interface BankTransferConfig {
  enabled: boolean;
  bankName: string;
  accountHolder: string;
  cardNumber: string;
  iban: string;
  instructions: string;
}

interface UserReceiptItem {
  id: string;
  productId: string;
  productTitle: string;
  minutesAmount: number;
  amountToman: number;
  discountToman: number;
  couponCode: string | null;
  trackingCode: string;
  senderCardLast4: string;
  hasImage: boolean;
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  createdAt: string;
  reviewedAt: string | null;
}

function formatCardNumber(digits: string): string {
  const clean = digits.replace(/[^0-9]/g, "").slice(0, 16);
  return clean.replace(/(.{4})(?=.)/g, "$1 - ");
}

async function compressReceiptImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("فقط تصاویر JPG، PNG یا WEBP مجاز هستند.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("حجم فایل اصلی نباید بیشتر از ۱۰ مگابایت باشد.");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("خواندن تصویر ممکن نشد."));
      el.src = objectUrl;
    });
    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("پردازش تصویر در مرورگر در دسترس نیست.");
    ctx.drawImage(img, 0, 0, w, h);
    let dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    if (dataUrl.length > 2_200_000) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.6);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

type PackTier = "starter" | "plus" | "pro" | "studio";

interface BillingProduct {
  id: string;
  kind: "time";
  tier?: PackTier;
  title: string;
  subtitle: string;
  amountToman: number;
  compareAtToman?: number;
  minutesAmount: number;
  secondsAmount: number;
  badge?: string;
  features: string[];
  active?: boolean;
}

interface AppliedCouponState {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  previews: Record<string, { discountToman: number; finalAmountToman: number }>;
}

interface PricingTabProps {
  onOpenAccount: () => void;
  onNotify: (msg: string) => void;
  isLightSurface?: boolean;
}

interface TierVisual {
  icon: typeof Feather;
  darkCard: string;
  lightCard: string;
  iconBoxDark: string;
  iconBoxLight: string;
  badgeCls: string;
  ctaHighlight: boolean;
  label: string;
}

const TIER_VISUALS: Record<PackTier, TierVisual> = {
  starter: {
    icon: Feather,
    darkCard:
      "border-sky-400/25 bg-gradient-to-br from-sky-500/[0.11] via-slate-900/40 to-white/[0.02]",
    lightCard:
      "border-sky-500/30 bg-gradient-to-br from-sky-50 via-white to-slate-50",
    iconBoxDark: "bg-sky-500/20 text-sky-300 border-sky-400/30",
    iconBoxLight: "bg-sky-100 text-sky-700 border-sky-200",
    badgeCls: "bg-sky-500/15 border-sky-400/30 text-sky-400",
    ctaHighlight: false,
    label: "شروع سریع",
  },
  plus: {
    icon: Zap,
    darkCard:
      "border-emerald-400/40 bg-gradient-to-br from-emerald-500/[0.16] via-teal-950/35 to-white/[0.02] shadow-[0_12px_36px_-18px_rgba(16,185,129,0.45)]",
    lightCard:
      "border-emerald-500/45 bg-gradient-to-br from-emerald-50 via-teal-50/40 to-white shadow-[0_10px_28px_-16px_rgba(16,185,129,0.3)]",
    iconBoxDark: "bg-emerald-500/25 text-emerald-300 border-emerald-400/40",
    iconBoxLight: "bg-emerald-100 text-emerald-700 border-emerald-300",
    badgeCls: "bg-emerald-500/20 border-emerald-400/40 text-emerald-400",
    ctaHighlight: true,
    label: "محبوب‌ترین",
  },
  pro: {
    icon: Crown,
    darkCard:
      "border-violet-400/35 bg-gradient-to-br from-violet-500/[0.15] via-indigo-950/35 to-white/[0.02]",
    lightCard:
      "border-violet-500/35 bg-gradient-to-br from-violet-50 via-indigo-50/40 to-white",
    iconBoxDark: "bg-violet-500/25 text-violet-300 border-violet-400/35",
    iconBoxLight: "bg-violet-100 text-violet-700 border-violet-200",
    badgeCls: "bg-violet-500/20 border-violet-400/35 text-violet-400",
    ctaHighlight: false,
    label: "حرفه‌ای",
  },
  studio: {
    icon: Gem,
    darkCard:
      "border-amber-400/35 bg-gradient-to-br from-amber-500/[0.15] via-orange-950/30 to-white/[0.02]",
    lightCard:
      "border-amber-500/40 bg-gradient-to-br from-amber-50 via-orange-50/40 to-white",
    iconBoxDark: "bg-amber-500/25 text-amber-300 border-amber-400/35",
    iconBoxLight: "bg-amber-100 text-amber-700 border-amber-300",
    badgeCls: "bg-amber-500/20 border-amber-400/40 text-amber-400",
    ctaHighlight: true,
    label: "استودیویی",
  },
};

function resolveTier(pack: BillingProduct, idx: number): PackTier {
  if (pack.tier && pack.tier in TIER_VISUALS) return pack.tier;
  const id = pack.id.toLowerCase();
  if (id.includes("studio") || pack.minutesAmount >= 900) return "studio";
  if (id.includes("pro") || pack.minutesAmount >= 360) return "pro";
  if (id.includes("plus") || pack.minutesAmount >= 120) return "plus";
  if (idx === 1) return "plus";
  if (idx === 2) return "pro";
  if (idx >= 3) return "studio";
  return "starter";
}

interface LiveFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

const FALLBACK_FAQ_ITEMS: LiveFaqItem[] = [
  {
    id: "permanent_no_expiry",
    category: "بسته‌ها و زمان",
    question: "آیا زمان خریداری‌شده تاریخ انقضا دارد یا ماهانه صفر می‌شود؟",
    answer:
      "خیر. تمام بسته‌ها دائمی هستند. هیچ اشتراک ماهانه، هفتگی یا تمدید خودکاری وجود ندارد؛ دقایق باقی‌مانده برای همیشه روی حساب شما می‌مانند.",
  },
  {
    id: "why_time_billing",
    category: "بسته‌ها و زمان",
    question: "چرا محاسبه بر اساس زمان (دقیقه و ثانیه) است نه تعداد درخواست؟",
    answer:
      "در مدل زمانی، دقیقاً به اندازه مدت واقعی صوتی که تبدیل می‌کنید (بر حسب ثانیه) از موجودی شما کسر می‌شود.",
  },
  {
    id: "local_models_free",
    category: "موتور و هوش مصنوعی",
    question: "استفاده از مدل‌های لوکال ویندوز (Whisper آفلاین) هم از زمان کم می‌کند؟",
    answer:
      "اصلاً. مدل‌های لوکال مستقیماً روی سیستم خودتان اجرا می‌شوند و همیشه ۱۰۰٪ رایگان هستند.",
  },
];

export function PricingTab({
  onOpenAccount,
  onNotify,
  isLightSurface = false,
}: PricingTabProps) {
  const { user, serverQuota, getIdToken, redeemLicenseCode } = useAuth();
  const [products, setProducts] = useState<BillingProduct[]>([]);
  const [zarinpalConfigured, setZarinpalConfigured] = useState(false);
  const [zarinpalSandbox, setZarinpalSandbox] = useState(true);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const [licenseInput, setLicenseInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [faqs, setFaqs] = useState<LiveFaqItem[]>(FALLBACK_FAQ_ITEMS);
  const [faqCategory, setFaqCategory] = useState<string>("همه");
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Card-to-card receipt transfer state
  const [bankConfig, setBankConfig] = useState<BankTransferConfig | null>(null);
  const [receiptPack, setReceiptPack] = useState<BillingProduct | null>(null);
  const [trackingCode, setTrackingCode] = useState("");
  const [senderCardLast4, setSenderCardLast4] = useState("");
  const [receiptNote, setReceiptNote] = useState("");
  const [receiptImageData, setReceiptImageData] = useState<string>("");
  const [receiptImageName, setReceiptImageName] = useState<string>("");
  const [submittingReceipt, setSubmittingReceipt] = useState(false);
  const [myReceipts, setMyReceipts] = useState<UserReceiptItem[]>([]);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const receiptFormRef = useRef<HTMLDivElement | null>(null);
  const receiptFileRef = useRef<HTMLInputElement | null>(null);

  const loadMyReceipts = useCallback(async () => {
    if (!user) {
      setMyReceipts([]);
      return;
    }
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch("/api/payments/receipts/mine", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.receipts)) setMyReceipts(data.receipts);
    } catch {
      // ignore transient errors
    }
  }, [user, getIdToken]);

  useEffect(() => {
    void loadMyReceipts();
  }, [loadMyReceipts]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/plans", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.products)) {
          setProducts(data.products);
        }
        setZarinpalConfigured(Boolean(data?.zarinpalConfigured));
        setZarinpalSandbox(Boolean(data?.zarinpalSandbox ?? true));
        if (data?.bankTransferConfig && typeof data.bankTransferConfig === "object") {
          setBankConfig(data.bankTransferConfig as BankTransferConfig);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetch("/api/billing/faqs", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.faqs) && data.faqs.length > 0) {
          setFaqs(data.faqs);
          setOpenFaqId(data.faqs[0]?.id ?? null);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenReceiptForm = (pack: BillingProduct) => {
    if (!user) {
      onNotify("برای ارسال رسید پرداخت ابتدا وارد حساب کاربری شوید");
      onOpenAccount();
      return;
    }
    setReceiptPack(pack);
    setTimeout(() => {
      receiptFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptImageData(compressed);
      setReceiptImageName(file.name);
      onNotify("تصویر رسید آماده ارسال شد");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "خطا در انتخاب تصویر رسید");
      if (receiptFileRef.current) receiptFileRef.current.value = "";
    }
  };

  const handleSubmitReceipt = async () => {
    if (!receiptPack) return;
    if (!user) {
      onOpenAccount();
      return;
    }
    if (trackingCode.trim().length < 4) {
      onNotify("لطفاً کد پیگیری یا شماره مرجع واریز را وارد کنید");
      return;
    }
    setSubmittingReceipt(true);
    try {
      const token = await getIdToken();
      if (!token) {
        onOpenAccount();
        return;
      }
      const res = await fetch("/api/payments/receipts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: receiptPack.id,
          couponCode: appliedCoupon?.code || "",
          trackingCode: trackingCode.trim(),
          senderCardLast4: senderCardLast4.trim(),
          userNote: receiptNote.trim(),
          imageBase64: receiptImageData,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data?.error || "ارسال رسید انجام نشد");
        return;
      }
      onNotify("رسید شما ثبت شد و پس از تأیید مدیریت، زمان به‌صورت خودکار اضافه می‌شود");
      setTrackingCode("");
      setSenderCardLast4("");
      setReceiptNote("");
      setReceiptImageData("");
      setReceiptImageName("");
      setReceiptPack(null);
      if (receiptFileRef.current) receiptFileRef.current.value = "";
      await loadMyReceipts();
    } catch {
      onNotify("خطا در ارتباط با سرور هنگام ارسال رسید");
    } finally {
      setSubmittingReceipt(false);
    }
  };

  const handleCopyText = async (key: string, val: string) => {
    const ok = await copyToClipboard(val);
    if (ok) {
      setCopiedField(key);
      onNotify("کپی شد");
      setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1500);
    }
  };

  const textMain = isLightSurface ? "text-zinc-900" : "text-zinc-100";
  const textSub = isLightSurface ? "text-zinc-600" : "text-zinc-400";
  const borderLine = isLightSurface ? "border-zinc-900/[0.1]" : "border-white/[0.08]";
  const cardCls = isLightSurface
    ? "bg-white/80 border-zinc-900/[0.1]"
    : "bg-white/[0.03] border-white/[0.08]";
  const btnPrimary = isLightSurface
    ? "bg-zinc-900 text-white hover:bg-zinc-800"
    : "bg-zinc-100 text-zinc-950 hover:bg-white";
  const btnSoft = isLightSurface
    ? "bg-zinc-900/[0.07] text-zinc-800 hover:bg-zinc-900/[0.13]"
    : "bg-white/[0.08] text-zinc-100 hover:bg-white/[0.15]";
  const fieldCls = isLightSurface
    ? "bg-white border-zinc-900/[0.14] text-zinc-900 placeholder:text-zinc-400"
    : "bg-white/[0.04] border-white/[0.12] text-zinc-100 placeholder:text-zinc-500";

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    if (!user) {
      onNotify("برای بررسی کد تخفیف ابتدا وارد حساب کاربری شوید");
      onOpenAccount();
      return;
    }
    if (products.length === 0) return;

    setCheckingCoupon(true);
    setCouponFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) {
        onOpenAccount();
        return;
      }
      const previews: Record<string, { discountToman: number; finalAmountToman: number }> = {};
      let firstValid: { code: string; kind: "percent" | "fixed"; value: number } | null = null;
      let firstError = "";

      for (const prod of products) {
        const res = await fetch("/api/billing/coupons/validate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId: prod.id, code: clean }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          valid?: boolean;
          error?: string;
          couponCode?: string;
          kind?: "percent" | "fixed";
          value?: number;
          discountToman?: number;
          finalAmountToman?: number;
        };
        if (res.ok && data.valid && typeof data.finalAmountToman === "number") {
          previews[prod.id] = {
            discountToman: Number(data.discountToman || 0),
            finalAmountToman: data.finalAmountToman,
          };
          if (!firstValid) {
            firstValid = {
              code: data.couponCode || clean,
              kind: data.kind === "fixed" ? "fixed" : "percent",
              value: Number(data.value || 0),
            };
          }
        } else if (!firstError && data.error) {
          firstError = data.error;
        }
      }

      if (!firstValid) {
        setAppliedCoupon(null);
        setCouponFeedback(firstError || "کد تخفیف معتبر نیست.");
        return;
      }

      setAppliedCoupon({ ...firstValid, previews });
      const desc =
        firstValid.kind === "percent"
          ? `${formatFaNumber(firstValid.value)}٪ تخفیف`
          : `${formatToman(firstValid.value)} تخفیف`;
      setCouponFeedback(`کد «${firstValid.code}» (${desc}) روی بسته‌های مجاز اعمال شد.`);
      onNotify(`کد تخفیف «${firstValid.code}» اعمال شد`);
    } catch {
      setCouponFeedback("خطا در بررسی کد تخفیف.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleBuy = async (product: BillingProduct) => {
    if (!user) {
      onNotify("برای خرید بسته زمانی، ابتدا وارد حساب کاربری شوید");
      onOpenAccount();
      return;
    }
    setBuyingId(product.id);
    try {
      const token = await getIdToken();
      if (!token) {
        onOpenAccount();
        return;
      }
      const res = await fetch("/api/payments/zarinpal/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: product.id,
          couponCode: appliedCoupon?.previews[product.id] ? appliedCoupon.code : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        paymentUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.paymentUrl) {
        onNotify(data.error || "اتصال به درگاه زرین‌پال انجام نشد.");
        return;
      }
      const safeUrl = safeZarinpalCheckoutUrl(data.paymentUrl);
      if (!safeUrl) {
        onNotify("آدرس درگاه پرداخت نامعتبر تشخیص داده شد و باز نشد.");
        return;
      }
      window.location.assign(safeUrl);
    } catch {
      onNotify("خطا در اتصال به درگاه پرداخت. لطفاً دوباره تلاش کنید.");
    } finally {
      setBuyingId(null);
    }
  };

  const handleRedeem = async () => {
    const clean = licenseInput.trim();
    if (!clean) return;
    if (!user) {
      onNotify("برای فعال‌سازی کد هدیه، ابتدا وارد حساب کاربری شوید");
      onOpenAccount();
      return;
    }
    setRedeeming(true);
    try {
      const res = await redeemLicenseCode(clean);
      if (res.ok) {
        setLicenseInput("");
        onNotify(`«${res.productTitle}» با موفقیت به حساب شما اضافه شد`);
      } else {
        onNotify(res.error);
      }
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Gateway status */}
      <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b ${borderLine}`}>
        <div>
          <h3 className={`text-sm font-semibold ${textMain}`}>
            بسته‌های زمانی ابری (دائمی و بدون اشتراک)
          </h3>
          <p className={`text-[11px] mt-0.5 ${textSub}`}>
            پرداخت منصفانه دقیقاً بر اساس مدت صوت (دقیقه و ثانیه) — نه تعداد درخواست.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium border ${
            zarinpalConfigured
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              : "border-amber-500/30 bg-amber-500/10 text-amber-400"
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" />
          <span>
            {zarinpalConfigured
              ? zarinpalSandbox
                ? "زرین‌پال (حالت تست / Sandbox)"
                : "زرین‌پال فعال"
              : "درگاه زرین‌پال نیاز به ثبت کد مرچنت دارد"}
          </span>
        </span>
      </div>

      {/* Crystal-clear Permanent Guarantee Banner */}
      <div
        className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          isLightSurface
            ? "border-emerald-500/30 bg-gradient-to-l from-emerald-50 via-teal-50/50 to-white"
            : "border-emerald-400/30 bg-gradient-to-l from-emerald-500/[0.12] via-teal-500/[0.06] to-transparent"
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border ${
              isLightSurface
                ? "bg-emerald-100 border-emerald-200 text-emerald-700"
                : "bg-emerald-500/20 border-emerald-400/30 text-emerald-300"
            }`}
          >
            <InfinityIcon className="h-4 w-4" />
          </span>
          <div className="space-y-0.5">
            <div className={`text-xs font-bold ${textMain}`}>
              کاملاً دائمی، بدون انقضا و بدون تمدید خودکار
            </div>
            <p className={`text-[11px] leading-relaxed ${textSub}`}>
              دقایق خریداری‌شده برای همیشه روی حساب شما می‌مانند و هیچ‌گاه در پایان ماه یا سال صفر نمی‌شوند.
              مدل‌های لوکال ویندوز نیز همیشه رایگان و خارج از این محاسبه هستند.
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-semibold border ${
            isLightSurface
              ? "bg-white text-emerald-700 border-emerald-300"
              : "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
          }`}
        >
          ۱۵ دقیقه هدیه شروع
        </span>
      </div>

      {/* Active Time Balance Bar (when signed in) */}
      {user && serverQuota && (
        <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${textMain}`}>
              <Clock className="h-4 w-4 text-emerald-400" />
              <span className="tabular-nums">
                موجودی فعلی: {formatDurationFa(serverQuota.secondsBalance)}
              </span>
            </span>
            <span className={textSub}>·</span>
            <span className={`tabular-nums ${textSub}`}>
              مصرف کل:{" "}
              <strong className={textMain}>
                {formatDurationFa(serverQuota.totalSecondsUsed)}
              </strong>
            </span>
          </div>
          <span className={`text-[10.5px] tabular-nums ${textSub}`}>
            دیکته: {formatDurationFa(serverQuota.usageSecondsByKind.stt, true)} · بازنویسی:{" "}
            {formatDurationFa(serverQuota.usageSecondsByKind.transform, true)} · TTS:{" "}
            {formatDurationFa(serverQuota.usageSecondsByKind.tts, true)}
          </span>
        </div>
      )}

      {/* Coupon input bar */}
      <div className={`rounded-2xl border p-3.5 space-y-2 ${cardCls}`}>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
            <Tag className={`h-3.5 w-3.5 ${appliedCoupon ? "text-emerald-400" : textSub}`} />
            <span className={textMain}>کد تخفیف:</span>
          </div>
          <input
            type="text"
            dir="ltr"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleApplyCoupon();
            }}
            placeholder="مثلاً: AVA20"
            className={`flex-1 min-w-[160px] rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
          />
          {appliedCoupon && (
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon(null);
                setCouponInput("");
                setCouponFeedback(null);
              }}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl cursor-pointer ${btnSoft}`}
              aria-label="حذف کد تخفیف"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={checkingCoupon || !couponInput.trim()}
            onClick={() => void handleApplyCoupon()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap ${btnSoft}`}
          >
            {checkingCoupon && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>اعمال کد</span>
          </button>
        </div>
        {couponFeedback && (
          <p className={`text-[11px] ${appliedCoupon ? "text-emerald-400" : "text-rose-400"}`}>
            {couponFeedback}
          </p>
        )}
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center">
          <Loader2 className={`h-5 w-5 animate-spin ${textSub}`} />
        </div>
      ) : (
        <>
          {/* Named Time Packs Grid with Distinct Gradient Backgrounds & Icons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {products.map((pack, idx) => {
              const tier = resolveTier(pack, idx);
              const visual = TIER_VISUALS[tier];
              const TierIcon = visual.icon;
              const preview = appliedCoupon?.previews[pack.id];
              const finalPrice = preview ? preview.finalAmountToman : pack.amountToman;
              const hasStrike = Boolean(preview || pack.compareAtToman);
              const strikePrice = preview ? pack.amountToman : pack.compareAtToman || 0;
              const perMinute = Math.round(finalPrice / Math.max(1, pack.minutesAmount));

              return (
                <div
                  key={pack.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                    isLightSurface ? visual.lightCard : visual.darkCard
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top row: Icon + Named Title + Permanent Time Pill */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
                            isLightSurface ? visual.iconBoxLight : visual.iconBoxDark
                          }`}
                        >
                          <TierIcon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`text-sm font-bold ${textMain}`}>{pack.title}</span>
                            {pack.badge && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${visual.badgeCls}`}
                              >
                                {pack.badge}
                              </span>
                            )}
                          </div>
                          <div className={`text-[11px] mt-0.5 leading-snug ${textSub}`}>
                            {pack.subtitle}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Prominent Time Capacity Strip */}
                    <div
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                        isLightSurface
                          ? "bg-white/75 border-zinc-900/[0.08]"
                          : "bg-black/25 border-white/[0.08]"
                      }`}
                    >
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold tabular-nums ${textMain}`}>
                        <Clock className="h-3.5 w-3.5 opacity-80" />
                        <span>{formatMinutesLabel(pack.minutesAmount)}</span>
                      </span>
                      <span className={`text-[10.5px] font-medium ${textSub}`}>
                        دائمی · بدون انقضا
                      </span>
                    </div>

                    {/* Price */}
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className={`text-xl font-extrabold tabular-nums ${textMain}`}>
                        {formatToman(finalPrice)}
                      </span>
                      {hasStrike && strikePrice > finalPrice && (
                        <span className={`text-[11px] line-through tabular-nums ${textSub}`}>
                          {formatToman(strikePrice)}
                        </span>
                      )}
                      <span className={`text-[10.5px] tabular-nums ${textSub}`}>
                        (دقیقه‌ای {formatFaNumber(perMinute)} تومان)
                      </span>
                    </div>

                    {preview && preview.discountToman > 0 && (
                      <div className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                        {formatToman(preview.discountToman)} تخفیف با کد {appliedCoupon?.code}
                      </div>
                    )}

                    {/* Features */}
                    <ul className={`space-y-1.5 text-[11.5px] pt-0.5 ${textSub}`}>
                      {pack.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={buyingId === pack.id}
                      onClick={() => void handleBuy(pack)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                        visual.ctaHighlight ? btnPrimary : btnSoft
                      }`}
                    >
                      {buyingId === pack.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CreditCard className="h-3.5 w-3.5" />
                      )}
                      <span>خرید {pack.title} با زرین‌پال</span>
                    </button>
                    {bankConfig?.enabled && bankConfig?.cardNumber && (
                      <button
                        type="button"
                        onClick={() => handleOpenReceiptForm(pack)}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-semibold cursor-pointer transition-colors ${borderLine} ${
                          receiptPack?.id === pack.id
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-400/40"
                            : isLightSurface
                              ? "bg-white/60 text-zinc-800 hover:bg-white"
                              : "bg-black/20 text-zinc-200 hover:bg-white/[0.08]"
                        }`}
                      >
                        <Landmark className="h-3.5 w-3.5" />
                        <span>کارت‌به‌کارت / ارسال رسید</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Card-to-card receipt submission panel */}
          {bankConfig?.enabled && bankConfig?.cardNumber && receiptPack && (
            <div
              ref={receiptFormRef}
              className={`rounded-2xl border p-4 space-y-3.5 ${
                isLightSurface
                  ? "border-emerald-500/40 bg-emerald-50/60"
                  : "border-emerald-400/35 bg-emerald-500/[0.06]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className={`text-xs font-bold ${textMain}`}>
                      ارسال رسید کارت‌به‌کارت — {receiptPack.title} ({formatMinutesLabel(receiptPack.minutesAmount)})
                    </div>
                    <div className={`text-[11px] tabular-nums ${textSub}`}>
                      مبلغ قابل واریز:{" "}
                      <strong className={textMain}>
                        {formatToman(
                          appliedCoupon?.previews[receiptPack.id]?.finalAmountToman ??
                            receiptPack.amountToman,
                        )}
                      </strong>
                      {appliedCoupon?.code ? ` (با کد ${appliedCoupon.code})` : ""}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptPack(null)}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${btnSoft}`}
                  aria-label="بستن فرم رسید"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                className={`rounded-xl border p-3 space-y-2 ${
                  isLightSurface ? "bg-white/85 border-zinc-900/[0.08]" : "bg-black/30 border-white/[0.08]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className={`text-[10.5px] ${textSub}`}>
                      شماره کارت مقصد {bankConfig.bankName ? `(${bankConfig.bankName})` : ""}
                    </div>
                    <div className={`text-sm font-mono font-bold tracking-wider mt-0.5 ${textMain}`} dir="ltr">
                      {formatCardNumber(bankConfig.cardNumber)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyText("card", bankConfig.cardNumber)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${btnSoft}`}
                  >
                    {copiedField === "card" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>کپی کارت</span>
                  </button>
                </div>

                {bankConfig.accountHolder && (
                  <div className={`text-[11px] ${textSub}`}>
                    به نام: <strong className={textMain}>{bankConfig.accountHolder}</strong>
                  </div>
                )}

                {bankConfig.iban && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className={`text-[11px] font-mono ${textSub}`} dir="ltr">
                      {bankConfig.iban}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyText("iban", bankConfig.iban)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium cursor-pointer ${btnSoft}`}
                    >
                      {copiedField === "iban" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>کپی شبا</span>
                    </button>
                  </div>
                )}

                {bankConfig.instructions && (
                  <p className={`text-[10.5px] leading-relaxed pt-1 ${textSub}`}>
                    {bankConfig.instructions}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className={`text-[10.5px] font-medium ${textSub}`}>کد پیگیری / شماره مرجع *</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder="مثلاً: 1234567890"
                    className={`w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none ${fieldCls}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10.5px] font-medium ${textSub}`}>۴ رقم آخر کارت مبدأ (اختیاری)</label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={4}
                    value={senderCardLast4}
                    onChange={(e) => setSenderCardLast4(e.target.value.replace(/[^0-9۰-۹]/g, "").slice(0, 4))}
                    placeholder="1234"
                    className={`w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none ${fieldCls}`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className={`text-[10.5px] font-medium ${textSub}`}>توضیح کوتاه (اختیاری)</label>
                <input
                  type="text"
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  maxLength={280}
                  placeholder="نام صاحب کارت یا ساعت واریز..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${fieldCls}`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    ref={receiptFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleReceiptFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => receiptFileRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium cursor-pointer ${btnSoft}`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{receiptImageData ? "تغییر تصویر رسید" : "آپلود تصویر رسید"}</span>
                  </button>
                  {receiptImageData && (
                    <span className={`inline-flex items-center gap-1 text-[10.5px] truncate max-w-[180px] text-emerald-400`}>
                      <ImageIcon className="h-3 w-3 shrink-0" />
                      <span className="truncate">{receiptImageName || "تصویر آماده"}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptImageData("");
                          setReceiptImageName("");
                          if (receiptFileRef.current) receiptFileRef.current.value = "";
                        }}
                        className="cursor-pointer opacity-80 hover:opacity-100"
                        aria-label="حذف تصویر"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={submittingReceipt || trackingCode.trim().length < 4}
                  onClick={() => void handleSubmitReceipt()}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${btnPrimary}`}
                >
                  {submittingReceipt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Receipt className="h-3.5 w-3.5" />
                  )}
                  <span>ثبت و ارسال رسید برای تأیید</span>
                </button>
              </div>
            </div>
          )}

          {/* User's submitted payment receipts */}
          {user && myReceipts.length > 0 && (
            <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
              <div className="flex items-center gap-2">
                <Receipt className={`h-4 w-4 ${textMain}`} />
                <div className={`text-xs font-bold ${textMain}`}>رسیدهای ارسالی من</div>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pl-1">
                {myReceipts.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${borderLine}`}
                  >
                    <div className="min-w-0">
                      <div className={`text-[11.5px] font-semibold ${textMain}`}>
                        {r.productTitle} (+{formatFaNumber(r.minutesAmount)} دقیقه) · {formatToman(r.amountToman)}
                      </div>
                      <div className={`text-[10.5px] font-mono mt-0.5 ${textSub}`} dir="ltr">
                        کد پیگیری: {r.trackingCode}
                        {r.hasImage ? " · با تصویر" : ""}
                      </div>
                      {r.adminNote && (
                        <div className={`text-[10.5px] mt-0.5 ${r.status === "rejected" ? "text-rose-400" : "text-emerald-400"}`}>
                          پاسخ مدیریت: {r.adminNote}
                        </div>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                        r.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : r.status === "rejected"
                            ? "bg-rose-500/15 text-rose-400"
                            : "bg-amber-500/15 text-amber-400"
                      }`}
                    >
                      {r.status === "approved"
                        ? "تأیید و شارژ شد"
                        : r.status === "rejected"
                          ? "تأیید نشد"
                          : "در انتظار بررسی"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* License / Gift Code Redemption */}
          <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
            <div className="flex items-center gap-2">
              <KeyRound className={`h-4 w-4 ${textMain}`} />
              <div className={`text-xs font-semibold ${textMain}`}>فعال‌سازی کد هدیه / بسته زمانی</div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                dir="ltr"
                value={licenseInput}
                onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleRedeem();
                }}
                placeholder="AVA-XXXX-XXXX-XXXX"
                className={`flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-xs font-mono outline-none ${fieldCls}`}
              />
              <button
                type="button"
                disabled={redeeming || !licenseInput.trim()}
                onClick={() => void handleRedeem()}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap ${btnPrimary}`}
              >
                {redeeming && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>ثبت کد</span>
              </button>
            </div>
            <div className={`flex items-center gap-1.5 text-[11px] ${textSub}`}>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                مدت فایل صوتی، مبلغ نهایی و کدهای تخفیف صرفاً سمت سرور بررسی و پس از تأیید رسمی زرین‌پال شارژ می‌شوند.
              </span>
            </div>
          </div>

          {/* Live FAQ Accordion */}
          <div className={`rounded-2xl border p-4 space-y-3 ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex items-center gap-2">
                <HelpCircle className={`h-4 w-4 ${textMain}`} />
                <div>
                  <div className={`text-xs font-bold ${textMain}`}>سوال‌های متداول</div>
                  <div className={`text-[10.5px] ${textSub}`}>
                    پاسخ کامل به همه سوالات بسته‌ها، محاسبه زمان، موتورها، پرداخت و حریم خصوصی
                  </div>
                </div>
              </div>
              <span className={`text-[10.5px] tabular-nums ${textSub}`}>
                {formatFaNumber(faqs.length)} سوال
              </span>
            </div>

            {(() => {
              const categories = ["همه", ...Array.from(new Set(faqs.map((f) => f.category).filter(Boolean)))];
              const visibleFaqs = faqCategory === "همه" ? faqs : faqs.filter((f) => f.category === faqCategory);
              return (
                <>
                  {categories.length > 2 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {categories.map((cat) => {
                        const active = faqCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setFaqCategory(cat)}
                            className={`rounded-lg px-2.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active ? btnPrimary : btnSoft
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className={`divide-y ${borderLine}`}>
                    {visibleFaqs.map((item) => {
                      const isOpen = openFaqId === item.id;
                      return (
                        <div key={item.id} className="py-1.5">
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center justify-between gap-3 py-1.5 text-right cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className={`text-xs font-semibold leading-snug ${textMain}`}>
                                {item.question}
                              </span>
                              {faqCategory === "همه" && (
                                <span className={`mr-2 text-[10px] font-normal ${textSub}`}>
                                  ({item.category})
                                </span>
                              )}
                            </div>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 transition-transform duration-200 ${textSub} ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <p className={`text-[11.5px] leading-relaxed pb-2 pt-0.5 ${textSub}`}>
                              {item.answer}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </>
      )}
    </div>
  );
}
