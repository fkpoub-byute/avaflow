import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  Check,
  Cloud,
  CloudUpload,
  CreditCard,
  Edit3,
  KeyRound,
  Loader2,
  LogOut,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Zap,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { formatDurationFa, formatFaNumber, formatToman } from "../../utils/timeFormat";
import type { AppearanceConfig } from "../../types/app";

interface UserPaymentReceipt {
  id: string;
  productId: string;
  productTitle?: string;
  minutesAmount?: number;
  amountToman: number;
  discountToman?: number;
  couponCode?: string | null;
  status: "pending" | "verifying" | "paid" | "failed" | "expired";
  sandbox: boolean;
  refId: string | null;
  maskedAuthority: string;
  createdAt: string;
}

interface AccountNotification {
  id: string;
  title: string;
  message: string;
  kind: "credit_grant" | "credit_revoked" | "info";
  read: boolean;
  createdAt: string;
}

function formatReceiptTitle(p: UserPaymentReceipt): string {
  if (p.productTitle && p.productTitle !== p.productId) {
    return p.minutesAmount ? `${p.productTitle} (${formatFaNumber(p.minutesAmount)} دقیقه)` : p.productTitle;
  }
  if (typeof p.minutesAmount === "number" && p.minutesAmount > 0) {
    return `بسته ${formatFaNumber(p.minutesAmount)} دقیقه`;
  }
  return p.productId;
}

interface AccountTabProps {
  appearance: AppearanceConfig;
  onSyncNow: () => Promise<void>;
  onOpenPricing: () => void;
  onOpenAdmin: () => void;
  onNotify: (msg: string) => void;
  isLightSurface?: boolean;
}

const KIND_LABELS: Record<"stt" | "transform" | "tts", string> = {
  stt: "تبدیل صوت به متن",
  transform: "بازنویسی هوشمند",
  tts: "تبدیل متن به صوت",
};

function formatClockTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}

