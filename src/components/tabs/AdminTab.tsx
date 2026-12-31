import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  Check,
  Coins,
  Copy,
  CreditCard,
  Eye,
  HelpCircle,
  KeyRound,
  Landmark,
  Loader2,
  Plus,
  Power,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { copyToClipboard } from "../../utils/clipboard";
import { formatDurationFa, formatFaNumber, formatToman } from "../../utils/timeFormat";

type AdminSection = "users" | "pricing" | "coupons" | "licenses" | "faqs" | "payments" | "audit";
type PackTier = "starter" | "plus" | "pro" | "studio";

interface AdminOverview {
  totalUsers: number;
  totalSecondsRemaining: number;
  totalSecondsUsed: number;
  totalRevenueToman: number;
  paidPaymentsCount: number;
  pendingReceiptsCount?: number;
  unusedLicensesCount: number;
  activeCouponsCount: number;
  securityWarningsCount?: number;
  estimatedCostToman: number;
  zarinpalConfigured: boolean;
  zarinpalSandbox: boolean;
}

interface BankTransferConfig {
  enabled: boolean;
  bankName: string;
  accountHolder: string;
  cardNumber: string;
  iban: string;
  instructions: string;
}

interface AdminReceiptRow {
  id: string;
  uid: string;
  email: string;
  productId: string;
  productTitle: string;
  minutesAmount: number;
  secondsAmount: number;
  amountToman: number;
  discountToman: number;
  couponCode: string | null;
  trackingCode: string;
  senderCardLast4: string;
  userNote: string;
  hasImage: boolean;
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface AdminAuditRow {
  id: string;
  ts: string;
  kind: string;
  severity: "info" | "warn" | "critical";
  actor: string;
  summary: string;
}

interface AdminUserRow {
  uid: string;
  email: string;
  secondsBalance: number;
  totalSecondsUsed: number;
  totalRequests: number;
  usageByKind?: { stt: number; transform: number; tts: number };
  usageSecondsByKind?: { stt: number; transform: number; tts: number };
  totalSpentToman?: number;
  lastActiveAt: string;
}

interface AdminProductRow {
  id: string;
  kind: "time";
  tier: PackTier;
  title: string;
  subtitle: string;
  amountToman: number;
  compareAtToman?: number;
  minutesAmount: number;
  secondsAmount: number;
  badge?: string;
  features: string[];
  active: boolean;
  sortOrder?: number;
}

interface AdminCouponRow {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  productId: string | null;
  note: string;
  active: boolean;
  createdAt: string;
}

interface AdminLicenseRow {
  code: string;
  productId: string;
  note: string;
  createdAt: string;
  usedByEmail: string | null;
  usedAt: string | null;
  revoked: boolean;
}

interface AdminPaymentRow {
  id: string;
  authority: string;
  email: string;
  productId: string;
  productTitle?: string;
  minutesAmount?: number;
  originalAmountToman?: number;
  discountToman?: number;
  couponCode?: string | null;
  amountToman: number;
  sandbox: boolean;
  status: "pending" | "verifying" | "paid" | "failed" | "expired";
  refId: string | null;
  createdAt: string;
}

interface AdminGrantRow {
  id: string;
  uid: string;
  email: string;
  action: "add_minutes" | "remove_minutes" | "set_minutes";
  minutesAmount: number;
  deltaSeconds: number;
  previousSeconds: number;
  newSeconds: number;
  reason: string;
  actor: string;
  createdAt: string;
  revoked: boolean;
  revokedAt: string | null;
}

interface AdminFaqRow {
  id: string;
  category: string;
  question: string;
  answer: string;
  active: boolean;
  sortOrder: number;
  updatedAt: string;
}

interface PendingUserAction {
  uid: string;
  email: string;
  action: "add_minutes" | "remove_minutes" | "set_minutes";
  amount: number;
}

interface AdminTabProps {
  onNotify: (msg: string) => void;
  isLightSurface?: boolean;
}

function fmtToman(n: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(n)} تومان`;
}

function fmtNum(n: number): string {
  return new Intl.NumberFormat("fa-IR").format(n);
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminTab({ onNotify, isLightSurface = false }: AdminTabProps) {
  const { getIdToken } = useAuth();
  const [section, setSection] = useState<AdminSection>("users");
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [coupons, setCoupons] = useState<AdminCouponRow[]>([]);
  const [licenses, setLicenses] = useState<AdminLicenseRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [receipts, setReceipts] = useState<AdminReceiptRow[]>([]);
  const [receiptFilter, setReceiptFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [receiptNotes, setReceiptNotes] = useState<Record<string, string>>({});
  const [bankCfg, setBankCfg] = useState<BankTransferConfig>({
    enabled: true,
    bankName: "",
    accountHolder: "",
    cardNumber: "",
    iban: "",
    instructions: "",
  });
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [grants, setGrants] = useState<AdminGrantRow[]>([]);
  const [faqs, setFaqs] = useState<AdminFaqRow[]>([]);
  const [auditEvents, setAuditEvents] = useState<AdminAuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [creditDrafts, setCreditDrafts] = useState<Record<string, string>>({});
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [confirmRevokeGrantId, setConfirmRevokeGrantId] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // New FAQ form
  const [faqCategory, setFaqCategory] = useState("بسته‌ها و زمان");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [faqOrder, setFaqOrder] = useState("20");

  // License form
  const [newLicProduct, setNewLicProduct] = useState("starter_60");
  const [newLicCount, setNewLicCount] = useState(1);
  const [newLicNote, setNewLicNote] = useState("");

  // Coupon form
  const [cpCode, setCpCode] = useState("");
  const [cpKind, setCpKind] = useState<"percent" | "fixed">("percent");
  const [cpValue, setCpValue] = useState("20");
  const [cpMaxUses, setCpMaxUses] = useState("");
  const [cpExpires, setCpExpires] = useState("");
  const [cpProductId, setCpProductId] = useState("");
  const [cpNote, setCpNote] = useState("");

  // New pack form
  const [pkId, setPkId] = useState("");
  const [pkTier, setPkTier] = useState<PackTier>("plus");
  const [pkTitle, setPkTitle] = useState("");
  const [pkSubtitle, setPkSubtitle] = useState("");
  const [pkMinutes, setPkMinutes] = useState("120");
  const [pkPrice, setPkPrice] = useState("99000");
  const [pkCompare, setPkCompare] = useState("");
  const [pkBadge, setPkBadge] = useState("");

  const textMain = isLightSurface ? "text-zinc-900" : "text-zinc-100";
  const textSub = isLightSurface ? "text-zinc-600" : "text-zinc-400";
  const borderLine = isLightSurface ? "border-zinc-900/[0.1]" : "border-white/[0.08]";
  const cardCls = isLightSurface
    ? "bg-white/75 border-zinc-900/[0.1]"
    : "bg-white/[0.03] border-white/[0.08]";
  const segTrack = isLightSurface ? "bg-zinc-900/[0.07]" : "bg-white/[0.05]";
  const segActive = isLightSurface ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-950";
  const segIdle = isLightSurface ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white";
  const btnSoft = isLightSurface
    ? "bg-zinc-900/[0.06] text-zinc-800 hover:bg-zinc-900/[0.12]"
    : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]";
  const fieldCls = isLightSurface
    ? "bg-white border-zinc-900/[0.14] text-zinc-900"
    : "bg-[#11131A] border-white/[0.12] text-zinc-100";

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const token = await getIdToken();
      if (!token) throw new Error("نشست کاربری معتبر نیست.");
      return fetch(url, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
    },
    [getIdToken],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, uRes, prRes, cpRes, lRes, pRes, rRes, gRes, fRes, aRes] = await Promise.all([
        authFetch("/api/admin/overview"),
        authFetch("/api/admin/users"),
        authFetch("/api/admin/products"),
        authFetch("/api/admin/coupons"),
        authFetch("/api/admin/licenses"),
        authFetch("/api/admin/payments"),
        authFetch("/api/admin/receipts"),
        authFetch("/api/admin/grants"),
        authFetch("/api/admin/faqs"),
        authFetch("/api/admin/audit"),
      ]);
      if (ovRes.status === 403 || ovRes.status === 401) {
        setError("دسترسی به این بخش فقط برای حساب مدیر تأییدشده مجاز است.");
        return;
      }
      if (!ovRes.ok) {
        setError("بارگذاری اطلاعات مدیریت انجام نشد.");
        return;
      }
      const [ov, u, pr, cp, l, p, rData, g, f, a] = await Promise.all([
        ovRes.json(),
        uRes.json(),
        prRes.json(),
        cpRes.json(),
        lRes.json(),
        pRes.json(),
        rRes.json(),
        gRes.json(),
        fRes.json(),
        aRes.json(),
      ]);
      setOverview(ov);
      setUsers(Array.isArray(u?.users) ? u.users : []);
      const loadedProducts: AdminProductRow[] = Array.isArray(pr?.products) ? pr.products : [];
      setProducts(loadedProducts);
      if (loadedProducts.length > 0) {
        setNewLicProduct((prev) =>
          loadedProducts.some((x) => x.id === prev) ? prev : loadedProducts[0].id,
        );
      }
      setCoupons(Array.isArray(cp?.coupons) ? cp.coupons : []);
      setLicenses(Array.isArray(l?.licenses) ? l.licenses : []);
      setPayments(Array.isArray(p?.payments) ? p.payments : []);
      setReceipts(Array.isArray(rData?.receipts) ? rData.receipts : []);
      if (rData?.bankTransferConfig) {
        setBankCfg(rData.bankTransferConfig as BankTransferConfig);
      }
      setGrants(Array.isArray(g?.grants) ? g.grants : []);
      setFaqs(Array.isArray(f?.faqs) ? f.faqs : []);
      setAuditEvents(Array.isArray(a?.events) ? a.events : []);
    } catch {
      setError("خطا در ارتباط با سرور مدیریت.");
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const closeReceiptPreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl(null);
    setPreviewReceiptId(null);
  };

  const openReceiptPreview = async (receiptId: string) => {
    closeReceiptPreview();
    setPreviewReceiptId(receiptId);
    setPreviewLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("unauthorized");
      const res = await fetch(`/api/admin/receipts/${encodeURIComponent(receiptId)}/image`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        onNotify("تصویر رسید یافت نشد یا دسترسی غیرمجاز است.");
        setPreviewReceiptId(null);
        return;
      }
      const blob = await res.blob();
      setPreviewBlobUrl(URL.createObjectURL(blob));
    } catch {
      onNotify("خطا در دریافت تصویر رسید.");
      setPreviewReceiptId(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveBankConfig = async () => {
    setBusy("bank-config");
    try {
      const res = await authFetch("/api/admin/bank-config", {
        method: "POST",
        body: JSON.stringify(bankCfg),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data?.error || "ذخیره تنظیمات کارت‌به‌کارت ناموفق بود.");
        return;
      }
      if (data?.config) setBankCfg(data.config as BankTransferConfig);
      onNotify("اطلاعات کارت‌به‌کارت با موفقیت ذخیره شد.");
    } finally {
      setBusy(null);
    }
  };

  const handleReviewReceipt = async (receiptId: string, decision: "approve" | "reject") => {
    setBusy(`rcp:${receiptId}`);
    try {
      const note = (receiptNotes[receiptId] || "").trim();
      const res = await authFetch(`/api/admin/receipts/${encodeURIComponent(receiptId)}/${decision}`, {
        method: "POST",
        body: JSON.stringify({ adminNote: note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data?.error || "عملیات روی رسید انجام نشد.");
        return;
      }
      onNotify(
        decision === "approve"
          ? "رسید تأیید شد و زمان خریداری‌شده به‌صورت خودکار به حساب کاربر اضافه شد."
          : "رسید رد شد و دلیل به کاربر اطلاع داده شد.",
      );
      setReceiptNotes((prev) => {
        const next = { ...prev };
        delete next[receiptId];
        return next;
      });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const productLabel = (id: string) => products.find((p) => p.id === id)?.title || id;

  const requestUserMinutes = (
    u: AdminUserRow,
    action: "add_minutes" | "remove_minutes" | "set_minutes",
    amount: number,
  ) => {
    if (!Number.isFinite(amount) || amount < 0 || amount > 50_000) {
      onNotify("مقدار دقیقه واردشده معتبر نیست.");
      return;
    }
    setPendingAction({
      uid: u.uid,
      email: u.email || u.uid,
      action,
      amount: Math.floor(amount),
    });
    setActionReason("");
  };

  const handleConfirmUserMinutes = async () => {
    if (!pendingAction) return;
    setBusy(`${pendingAction.uid}:${pendingAction.action}`);
    try {
      const res = await authFetch("/api/admin/users/update", {
        method: "POST",
        body: JSON.stringify({
          uid: pendingAction.uid,
          action: pendingAction.action,
          amount: pendingAction.amount,
          reason: actionReason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "تغییر زمان کاربر انجام نشد.");
        return;
      }
      setPendingAction(null);
      setActionReason("");
      onNotify("موجودی کاربر به‌روزرسانی و اعلان برای او ارسال شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleRevokeGrant = async (grantId: string) => {
    setBusy(`rev-grant:${grantId}`);
    try {
      const res = await authFetch("/api/admin/grants/revoke", {
        method: "POST",
        body: JSON.stringify({ id: grantId, reason: revokeReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "لغو شارژ دستی انجام نشد.");
        return;
      }
      setConfirmRevokeGrantId(null);
      setRevokeReason("");
      onNotify("شارژ دستی لغو شد و حساب کاربر دست‌نخورده باقی ماند");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleAddFaq = async () => {
    if (!faqQuestion.trim() || !faqAnswer.trim()) {
      onNotify("متن سوال و پاسخ را کامل وارد کنید.");
      return;
    }
    setBusy("add-faq");
    try {
      const res = await authFetch("/api/admin/faqs/upsert", {
        method: "POST",
        body: JSON.stringify({
          category: faqCategory.trim() || "عمومی",
          question: faqQuestion.trim(),
          answer: faqAnswer.trim(),
          sortOrder: Number(faqOrder) || 20,
          active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "ثبت سوال متداول ناموفق بود.");
        return;
      }
      setFaqQuestion("");
      setFaqAnswer("");
      onNotify("سوال متداول جدید بلافاصله برای همه کاربران منتشر شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleSaveFaq = async (item: AdminFaqRow) => {
    setBusy(`faq:${item.id}`);
    try {
      const res = await authFetch("/api/admin/faqs/upsert", {
        method: "POST",
        body: JSON.stringify(item),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "ذخیره سوال ناموفق بود.");
        return;
      }
      onNotify("تغییرات سوال متداول بلافاصله اعمال شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setBusy(`del-faq:${id}`);
    try {
      const res = await authFetch("/api/admin/faqs/delete", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        onNotify("حذف سوال انجام نشد.");
        return;
      }
      onNotify("سوال متداول حذف شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleSaveProduct = async (prod: AdminProductRow) => {
    setBusy(`prod:${prod.id}`);
    try {
      const res = await authFetch("/api/admin/products/upsert", {
        method: "POST",
        body: JSON.stringify({
          ...prod,
          secondsAmount: Math.max(60, Math.floor(prod.minutesAmount) * 60),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "ذخیره بسته زمانی انجام نشد.");
        return;
      }
      onNotify(`بسته «${prod.title}» ذخیره شد`);
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleAddProduct = async () => {
    const cleanId = pkId.trim().toLowerCase();
    const amountToman = Number(pkPrice);
    const minutesAmount = Number(pkMinutes);
    setBusy("add-prod");
    try {
      const res = await authFetch("/api/admin/products/upsert", {
        method: "POST",
        body: JSON.stringify({
          id: cleanId,
          tier: pkTier,
          title: pkTitle.trim(),
          subtitle: pkSubtitle.trim(),
          amountToman,
          compareAtToman: pkCompare ? Number(pkCompare) : undefined,
          minutesAmount,
          secondsAmount: Math.max(60, Math.floor(minutesAmount) * 60),
          badge: pkBadge.trim() || undefined,
          active: true,
          sortOrder: products.length + 1,
          features: [
            `${formatFaNumber(minutesAmount)} دقیقه زمان ابری دائمی`,
            "محاسبه عادلانه بر اساس ثانیه واقعی صوت",
            "بدون تاریخ انقضا و بدون اشتراک ماهانه",
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "افزودن بسته جدید ناموفق بود.");
        return;
      }
      setPkId("");
      setPkTitle("");
      setPkSubtitle("");
      setPkCompare("");
      setPkBadge("");
      onNotify("بسته زمانی جدید اضافه شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setBusy(`del-prod:${id}`);
    try {
      const res = await authFetch("/api/admin/products/delete", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "حذف بسته انجام نشد.");
        return;
      }
      onNotify("بسته اعتباری حذف شد");
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleCreateCoupon = async () => {
    setBusy("create-cp");
    try {
      const res = await authFetch("/api/admin/coupons/create", {
        method: "POST",
        body: JSON.stringify({
          code: cpCode.trim().toUpperCase(),
          kind: cpKind,
          value: Number(cpValue),
          maxUses: cpMaxUses.trim() ? Number(cpMaxUses) : null,
          expiresAt: cpExpires.trim() || null,
          productId: cpProductId || null,
          note: cpNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "ساخت کد تخفیف ناموفق بود.");
        return;
      }
      setCpCode("");
      setCpMaxUses("");
      setCpExpires("");
      setCpNote("");
      onNotify(`کد تخفیف «${data.coupon?.code}» ساخته شد`);
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleToggleCoupon = async (code: string, active: boolean) => {
    setBusy(`tog-cp:${code}`);
    try {
      const res = await authFetch("/api/admin/coupons/toggle", {
        method: "POST",
        body: JSON.stringify({ code, active }),
      });
      if (res.ok) {
        onNotify(active ? "کد تخفیف فعال شد" : "کد تخفیف غیرفعال شد");
        await loadAll();
      }
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    setBusy(`del-cp:${code}`);
    try {
      const res = await authFetch("/api/admin/coupons/delete", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        onNotify("کد تخفیف حذف شد");
        await loadAll();
      }
    } finally {
      setBusy(null);
    }
  };

  const handleCreateLicense = async () => {
    setBusy("create-lic");
    try {
      const res = await authFetch("/api/admin/licenses/create", {
        method: "POST",
        body: JSON.stringify({ productId: newLicProduct, count: newLicCount, note: newLicNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || "ساخت کد لایسنس ناموفق بود.");
        return;
      }
      setNewLicNote("");
      onNotify(`${(data.licenses || []).length} کد اعتبار جدید ساخته شد`);
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleRevokeLicense = async (code: string) => {
    setBusy(`revoke:${code}`);
    try {
      const res = await authFetch("/api/admin/licenses/revoke", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        onNotify("کد ابطال شد");
        await loadAll();
      } else {
        onNotify("ابطال کد انجام نشد.");
      }
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className={`rounded-2xl border p-6 text-center space-y-2 ${cardCls}`}>
        <ShieldCheck className="h-6 w-6 mx-auto text-rose-400" />
        <p className={`text-xs ${textMain}`}>{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b ${borderLine}`}>
        <div>
          <h3 className={`text-sm font-semibold ${textMain}`}>پنل مدیریت آوا فلو</h3>
          <p className={`text-[11px] mt-0.5 ${textSub}`}>
            مدیریت کاربران، قیمت‌گذاری بسته‌های اعتبار، کدهای تخفیف، لایسنس و گزارش امنیت.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${btnSoft}`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>بروزرسانی</span>
        </button>
      </div>

      {/* KPI Strip */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              label: "کل کاربران",
              value: fmtNum(overview.totalUsers),
              sub: `زمان باقی‌مانده: ${formatDurationFa(overview.totalSecondsRemaining, true)}`,
            },
            {
              label: "درآمد تاییدشده",
              value: fmtToman(overview.totalRevenueToman),
              sub: `${fmtNum(overview.paidPaymentsCount)} موفق${overview.pendingReceiptsCount ? ` · ${fmtNum(overview.pendingReceiptsCount)} رسید منتظر` : ""}`,
            },
            {
              label: "مصرف کل ابری",
              value: formatDurationFa(overview.totalSecondsUsed, true),
              sub: `هزینه تخمینی: ${fmtToman(overview.estimatedCostToman)}`,
            },
            {
              label: "تخفیف / امنیت",
              value: `${fmtNum(overview.activeCouponsCount)} کد فعال`,
              sub: `${fmtNum(overview.unusedLicensesCount)} کد هدیه · ${fmtNum(overview.securityWarningsCount || 0)} هشدار`,
            },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-3 ${cardCls}`}>
              <div className={`text-[10.5px] ${textSub}`}>{k.label}</div>
              <div className={`text-sm font-bold mt-1 tabular-nums ${textMain}`}>{k.value}</div>
              <div className={`text-[10px] mt-0.5 ${textSub}`}>{k.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-tabs */}
      <div className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${segTrack}`}>
        {(
          [
            { id: "users", label: "کاربران", icon: Users },
            { id: "pricing", label: "بسته‌ها و قیمت", icon: Coins },
            { id: "coupons", label: "کد تخفیف", icon: Tag },
            { id: "licenses", label: "کد هدیه", icon: KeyRound },
            { id: "faqs", label: "سوالات متداول", icon: HelpCircle },
            { id: "payments", label: `رسیدها و تراکنش‌ها${overview?.pendingReceiptsCount ? ` (${fmtNum(overview.pendingReceiptsCount)})` : ""}`, icon: CreditCard },
            { id: "audit", label: "امنیت", icon: ShieldCheck },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const isPendingHighlight = t.id === "payments" && Boolean(overview?.pendingReceiptsCount);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                section === t.id
                  ? segActive
                  : isPendingHighlight
                    ? "text-amber-400 hover:text-amber-300"
                    : segIdle
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center">
          <Loader2 className={`h-5 w-5 animate-spin ${textSub}`} />
        </div>
      ) : (
        <>
          {/* USERS + CONFIRMATION + GRANT REVOCATION LEDGER */}
          {section === "users" && (
            <div className="space-y-3">
              {users.length === 0 ? (
                <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                  هنوز کاربری درخواست ابری ثبت نکرده است.
                </div>
              ) : (
                users.map((u) => {
                  const draft = creditDrafts[u.uid] ?? "30";
                  const numDraft = Number(draft);
                  const bks = u.usageSecondsByKind || { stt: u.totalSecondsUsed || 0, transform: 0, tts: 0 };
                  const isPendingForUser = pendingAction?.uid === u.uid;
                  return (
                    <div key={u.uid} className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className={`text-xs font-semibold truncate font-mono ${textMain}`} dir="ltr">
                            {u.email || u.uid}
                          </div>
                          <div className={`text-[10.5px] mt-0.5 tabular-nums ${textSub}`}>
                            مصرف کل: {formatDurationFa(u.totalSecondsUsed || 0, true)} (دیکته {formatDurationFa(bks.stt, true)} · بازنویسی {formatDurationFa(bks.transform, true)} · TTS {formatDurationFa(bks.tts, true)})
                            {" · "}پرداختی: {formatToman(u.totalSpentToman || 0)}
                            {" · "}آخرین فعالیت: {fmtDate(u.lastActiveAt)}
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                          {formatDurationFa(u.secondsBalance || 0, true)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={draft}
                          onChange={(e) =>
                            setCreditDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                          }
                          className={`w-24 rounded-lg border px-2.5 py-1 text-xs font-mono tabular-nums outline-none ${fieldCls}`}
                          placeholder="دقیقه"
                        />
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => requestUserMinutes(u, "add_minutes", numDraft)}
                          className="rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          + افزودن دقیقه
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => requestUserMinutes(u, "remove_minutes", numDraft)}
                          className="rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          − کسر دقیقه
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => requestUserMinutes(u, "set_minutes", numDraft)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${btnSoft}`}
                        >
                          تنظیم دقیق
                        </button>
                      </div>

                      {isPendingForUser && pendingAction && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-3 space-y-2">
                          <div className={`text-xs font-semibold ${textMain}`}>
                            {pendingAction.action === "add_minutes"
                              ? `مطمئن هستید می‌خواهید ${fmtNum(pendingAction.amount)} دقیقه به حساب این کاربر اضافه کنید؟`
                              : pendingAction.action === "remove_minutes"
                                ? `مطمئن هستید می‌خواهید ${fmtNum(pendingAction.amount)} دقیقه از حساب این کاربر کسر کنید؟`
                                : `مطمئن هستید می‌خواهید موجودی این کاربر را دقیقاً روی ${fmtNum(pendingAction.amount)} دقیقه تنظیم کنید؟`}
                          </div>
                          <input
                            type="text"
                            maxLength={240}
                            value={actionReason}
                            onChange={(e) => setActionReason(e.target.value)}
                            placeholder="پیام و دلیل برای کاربر (به‌عنوان اعلان داخل حسابش نمایش داده می‌شود)..."
                            className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                          />
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPendingAction(null);
                                setActionReason("");
                              }}
                              className={`rounded-lg px-3 py-1 text-[11px] font-medium cursor-pointer ${btnSoft}`}
                            >
                              انصراف
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => void handleConfirmUserMinutes()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-60"
                            >
                              {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                              <span>تأیید و ارسال اعلان</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Manual Credit Grants Ledger with safe single-grant revocation */}
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className={`text-xs font-semibold ${textMain}`}>تاریخچه شارژهای دستی و امکان لغو</div>
                    <div className={`text-[10.5px] ${textSub}`}>
                      با زدن «لغو این شارژ» فقط همان مقدار دقیقه برگردانده می‌شود و حساب کاربری هیچ آسیبی نمی‌بیند.
                    </div>
                  </div>
                  <span className={`text-[10.5px] font-mono ${textSub}`}>{grants.length} مورد</span>
                </div>

                {grants.length === 0 ? (
                  <p className={`text-[11px] py-2 text-center ${textSub}`}>
                    هنوز تغییر اعتباری دستی ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pl-1">
                    {grants.map((g) => {
                      const deltaMins = Math.round(Math.abs(g.deltaSeconds) / 60);
                      const isAdding = g.deltaSeconds >= 0;
                      const confirmingThis = confirmRevokeGrantId === g.id;
                      return (
                        <div key={g.id} className={`rounded-xl border px-3 py-2 space-y-2 ${borderLine}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span
                                  className={`rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                                    g.revoked
                                      ? "bg-zinc-500/20 text-zinc-400 line-through"
                                      : isAdding
                                        ? "bg-emerald-500/15 text-emerald-400"
                                        : "bg-rose-500/15 text-rose-400"
                                  }`}
                                >
                                  {isAdding ? "+" : "−"}
                                  {fmtNum(deltaMins)} دقیقه
                                </span>
                                <span className={`font-mono ${textMain}`} dir="ltr">
                                  {g.email || g.uid}
                                </span>
                                <span className={textSub}>·</span>
                                <span className={textSub}>{fmtDate(g.createdAt)}</span>
                              </div>
                              <div className={`text-[10.5px] ${textSub}`}>
                                {g.reason ? `پیام: ${g.reason}` : "بدون یادداشت"}
                                {g.revoked ? ` · لغو شده در ${fmtDate(g.revokedAt)}` : ""}
                              </div>
                            </div>

                            {!g.revoked && g.deltaSeconds !== 0 && !confirmingThis && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmRevokeGrantId(g.id);
                                  setRevokeReason("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10.5px] font-semibold text-rose-400 hover:bg-rose-500/20 cursor-pointer shrink-0"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>لغو این شارژ</span>
                              </button>
                            )}
                          </div>

                          {confirmingThis && (
                            <div className="rounded-lg border border-rose-500/30 bg-rose-500/[0.07] p-2.5 space-y-2">
                              <div className={`text-[11px] font-semibold ${textMain}`}>
                                مطمئن هستید که می‌خواهید فقط همین تغییر ({fmtNum(deltaMins)} دقیقه) لغو شود؟ حساب کاربر فعال باقی می‌ماند.
                              </div>
                              <input
                                type="text"
                                maxLength={200}
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                placeholder="دلیل لغو برای ارسال به کاربر (اختیاری)"
                                className={`w-full rounded-lg border px-2.5 py-1 text-[11px] outline-none ${fieldCls}`}
                              />
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmRevokeGrantId(null)}
                                  className={`rounded-lg px-2.5 py-1 text-[10.5px] cursor-pointer ${btnSoft}`}
                                >
                                  انصراف
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busy)}
                                  onClick={() => void handleRevokeGrant(g.id)}
                                  className="rounded-lg bg-rose-500 px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-rose-400 cursor-pointer disabled:opacity-60"
                                >
                                  تأیید لغو شارژ
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRICING / CREDIT PACKS */}
          {section === "pricing" && (
            <div className="space-y-3">
              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-xs font-mono font-semibold ${textSub}`} dir="ltr">
                        {p.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setProducts((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)),
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                            p.active
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-zinc-500/20 text-zinc-400"
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{p.active ? "فعال" : "مخفی"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void handleSaveProduct(p)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold cursor-pointer ${segActive}`}
                        >
                          <Save className="h-3 w-3" />
                          <span>ذخیره</span>
                        </button>
                        {products.length > 1 && (
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() => void handleDeleteProduct(p.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                            aria-label="حذف بسته"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <input
                        type="text"
                        value={p.title}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)),
                          )
                        }
                        placeholder="نام بسته"
                        className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                      />
                      <select
                        value={p.tier || "starter"}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, tier: e.target.value as PackTier } : x,
                            ),
                          )
                        }
                        className={`rounded-xl border px-2.5 py-1.5 text-xs outline-none ${fieldCls}`}
                      >
                        <option value="starter">آبی (استارتر)</option>
                        <option value="plus">سبز (پلاس)</option>
                        <option value="pro">بنفش (پرو)</option>
                        <option value="studio">طلایی (استودیو)</option>
                      </select>
                      <input
                        type="number"
                        value={p.minutesAmount}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, minutesAmount: Number(e.target.value) } : x,
                            ),
                          )
                        }
                        placeholder="زمان (دقیقه)"
                        className={`rounded-xl border px-3 py-1.5 text-xs font-mono tabular-nums outline-none ${fieldCls}`}
                      />
                      <input
                        type="number"
                        value={p.amountToman}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, amountToman: Number(e.target.value) } : x,
                            ),
                          )
                        }
                        placeholder="قیمت (تومان)"
                        className={`rounded-xl border px-3 py-1.5 text-xs font-mono tabular-nums outline-none ${fieldCls}`}
                      />
                      <input
                        type="text"
                        value={p.badge || ""}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((x) => (x.id === p.id ? { ...x, badge: e.target.value } : x)),
                          )
                        }
                        placeholder="برچسب (اختیاری)"
                        className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Add new pack */}
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className={`text-xs font-semibold ${textMain}`}>افزودن بسته زمانی جدید</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={pkId}
                    onChange={(e) => setPkId(e.target.value)}
                    placeholder="شناسه انگلیسی (مثلاً team_300)"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    value={pkTitle}
                    onChange={(e) => setPkTitle(e.target.value)}
                    placeholder="نام بسته (مثلاً بسته تیمی)"
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  />
                  <select
                    value={pkTier}
                    onChange={(e) => setPkTier(e.target.value as PackTier)}
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  >
                    <option value="starter">استایل آبی (استارتر)</option>
                    <option value="plus">استایل سبز (پلاس)</option>
                    <option value="pro">استایل بنفش (پرو)</option>
                    <option value="studio">استایل طلایی (استودیو)</option>
                  </select>
                  <input
                    type="text"
                    value={pkSubtitle}
                    onChange={(e) => setPkSubtitle(e.target.value)}
                    placeholder="توضیح کوتاه"
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  />
                  <input
                    type="number"
                    value={pkMinutes}
                    onChange={(e) => setPkMinutes(e.target.value)}
                    placeholder="زمان (دقیقه)"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="number"
                    value={pkPrice}
                    onChange={(e) => setPkPrice(e.target.value)}
                    placeholder="قیمت (تومان)"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    value={pkBadge}
                    onChange={(e) => setPkBadge(e.target.value)}
                    placeholder="برچسب (اختیاری)"
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none sm:col-span-3 ${fieldCls}`}
                  />
                </div>
                <button
                  type="button"
                  disabled={busy === "add-prod" || !pkId.trim() || !pkTitle.trim()}
                  onClick={() => void handleAddProduct()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${segActive}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن بسته</span>
                </button>
              </div>
            </div>
          )}

          {/* COUPONS */}
          {section === "coupons" && (
            <div className="space-y-3">
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className={`text-xs font-semibold ${textMain}`}>ساخت کد تخفیف جدید</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={cpCode}
                    onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                    placeholder="کد (مثلاً AVA20)"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <select
                    value={cpKind}
                    onChange={(e) => setCpKind(e.target.value === "fixed" ? "fixed" : "percent")}
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  >
                    <option value="percent">درصدی (%)</option>
                    <option value="fixed">مبلغ ثابت (تومان)</option>
                  </select>
                  <input
                    type="number"
                    value={cpValue}
                    onChange={(e) => setCpValue(e.target.value)}
                    placeholder={cpKind === "percent" ? "درصد (۱ تا ۹۵)" : "مبلغ تخفیف"}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="number"
                    value={cpMaxUses}
                    onChange={(e) => setCpMaxUses(e.target.value)}
                    placeholder="سقف استفاده (خالی=نامحدود)"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <select
                    value={cpProductId}
                    onChange={(e) => setCpProductId(e.target.value)}
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  >
                    <option value="">روی همه بسته‌ها</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        فقط {p.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    dir="ltr"
                    value={cpExpires}
                    onChange={(e) => setCpExpires(e.target.value)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    value={cpNote}
                    onChange={(e) => setCpNote(e.target.value)}
                    placeholder="توضیح (مثلاً کمپین نوروز)"
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none sm:col-span-2 ${fieldCls}`}
                  />
                </div>
                <button
                  type="button"
                  disabled={busy === "create-cp" || !cpCode.trim()}
                  onClick={() => void handleCreateCoupon()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${segActive}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ایجاد کد تخفیف</span>
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
                {coupons.length === 0 ? (
                  <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                    هنوز کد تخفیفی ایجاد نشده است.
                  </div>
                ) : (
                  coupons.map((c) => (
                    <div
                      key={c.code}
                      className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardCls}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-mono font-bold ${textMain}`} dir="ltr">
                            {c.code}
                          </span>
                          <span className="rounded-full bg-emerald-500/15 text-emerald-400 px-2 py-0.5 text-[10px] font-semibold">
                            {c.kind === "percent" ? `${fmtNum(c.value)}٪` : fmtToman(c.value)}
                          </span>
                        </div>
                        <div className={`text-[10.5px] mt-0.5 ${textSub}`}>
                          مصرف: {fmtNum(c.usedCount)}/{c.maxUses ? fmtNum(c.maxUses) : "∞"}
                          {" · "}بسته: {c.productId ? productLabel(c.productId) : "همه"}
                          {c.expiresAt ? ` · انقضا: ${fmtDate(c.expiresAt)}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(c.code);
                            if (ok) {
                              setCopiedCode(c.code);
                              onNotify("کد تخفیف کپی شد");
                              window.setTimeout(() => setCopiedCode(null), 1300);
                            }
                          }}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${btnSoft}`}
                        >
                          {copiedCode === c.code ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleCoupon(c.code, !c.active)}
                          className={`rounded-lg px-2 py-1 text-[10.5px] font-medium cursor-pointer ${
                            c.active
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-zinc-500/20 text-zinc-400"
                          }`}
                        >
                          {c.active ? "فعال" : "غیرفعال"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCoupon(c.code)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* LICENSES */}
          {section === "licenses" && (
            <div className="space-y-3">
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className={`text-xs font-semibold ${textMain}`}>ساخت کد اعتبار / هدیه یک‌بارمصرف</div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_1fr_auto] gap-2">
                  <select
                    value={newLicProduct}
                    onChange={(e) => setNewLicProduct(e.target.value)}
                    className={`rounded-xl border px-3 py-2 text-xs outline-none ${fieldCls}`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({fmtNum(p.minutesAmount)} دقیقه)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newLicCount}
                    onChange={(e) => setNewLicCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    className={`rounded-xl border px-3 py-2 text-xs outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    value={newLicNote}
                    onChange={(e) => setNewLicNote(e.target.value)}
                    placeholder="یادداشت (مثلاً: مشتری کارت‌به‌کارت)"
                    className={`rounded-xl border px-3 py-2 text-xs outline-none ${fieldCls}`}
                  />
                  <button
                    type="button"
                    disabled={busy === "create-lic"}
                    onClick={() => void handleCreateLicense()}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${segActive}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ساخت کد</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
                {licenses.length === 0 ? (
                  <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                    هنوز کدی ساخته نشده است.
                  </div>
                ) : (
                  licenses.map((lic) => (
                    <div
                      key={lic.code}
                      className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardCls}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-mono font-bold ${textMain}`} dir="ltr">
                            {lic.code}
                          </span>
                          <span className={`text-[10.5px] ${textSub}`}>{productLabel(lic.productId)}</span>
                        </div>
                        <div className={`text-[10.5px] mt-0.5 ${textSub}`}>
                          {lic.usedByEmail
                            ? `استفاده‌شده توسط ${lic.usedByEmail} (${fmtDate(lic.usedAt)})`
                            : lic.revoked
                              ? "ابطال‌شده"
                              : lic.note || "آماده استفاده"}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(lic.code);
                            if (ok) {
                              setCopiedCode(lic.code);
                              onNotify("کد لایسنس کپی شد");
                              window.setTimeout(() => setCopiedCode(null), 1300);
                            }
                          }}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${btnSoft}`}
                        >
                          {copiedCode === lic.code ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {!lic.usedByEmail && !lic.revoked && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeLicense(lic.code)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* LIVE FAQS CRUD */}
          {section === "faqs" && (
            <div className="space-y-3">
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className={`text-xs font-semibold ${textMain}`}>
                  افزودن سوال متداول جدید (انتشار لحظه‌ای بدون آپدیت برنامه)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px] gap-2">
                  <input
                    type="text"
                    value={faqCategory}
                    onChange={(e) => setFaqCategory(e.target.value)}
                    placeholder="دسته‌بندی (مثلاً: بسته‌ها و زمان، پرداخت، امنیت)"
                    className={`rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                  />
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={faqOrder}
                    onChange={(e) => setFaqOrder(e.target.value)}
                    placeholder="ترتیب"
                    className={`rounded-xl border px-3 py-1.5 text-xs font-mono outline-none ${fieldCls}`}
                  />
                </div>
                <input
                  type="text"
                  value={faqQuestion}
                  onChange={(e) => setFaqQuestion(e.target.value)}
                  placeholder="متن سوال..."
                  className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${fieldCls}`}
                />
                <textarea
                  rows={2}
                  value={faqAnswer}
                  onChange={(e) => setFaqAnswer(e.target.value)}
                  placeholder="پاسخ دقیق و کوتاه..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none resize-y ${fieldCls}`}
                />
                <button
                  type="button"
                  disabled={busy === "add-faq" || !faqQuestion.trim() || !faqAnswer.trim()}
                  onClick={() => void handleAddFaq()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${segActive}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>انتشار فوری سوال</span>
                </button>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pl-1">
                {faqs.map((item) => (
                  <div key={item.id} className={`rounded-2xl border p-3 space-y-2 ${cardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <input
                          type="text"
                          value={item.category}
                          onChange={(e) =>
                            setFaqs((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, category: e.target.value } : x)),
                            )
                          }
                          className={`w-36 rounded-lg border px-2 py-1 text-[10.5px] outline-none ${fieldCls}`}
                        />
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={item.sortOrder}
                          onChange={(e) =>
                            setFaqs((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, sortOrder: Number(e.target.value) || 0 } : x,
                              ),
                            )
                          }
                          className={`w-16 rounded-lg border px-2 py-1 text-[10.5px] font-mono outline-none ${fieldCls}`}
                          title="ترتیب نمایش"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setFaqs((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, active: !x.active } : x)),
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium cursor-pointer ${
                            item.active
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-zinc-500/20 text-zinc-400"
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{item.active ? "فعال" : "مخفی"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void handleSaveFaq(item)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer ${segActive}`}
                        >
                          <Save className="h-3 w-3" />
                          <span>ذخیره</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void handleDeleteFaq(item.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          aria-label="حذف سوال"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={item.question}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, question: e.target.value } : x)),
                        )
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${fieldCls}`}
                    />
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, answer: e.target.value } : x)),
                        )
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-[11px] outline-none resize-y ${fieldCls}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PAYMENTS & CARD-TO-CARD RECEIPTS */}
          {section === "payments" && (
            <div className="space-y-4">
              {/* Bank transfer configuration */}
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Landmark className={`h-4 w-4 ${textMain}`} />
                    <span className={`text-xs font-bold ${textMain}`}>تنظیمات حساب کارت‌به‌کارت</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBankCfg((prev) => ({ ...prev, enabled: !prev.enabled }))}
                    className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer ${
                      bankCfg.enabled
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-white/[0.08] text-zinc-400"
                    }`}
                  >
                    {bankCfg.enabled ? "درگاه رسید: فعال" : "درگاه رسید: خاموش"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={bankCfg.bankName}
                    onChange={(e) => setBankCfg((p) => ({ ...p, bankName: e.target.value }))}
                    placeholder="نام بانک (مثلاً: سامان / ملت)"
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    value={bankCfg.accountHolder}
                    onChange={(e) => setBankCfg((p) => ({ ...p, accountHolder: e.target.value }))}
                    placeholder="نام صاحب حساب"
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={bankCfg.cardNumber}
                    onChange={(e) =>
                      setBankCfg((p) => ({
                        ...p,
                        cardNumber: e.target.value.replace(/[^0-9]/g, "").slice(0, 16),
                      }))
                    }
                    placeholder="شماره کارت ۱۶ رقمی (بدون فاصله)"
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-mono outline-none ${fieldCls}`}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={bankCfg.iban}
                    onChange={(e) => setBankCfg((p) => ({ ...p, iban: e.target.value.toUpperCase().slice(0, 26) }))}
                    placeholder="شماره شبا (اختیاری: IR...)"
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-mono outline-none ${fieldCls}`}
                  />
                </div>
                <textarea
                  rows={2}
                  value={bankCfg.instructions}
                  onChange={(e) => setBankCfg((p) => ({ ...p, instructions: e.target.value }))}
                  placeholder="توضیحات راهنما برای کاربران..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-[11px] outline-none resize-none ${fieldCls}`}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy === "bank-config"}
                    onClick={() => void handleSaveBankConfig()}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${segActive}`}
                  >
                    {busy === "bank-config" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    <span>ذخیره اطلاعات کارت</span>
                  </button>
                </div>
              </div>

              {/* Submitted receipts approval queue */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className={`h-4 w-4 ${textMain}`} />
                    <span className={`text-xs font-bold ${textMain}`}>
                      رسیدهای کارت‌به‌کارت کاربران ({fmtNum(receipts.length)})
                    </span>
                  </div>
                  <div className={`inline-flex items-center gap-1 rounded-lg p-0.5 ${segTrack}`}>
                    {(
                      [
                        { id: "pending", label: "در انتظار" },
                        { id: "all", label: "همه" },
                        { id: "approved", label: "تأیید شده" },
                        { id: "rejected", label: "رد شده" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setReceiptFilter(f.id)}
                        className={`rounded-md px-2 py-1 text-[10.5px] font-medium cursor-pointer ${
                          receiptFilter === f.id ? segActive : segIdle
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {previewReceiptId && (
                  <div className={`rounded-2xl border p-3 space-y-2 ${cardCls}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-semibold ${textMain}`}>پیش‌نمایش خصوصی تصویر رسید ({previewReceiptId})</span>
                      <button
                        type="button"
                        onClick={closeReceiptPreview}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-lg cursor-pointer ${btnSoft}`}
                        aria-label="بستن پیش‌نمایش"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {previewLoading ? (
                      <div className="py-6 flex justify-center">
                        <Loader2 className={`h-5 w-5 animate-spin ${textSub}`} />
                      </div>
                    ) : previewBlobUrl ? (
                      <img
                        src={previewBlobUrl}
                        alt="تصویر رسید پرداخت"
                        className="max-h-72 w-auto mx-auto rounded-xl border border-white/10 object-contain"
                      />
                    ) : null}
                  </div>
                )}

                {(() => {
                  const filtered =
                    receiptFilter === "all"
                      ? receipts
                      : receipts.filter((r) => r.status === receiptFilter);
                  if (filtered.length === 0) {
                    return (
                      <div className={`rounded-2xl border p-5 text-center text-xs ${cardCls} ${textSub}`}>
                        رسیدی در این وضعیت وجود ندارد.
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                      {filtered.map((r) => (
                        <div key={r.id} className={`rounded-2xl border p-3 space-y-2 ${cardCls}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className={`text-xs font-bold ${textMain}`}>
                                {r.productTitle} (+{fmtNum(r.minutesAmount)} دقیقه) · {fmtToman(r.amountToman)}
                                {r.couponCode ? ` · کد ${r.couponCode}` : ""}
                              </div>
                              <div className={`text-[10.5px] font-mono ${textSub}`} dir="ltr">
                                {r.email || r.uid} · Tracking: {r.trackingCode}
                                {r.senderCardLast4 ? ` · Card: ****${r.senderCardLast4}` : ""}
                              </div>
                              {r.userNote && (
                                <div className={`text-[10.5px] ${textSub}`}>یادداشت کاربر: {r.userNote}</div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {r.hasImage && (
                                <button
                                  type="button"
                                  onClick={() => void openReceiptPreview(r.id)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium cursor-pointer ${btnSoft}`}
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>مشاهده رسید</span>
                                </button>
                              )}
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                  r.status === "approved"
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : r.status === "rejected"
                                      ? "bg-rose-500/15 text-rose-400"
                                      : "bg-amber-500/15 text-amber-400"
                                }`}
                              >
                                {r.status === "approved"
                                  ? "تأیید شده"
                                  : r.status === "rejected"
                                    ? "رد شده"
                                    : "در انتظار"}
                              </span>
                            </div>
                          </div>

                          {r.status === "pending" ? (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={receiptNotes[r.id] || ""}
                                onChange={(e) =>
                                  setReceiptNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                                }
                                placeholder="پیام اختیاری برای کاربر (یا دلیل رد)..."
                                className={`flex-1 min-w-[160px] rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${fieldCls}`}
                              />
                              <button
                                type="button"
                                disabled={busy === `rcp:${r.id}`}
                                onClick={() => void handleReviewReceipt(r.id, "approve")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {busy === `rcp:${r.id}` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                <span>تأیید و شارژ خودکار</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy === `rcp:${r.id}`}
                                onClick={() => void handleReviewReceipt(r.id, "reject")}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <X className="h-3 w-3" />
                                <span>رد کردن</span>
                              </button>
                            </div>
                          ) : (
                            <div className={`text-[10.5px] ${textSub}`}>
                              بررسی توسط {r.reviewedBy || "مدیریت"}
                              {r.reviewedAt ? ` · ${fmtDate(r.reviewedAt)}` : ""}
                              {r.adminNote ? ` · ${r.adminNote}` : ""}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Zarinpal online transactions */}
              <div className="space-y-2 pt-2">
                <div className={`text-xs font-bold ${textMain}`}>تراکنش‌های آنلاین زرین‌پال</div>
                <div className="space-y-2 max-h-56 overflow-y-auto pl-1">
                  {payments.length === 0 ? (
                    <div className={`rounded-2xl border p-5 text-center text-xs ${cardCls} ${textSub}`}>
                      هنوز تراکنش زرین‌پال ثبت نشده است.
                    </div>
                  ) : (
                    payments.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardCls}`}
                      >
                        <div className="min-w-0">
                          <div className={`text-xs font-semibold ${textMain}`}>
                            {p.productTitle || productLabel(p.productId)}
                            {p.minutesAmount ? ` (+${fmtNum(p.minutesAmount)} دقیقه)` : ""} · {fmtToman(p.amountToman)}
                            {p.couponCode ? ` · کد ${p.couponCode}` : ""}
                          </div>
                          <div className={`text-[10.5px] font-mono mt-0.5 ${textSub}`} dir="ltr">
                            {p.email || "—"} · {p.refId ? `Ref: ${p.refId}` : p.authority.slice(0, 14)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[10.5px]">
                          {p.sandbox && <span className="text-amber-400">تست</span>}
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              p.status === "paid"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : p.status === "failed" || p.status === "expired"
                                  ? "bg-rose-500/15 text-rose-400"
                                  : "bg-white/[0.08] text-zinc-400"
                            }`}
                          >
                            {p.status === "paid"
                              ? "موفق"
                              : p.status === "expired"
                                ? "منقضی"
                                : p.status === "failed"
                                  ? "ناموفق"
                                  : p.status === "verifying"
                                    ? "در حال بررسی"
                                    : "در انتظار"}
                          </span>
                          <span className={textSub}>{fmtDate(p.createdAt)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECURITY AUDIT LOG */}
          {section === "audit" && (
            <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
              {auditEvents.length === 0 ? (
                <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                  هنوز رویداد امنیتی ثبت نشده است.
                </div>
              ) : (
                auditEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardCls}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className={`text-xs font-medium ${textMain}`}>{ev.summary}</div>
                      <div className={`text-[10.5px] font-mono ${textSub}`} dir="ltr">
                        {ev.actor} · {ev.kind}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[10.5px]">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          ev.severity === "critical"
                            ? "bg-rose-500/20 text-rose-400"
                            : ev.severity === "warn"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-white/[0.08] text-zinc-400"
                        }`}
                      >
                        {ev.severity === "critical" ? "بحرانی" : ev.severity === "warn" ? "هشدار" : "ثبت"}
                      </span>
                      <span className={textSub}>{fmtDate(ev.ts)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