export function AccountTab({
  onSyncNow,
  onOpenPricing,
  onOpenAdmin,
  onNotify,
  isLightSurface = false,
}: AccountTabProps) {
  const {
    user,
    profile,
    authReady,
    isSigningIn,
    syncStatus,
    lastSyncedAt,
    serverQuota,
    usageLogs,
    authError,
    signInWithGoogle,
    signOutUser,
    updateDisplayName,
    refreshQuota,
    redeemLicenseCode,
    loadUsageLogs,
    migrateLocalDataToCloud,
    deleteAccountCloudData,
    getIdToken,
  } = useAuth();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [licenseCode, setLicenseCode] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmWipeLocal, setConfirmWipeLocal] = useState(false);
  const [receipts, setReceipts] = useState<UserPaymentReceipt[]>([]);
  const [notifications, setNotifications] = useState<AccountNotification[]>([]);

  useEffect(() => {
    if (!user) {
      setReceipts([]);
      setNotifications([]);
      return;
    }
    let cancelled = false;
    getIdToken()
      .then((token) => {
        if (!token || cancelled) return null;
        return Promise.all([
          fetch("/api/payments/history", {
            headers: { Authorization: `Bearer ${token}` },
          }).then((r) => (r.ok ? r.json() : null)),
          fetch("/api/account/notifications", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }).then((r) => (r.ok ? r.json() : null)),
        ]);
      })
      .then((result) => {
        if (cancelled || !result) return;
        const [payData, notifData] = result;
        if (Array.isArray(payData?.payments)) {
          setReceipts(payData.payments);
        }
        if (Array.isArray(notifData?.notifications)) {
          setNotifications(notifData.notifications);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, getIdToken, serverQuota?.secondsBalance]);

  const handleMarkNotificationRead = async (id?: string) => {
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch("/api/account/notifications/read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(id ? { id } : {}),
      });
      if (!res.ok) return;
      setNotifications((prev) =>
        prev.map((n) => (!id || n.id === id ? { ...n, read: true } : n)),
      );
    } catch {
      // ignore transient error
    }
  };

  const textMain = isLightSurface ? "text-zinc-900" : "text-zinc-100";
  const textSub = isLightSurface ? "text-zinc-600" : "text-zinc-400";
  const borderLine = isLightSurface ? "border-zinc-900/[0.1]" : "border-white/[0.08]";
  const cardCls = isLightSurface
    ? "bg-white/70 border-zinc-900/[0.1]"
    : "bg-white/[0.03] border-white/[0.08]";
  const btnPrimary = isLightSurface
    ? "bg-zinc-900 text-white hover:bg-zinc-800"
    : "bg-zinc-100 text-zinc-950 hover:bg-white";
  const btnSoft = isLightSurface
    ? "bg-zinc-900/[0.06] text-zinc-800 hover:bg-zinc-900/[0.12]"
    : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]";
  const fieldCls = isLightSurface
    ? "bg-white border-zinc-900/[0.14] text-zinc-900 focus:border-zinc-900/40"
    : "bg-white/[0.04] border-white/[0.12] text-zinc-100 focus:border-white/35";

  const handleSignIn = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onNotify("خوش آمدید! حساب کاربری شما متصل شد");
    }
  };

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setBusyAction("name");
    try {
      const ok = await updateDisplayName(trimmed);
      if (ok) {
        setEditingName(false);
        onNotify("نام نمایشی به‌روزرسانی شد");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSync = async () => {
    setBusyAction("sync");
    try {
      await Promise.all([onSyncNow(), refreshQuota(), loadUsageLogs()]);
      onNotify("داده‌ها و موجودی اعتبار ابری همگام‌سازی شدند");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMigrate = async () => {
    setBusyAction("migrate");
    try {
      const res = await migrateLocalDataToCloud();
      if (res.snippets === 0 && res.vocab === 0) {
        onNotify("داده لوکال جدیدی برای انتقال پیدا نشد");
      } else {
        onNotify(`${res.snippets} عبارت و ${res.vocab} قاعده واژه‌نامه به حساب ابری منتقل شد`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCloud = async () => {
    setBusyAction("delete");
    try {
      const ok = await deleteAccountCloudData();
      if (ok) {
        setConfirmDelete(false);
        onNotify("تمام داده‌های ابری حساب حذف و از حساب خارج شدید");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleWipeLocalSecrets = async () => {
    setBusyAction("wipeLocal");
    try {
      await window.avaflowDesktop?.clearSecrets?.().catch(() => {});
      window.localStorage.removeItem("ava_history_v1");
      const rawEngine = window.localStorage.getItem("ava_engine_v1");
      if (rawEngine) {
        try {
          const parsed = JSON.parse(rawEngine) as Record<string, unknown>;
          parsed.customBearerToken = "";
          parsed.ttsToken = "";
          window.localStorage.setItem("ava_engine_v1", JSON.stringify(parsed));
        } catch {
          window.localStorage.removeItem("ava_engine_v1");
        }
      }
      setConfirmWipeLocal(false);
      onNotify("کلیدهای API و تاریخچه محلی این دستگاه با موفقیت پاک شدند");
    } finally {
      setBusyAction(null);
    }
  };

  if (!authReady) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className={`h-5 w-5 animate-spin ${textSub}`} />
        <p className={`text-xs ${textSub}`}>در حال بررسی وضعیت حساب کاربری...</p>
      </div>
    );
  }

  // ===== SIGNED OUT VIEW =====
  if (!user) {
    return (
      <div className="space-y-4">
        <div className={`rounded-2xl border p-5 text-center space-y-4 ${cardCls}`}>
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${borderLine} ${
              isLightSurface ? "bg-zinc-900/[0.04]" : "bg-white/[0.05]"
            }`}
          >
            <UserCheck className={`h-5 w-5 ${textMain}`} />
          </div>

          <div className="space-y-1.5 max-w-sm mx-auto">
            <h3 className={`text-base font-bold ${textMain}`}>ورود به حساب کاربری آوا فلو</h3>
            <p className={`text-xs leading-relaxed ${textSub}`}>
              برای دریافت ۱۵ دقیقه هدیه شروع، خرید بسته‌های زمانی دائمی (بدون انقضا) و همگام‌سازی واژه‌نامه و تنظیمات ظاهر بین دستگاه‌ها، با حساب گوگل وارد شوید.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleSignIn}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${btnPrimary}`}
          >
            {isSigningIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{isSigningIn ? "در حال اتصال به گوگل..." : "ورود / ثبت‌نام با Google"}</span>
          </button>

          <p className={`text-[11px] ${textSub}`}>
            برای استفاده از مدل لوکال آفلاین روی ویندوز نیازی به ورود نیست.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            {
              icon: Cloud,
              title: "همگام‌سازی ابری",
              desc: "عبارات آماده، واژه‌نامه شخصی و تنظیمات ظاهر کپسول همیشه همراه شماست.",
            },
            {
              icon: Activity,
              title: "زمان دائمی و منصفانه",
              desc: "۱۵ دقیقه هدیه شروع؛ محاسبه دقیق بر اساس ثانیه واقعی صوت، بدون اشتراک ماهانه و انقضا.",
            },
            {
              icon: ShieldCheck,
              title: "حریم خصوصی اختصاصی",
              desc: "هر کاربر فقط به داده‌های خودش دسترسی دارد و هر زمان بخواهد می‌تواند آن‌ها را پاک کند.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className={`rounded-2xl border p-3.5 space-y-1.5 ${cardCls}`}>
                <Icon className={`h-4 w-4 ${textMain}`} />
                <div className={`text-xs font-semibold ${textMain}`}>{item.title}</div>
                <p className={`text-[11px] leading-relaxed ${textSub}`}>{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ===== SIGNED IN VIEW =====
  const secondsBalance = serverQuota?.secondsBalance ?? 0;
  const totalSecondsUsed = serverQuota?.totalSecondsUsed ?? 0;
  const usageSecondsByKind = serverQuota?.usageSecondsByKind ?? { stt: 0, transform: 0, tts: 0 };
  const totalSpentToman = serverQuota?.totalSpentToman ?? 0;
  const displayName = profile?.displayName || user.displayName || "کاربر آوا فلو";
  const avatarSrc = profile?.photoURL || user.photoURL || "";

  return (
    <div className="space-y-4">
      {/* Profile Header Card */}
      <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
        <div className="flex items-center gap-3 min-w-0">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-2xl object-cover border border-white/10 shrink-0"
            />
          ) : (
            <div
              className={`h-11 w-11 rounded-2xl flex items-center justify-center text-sm font-bold shrink-0 ${btnPrimary}`}
            >
              {displayName.slice(0, 1)}
            </div>
          )}

          <div className="min-w-0 space-y-0.5">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleSaveName();
                    if (e.key === "Escape") setEditingName(false);
                  }}
                  maxLength={100}
                  className={`rounded-lg border px-2.5 py-1 text-xs outline-none ${fieldCls}`}
                />
                <button
                  type="button"
                  disabled={busyAction === "name"}
                  onClick={() => void handleSaveName()}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${btnPrimary}`}
                  aria-label="ذخیره نام"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className={`text-sm font-bold truncate ${textMain}`}>{displayName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(displayName);
                    setEditingName(true);
                  }}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md cursor-pointer ${btnSoft}`}
                  aria-label="ویرایش نام"
                >
                  <Edit3 className="h-3 w-3" />
                </button>
              </div>
            )}

            <div className={`text-[11px] truncate font-mono ${textSub}`} dir="ltr">
              {profile?.email || user.email}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums ${
              secondsBalance > 0
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
            }`}
          >
            {formatDurationFa(secondsBalance, true)}
          </span>

          <button
            type="button"
            onClick={onOpenPricing}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${btnPrimary}`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>شارژ زمان</span>
          </button>

          {serverQuota?.isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>مدیریت</span>
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              await signOutUser();
              onNotify("از حساب کاربری خارج شدید");
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${btnSoft}`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {/* Account Notifications (manual grants, revocations, admin messages) */}
      {notifications.length > 0 && (() => {
        const unreadCount = notifications.filter((n) => !n.read).length;
        return (
          <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-semibold flex items-center gap-1.5 ${textMain}`}>
                <Bell className={`h-3.5 w-3.5 ${unreadCount > 0 ? "text-emerald-400" : textSub}`} />
                <span>اعلان‌های حساب</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    {formatFaNumber(unreadCount)} جدید
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkNotificationRead()}
                  className={`rounded-lg px-2.5 py-1 text-[10.5px] font-medium cursor-pointer ${btnSoft}`}
                >
                  همه خوانده شد
                </button>
              )}
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pl-1">
              {notifications.map((n) => {
                const isGrant = n.kind === "credit_grant";
                const isRevoked = n.kind === "credit_revoked";
                const toneCls = isGrant
                  ? n.read
                    ? borderLine
                    : "border-emerald-500/35 bg-emerald-500/[0.08]"
                  : isRevoked
                    ? n.read
                      ? borderLine
                      : "border-amber-500/35 bg-amber-500/[0.08]"
                    : n.read
                      ? borderLine
                      : "border-sky-500/35 bg-sky-500/[0.08]";
                return (
                  <div
                    key={n.id}
                    className={`rounded-xl border px-3 py-2 flex flex-wrap items-start justify-between gap-2 ${toneCls}`}
                  >
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className={`text-xs font-semibold ${textMain}`}>{n.title}</div>
                      <p className={`text-[11px] leading-relaxed ${textSub}`}>{n.message}</p>
                      <div className={`text-[10px] tabular-nums ${textSub}`}>
                        {formatClockTime(Date.parse(n.createdAt) || Date.now())}
                      </div>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void handleMarkNotificationRead(n.id)}
                        className={`rounded-lg px-2 py-1 text-[10px] font-medium cursor-pointer shrink-0 ${btnSoft}`}
                      >
                        خوانده شد
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Time Balance + Quick License Redeem */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${cardCls}`}>
          <div className="space-y-0.5">
            <div className={`text-[11px] flex items-center gap-1.5 ${textSub}`}>
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              <span>موجودی زمان ابری (دائمی)</span>
            </div>
            <div className={`text-lg font-bold tabular-nums ${textMain}`}>
              {formatDurationFa(secondsBalance)}
            </div>
            <div className={`text-[10.5px] ${textSub}`}>
              بدون تاریخ انقضا؛ محاسبه منصفانه بر اساس ثانیه واقعی
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPricing}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0 ${btnSoft}`}
          >
            خرید زمان
          </button>
        </div>

        <div className={`rounded-2xl border p-3.5 space-y-2 ${cardCls}`}>
          <div className={`text-[11px] flex items-center gap-1.5 ${textSub}`}>
            <KeyRound className="h-3.5 w-3.5" />
            <span>فعال‌سازی کد لایسنس یا هدیه</span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={licenseCode}
              onChange={(e) => setLicenseCode(e.target.value.toUpperCase())}
              placeholder="AVA-XXXX-XXXX-XXXX"
              className={`flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono outline-none ${fieldCls}`}
            />
            <button
              type="button"
              disabled={busyAction === "license" || !licenseCode.trim()}
              onClick={async () => {
                setBusyAction("license");
                try {
                  const res = await redeemLicenseCode(licenseCode);
                  if (res.ok) {
                    setLicenseCode("");
                    onNotify(`«${res.productTitle}» روی حساب شما فعال شد`);
                  } else {
                    onNotify(res.error);
                  }
                } finally {
                  setBusyAction(null);
                }
              }}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0 ${btnPrimary}`}
            >
              اعمال
            </button>
          </div>
        </div>
      </div>

      {/* Cloud Time Usage Breakdown */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className={`text-xs font-semibold ${textMain}`}>آمار مصرف زمان ابری</div>
            <div className={`text-[11px] mt-0.5 ${textSub}`}>
              شامل تبدیل صوت ابری، بازنویسی هوشمند و تبدیل متن به صوت
            </div>
          </div>
          <div className={`text-xs font-semibold tabular-nums ${textMain}`}>
            مصرف کل: {formatDurationFa(totalSecondsUsed)}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: "دیکته ابری", value: formatDurationFa(usageSecondsByKind.stt, true) },
            { label: "بازنویسی هوشمند", value: formatDurationFa(usageSecondsByKind.transform, true) },
            { label: "متن به صوت", value: formatDurationFa(usageSecondsByKind.tts, true) },
            { label: "مجموع پرداختی", value: formatToman(totalSpentToman) },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-xl border px-3 py-2 ${borderLine}`}>
              <div className={`text-[10.5px] ${textSub}`}>{stat.label}</div>
              <div className={`text-xs font-bold tabular-nums mt-0.5 ${textMain}`}>{stat.value}</div>
            </div>
          ))}
        </div>

        <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${textSub}`}>
          <span>استفاده از مدل‌های لوکال آفلاین روی ویندوز همیشه رایگان و بدون کسر زمان است.</span>
          <span>
            وضعیت همگام‌سازی:{" "}
            <strong className={textMain}>
              {syncStatus === "syncing"
                ? "در حال همگام‌سازی..."
                : syncStatus === "error"
                  ? "نیاز به بررسی"
                  : "متصل"}
            </strong>
            {lastSyncedAt ? ` · ${formatClockTime(lastSyncedAt)}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={busyAction === "sync"}
            onClick={() => void handleSync()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 ${btnSoft}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busyAction === "sync" ? "animate-spin" : ""}`} />
            <span>همگام‌سازی فوری</span>
          </button>

          <button
            type="button"
            disabled={busyAction === "migrate"}
            onClick={() => void handleMigrate()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 ${btnSoft}`}
          >
            <CloudUpload className="h-3.5 w-3.5" />
            <span>
              {busyAction === "migrate" ? "در حال انتقال..." : "انتقال عبارات و واژه‌نامه لوکال"}
            </span>
          </button>
        </div>
      </div>

      {/* Recent Cloud Usage Logs */}
      <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <div className={`text-xs font-semibold ${textMain}`}>گزارش اخیر مصرف ابری</div>
          <span className={`text-[11px] font-mono ${textSub}`}>{usageLogs.length} مورد</span>
        </div>

        {usageLogs.length === 0 ? (
          <p className={`text-[11px] py-3 text-center ${textSub}`}>
            هنوز درخواست ابری با این حساب ثبت نشده است.
          </p>
        ) : (
          <div className={`divide-y ${borderLine} max-h-44 overflow-y-auto pl-1`}>
            {usageLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 py-2 text-[11px]"
              >
                <div className="min-w-0">
                  <span className={`font-medium ${textMain}`}>{KIND_LABELS[log.kind]}</span>
                  <span className={`mx-1.5 ${textSub}`}>·</span>
                  <span className={`font-mono ${textSub}`} dir="ltr">
                    {log.model}
                  </span>
                </div>
                <div className={`flex items-center gap-2 shrink-0 tabular-nums ${textSub}`}>
                  {log.durationSec > 0 && <span>{Math.round(log.durationSec)} ثانیه</span>}
                  {log.totalTokens > 0 && <span>{log.totalTokens} توکن</span>}
                  <span>{formatClockTime(log.createdAtMs)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Receipts History */}
      {receipts.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <div className={`text-xs font-semibold flex items-center gap-1.5 ${textMain}`}>
              <Receipt className="h-3.5 w-3.5" />
              <span>رسید پرداخت‌ها</span>
            </div>
            <span className={`text-[11px] font-mono ${textSub}`}>{receipts.length} مورد</span>
          </div>
          <div className={`divide-y ${borderLine} max-h-40 overflow-y-auto pl-1`}>
            {receipts.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-[11px]"
              >
                <div className="min-w-0">
                  <span className={`font-medium ${textMain}`}>{formatReceiptTitle(p)}</span>
                  <span className={`mx-1.5 ${textSub}`}>·</span>
                  <span className={`tabular-nums ${textSub}`}>
                    {new Intl.NumberFormat("fa-IR").format(p.amountToman)} تومان
                  </span>
                  {p.couponCode && (
                    <span className="mr-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-mono text-emerald-400" dir="ltr">
                      {p.couponCode}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
                          : "در انتظار"}
                  </span>
                  <span className={`font-mono text-[10px] ${textSub}`} dir="ltr">
                    {p.refId ? `#${p.refId}` : p.maskedAuthority}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Privacy Zone: Wipe Local API Keys & History */}
      <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${borderLine}`}>
        <div className="space-y-0.5">
          <div className={`text-xs font-semibold ${textMain}`}>پاک‌سازی امن کلیدها و تاریخچه این دستگاه</div>
          <div className={`text-[11px] ${textSub}`}>
            کلیدهای API ذخیره‌شده و تاریخچه محلی مرورگر یا دسکتاپ پاک می‌شوند.
          </div>
        </div>

        {confirmWipeLocal ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmWipeLocal(false)}
              className={`rounded-xl px-3 py-1.5 text-xs cursor-pointer ${btnSoft}`}
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={busyAction === "wipeLocal"}
              onClick={() => void handleWipeLocalSecrets()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 cursor-pointer disabled:opacity-60"
            >
              <span>{busyAction === "wipeLocal" ? "در حال پاک‌سازی..." : "تأیید پاک‌سازی"}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmWipeLocal(true)}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${btnSoft}`}
          >
            پاک‌سازی محلی
          </button>
        )}
      </div>

      {/* Danger Zone: Inline Confirm Delete Cloud Data */}
      <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${borderLine}`}>
        <div className="space-y-0.5">
          <div className={`text-xs font-semibold ${textMain}`}>حذف داده‌های ابری حساب</div>
          <div className={`text-[11px] ${textSub}`}>
            پروفایل، عبارات آماده، واژه‌نامه و گزارش مصرف ابری شما پاک می‌شود.
          </div>
        </div>

        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className={`rounded-xl px-3 py-1.5 text-xs cursor-pointer ${btnSoft}`}
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={busyAction === "delete"}
              onClick={() => void handleDeleteCloud()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{busyAction === "delete" ? "در حال حذف..." : "تأیید حذف"}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/20 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>حذف داده‌های من</span>
          </button>
        )}
      </div>
    </div>
  );
}
