import crypto from "crypto";
import fs from "fs";
import path from "path";

export type ProductId = string;
export type UsageKind = "stt" | "transform" | "tts";
export type PackTier = "starter" | "plus" | "pro" | "studio";

export interface BillingProduct {
  id: ProductId;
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

export interface CouponRecord {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  maxUses: number | null; // null = unlimited
  usedCount: number;
  expiresAt: string | null; // ISO or null
  productId: string | null; // null = all packs
  note: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export const FREE_STARTER_SECONDS = 15 * 60; // 15 minutes free starter gift (permanent)
export const ESTIMATED_COST_PER_MIN_TOMAN = 180;
export const PENDING_PAYMENT_TTL_MS = 60 * 60 * 1000;
export const MIN_ZARINPAL_TOMAN = 1000;
export const MIN_CHARGE_SECONDS = 5;
export const MAX_SINGLE_CHARGE_SECONDS = 7200; // 2 hours max per single request
const MAX_SECONDS_BALANCE = 10_000 * 60; // 10,000 minutes cap
const MAX_MINUTES_PER_PACK = 50_000;

export const DEFAULT_BILLING_PRODUCTS: BillingProduct[] = [
  {
    id: "starter_60",
    kind: "time",
    tier: "starter",
    title: "بسته استارتر",
    subtitle: "شروع سریع برای یادداشت‌ها و پیام‌های روزمره",
    amountToman: 59_000,
    minutesAmount: 60,
    secondsAmount: 60 * 60,
    active: true,
    sortOrder: 1,
    features: [
      "۶۰ دقیقه (۱ ساعت) زمان ابری دائمی",
      "محاسبه عادلانه بر اساس ثانیه واقعی صوت",
      "بدون تاریخ انقضا و بدون اشتراک ماهانه",
      "تشخیص هوشمند فارسی، انگلیسی و اعداد",
    ],
  },
  {
    id: "plus_180",
    kind: "time",
    tier: "plus",
    title: "بسته پلاس",
    subtitle: "پرفروش‌ترین انتخاب برای کار و جلسات هفتگی",
    amountToman: 149_000,
    compareAtToman: 177_000,
    minutesAmount: 180,
    secondsAmount: 180 * 60,
    badge: "محبوب",
    active: true,
    sortOrder: 2,
    features: [
      "۱۸۰ دقیقه (۳ ساعت) زمان ابری دائمی",
      "۱۶٪ صرفه‌جویی نسبت به بسته استارتر",
      "مناسب جلسات، یادداشت‌برداری و تایپ مستمر",
      "قابل مصرف در دیکته، بازنویسی و TTS",
    ],
  },
  {
    id: "pro_480",
    kind: "time",
    tier: "pro",
    title: "بسته پرو",
    subtitle: "ایده‌آل برای فریلنسرها، دانشجویان و مصاحبه‌ها",
    amountToman: 349_000,
    compareAtToman: 472_000,
    minutesAmount: 480,
    secondsAmount: 480 * 60,
    badge: "به‌صرفه",
    active: true,
    sortOrder: 3,
    features: [
      "۴۸۰ دقیقه (۸ ساعت) زمان ابری دائمی",
      "۲۶٪ صرفه‌جویی در هزینه هر دقیقه",
      "بدون هیچ محدودیت روزانه یا تمدید خودکار",
      "بازگشت خودکار زمان در صورت خطای شبکه",
    ],
  },
  {
    id: "studio_1200",
    kind: "time",
    tier: "studio",
    title: "بسته استودیو",
    subtitle: "ویژه تولید محتوا، پادکست و تیم‌های پرمصرف",
    amountToman: 749_000,
    compareAtToman: 1_180_000,
    minutesAmount: 1200,
    secondsAmount: 1200 * 60,
    badge: "۳۷٪ تخفیف",
    active: true,
    sortOrder: 4,
    features: [
      "۱,۲۰۰ دقیقه (۲۰ ساعت) زمان ابری دائمی",
      "کمترین نرخ هر دقیقه برای پردازش طولانی",
      "بدون نیاز به کلید API شخصی",
      "همیشه آماده روی همه دستگاه‌های حساب شما",
    ],
  },
];

const LEGACY_DEFAULT_IDS = new Set([
  "credits_200",
  "credits_500",
  "credits_1000",
  "credits_2500",
  "pro_monthly",
  "pro_yearly",
]);

export interface UserUsageBreakdown {
  stt: number;
  transform: number;
  tts: number;
}

export interface UserBillingRecord {
  uid: string;
  email: string;
  secondsBalance: number;
  totalSecondsUsed: number;
  totalRequests: number;
  usageByKind: UserUsageBreakdown;
  usageSecondsByKind: UserUsageBreakdown;
  totalSpentToman: number;
  lastActiveAt: string;
  updatedAt: string;
}

export interface LicenseRecord {
  code: string;
  productId: ProductId;
  note: string;
  createdBy: string;
  createdAt: string;
  usedByUid: string | null;
  usedByEmail: string | null;
  usedAt: string | null;
  revoked: boolean;
}

export type PaymentStatus = "pending" | "verifying" | "paid" | "failed" | "expired";

export interface PaymentRecord {
  id: string;
  authority: string;
  uid: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  minutesAmount: number;
  secondsAmount: number;
  originalAmountToman: number;
  discountToman: number;
  couponCode: string | null;
  amountToman: number;
  gateway: "zarinpal";
  sandbox: boolean;
  status: PaymentStatus;
  refId: string | null;
  createdAt: string;
  verifiedAt: string | null;
  note?: string;
}

export type SecurityEventKind =
  | "payment_requested"
  | "payment_verified"
  | "payment_failed"
  | "payment_rejected"
  | "receipt_submitted"
  | "receipt_approved"
  | "receipt_rejected"
  | "bank_config_updated"
  | "license_created"
  | "license_redeemed"
  | "license_revoked"
  | "license_bruteforce_block"
  | "coupon_created"
  | "coupon_updated"
  | "coupon_deleted"
  | "product_updated"
  | "admin_user_update"
  | "grant_revoked"
  | "faq_updated"
  | "auth_denied"
  | "ssrf_blocked";

export interface BankTransferConfig {
  enabled: boolean;
  bankName: string;
  accountHolder: string;
  cardNumber: string;
  iban: string;
  instructions: string;
  updatedAt: string;
}

export type PaymentReceiptStatus = "pending" | "approved" | "rejected";

export interface PaymentReceiptRecord {
  id: string;
  uid: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  minutesAmount: number;
  secondsAmount: number;
  originalAmountToman: number;
  discountToman: number;
  couponCode: string | null;
  amountToman: number;
  trackingCode: string;
  senderCardLast4: string;
  userNote: string;
  hasImage: boolean;
  imageMime: "image/jpeg" | "image/png" | "image/webp" | null;
  imageFilename: string | null;
  status: PaymentReceiptStatus;
  adminNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  active: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface CreditGrantRecord {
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
  revokedBy: string | null;
}

export interface UserNotification {
  id: string;
  uid: string;
  title: string;
  message: string;
  kind: "credit_grant" | "credit_revoked" | "receipt_approved" | "receipt_rejected" | "info";
  grantId?: string;
  read: boolean;
  createdAt: string;
}

export interface SecurityAuditEntry {
  id: string;
  ts: string;
  kind: SecurityEventKind;
  severity: "info" | "warn" | "critical";
  actor: string;
  summary: string;
}

export interface QuotaReservation {
  uid: string;
  kind: UsageKind;
  seconds: number;
}

interface BillingStoreFile {
  version: 4;
  products: BillingProduct[];
  coupons: Record<string, CouponRecord>;
  users: Record<string, UserBillingRecord>;
  licenses: Record<string, LicenseRecord>;
  payments: PaymentRecord[];
  bankTransferConfig: BankTransferConfig;
  receipts: PaymentReceiptRecord[];
  faqs: FaqItem[];
  creditGrants: CreditGrantRecord[];
  notifications: UserNotification[];
  auditLog: SecurityAuditEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const RECEIPTS_DIR = path.resolve(DATA_DIR, "receipts");
const STORE_PATH = path.join(DATA_DIR, "billing-store.json");
const MAX_PAYMENTS = 1000;
const MAX_RECEIPTS = 1000;
const MAX_RECEIPT_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_PENDING_RECEIPTS_PER_USER = 5;
const MAX_AUDIT_LOGS = 500;
const MAX_GRANTS = 500;
const MAX_NOTIFICATIONS = 1000;
const MAX_FAQS = 100;
const RECEIPT_ID_REGEX = /^rcp-[0-9]{10,16}-[a-f0-9]{8}$/;
const LICENSE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LICENSE_REGEX = /^AVA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const PRODUCT_ID_REGEX = /^[a-z0-9][a-z0-9_-]{2,40}$/;
const COUPON_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{2,24}$/;
const FAQ_ID_REGEX = /^[a-z0-9][a-z0-9_-]{2,50}$/;

function createDefaultBankTransferConfig(): BankTransferConfig {
  return {
    enabled: true,
    bankName: "",
    accountHolder: "",
    cardNumber: "",
    iban: "",
    instructions:
      "پس از واریز مبلغ دقیق بسته به شماره کارت بالا، کد پیگیری و تصویر رسید را ارسال کنید. پس از بررسی و تأیید مدیریت، زمان خریداری‌شده به‌صورت خودکار به حساب شما اضافه می‌شود.",
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeBankTransferConfig(raw: unknown): BankTransferConfig {
  const base = createDefaultBankTransferConfig();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const o = raw as Record<string, unknown>;
  const cardDigits = String(o.cardNumber || "").replace(/[^0-9]/g, "").slice(0, 16);
  const ibanRaw = String(o.iban || "").replace(/\s+/g, "").toUpperCase();
  const ibanClean = ibanRaw
    ? (ibanRaw.startsWith("IR") ? ibanRaw : `IR${ibanRaw}`).replace(/[^A-Z0-9]/g, "").slice(0, 26)
    : "";
  return {
    enabled: o.enabled !== false,
    bankName: String(o.bankName || "").trim().slice(0, 60),
    accountHolder: String(o.accountHolder || "").trim().slice(0, 80),
    cardNumber: cardDigits,
    iban: ibanClean,
    instructions: String(o.instructions ?? base.instructions).trim().slice(0, 420),
    updatedAt: typeof o.updatedAt === "string" && o.updatedAt ? o.updatedAt : base.updatedAt,
  };
}

export const DEFAULT_FAQS: Omit<FaqItem, "updatedAt">[] = [
  {
    id: "permanent_no_expiry",
    category: "بسته‌ها و زمان",
    question: "آیا زمان خریداری‌شده تاریخ انقضا دارد یا ماهانه صفر می‌شود؟",
    answer:
      "خیر. تمام بسته‌های زمانی آوا فلو کاملاً دائمی هستند. هیچ اشتراک ماهانه، هفتگی یا تمدید خودکاری وجود ندارد؛ اگر ۶۰ دقیقه بخرید و فقط ۱۰ دقیقه در این ماه مصرف کنید، ۵۰ دقیقه باقی‌مانده برای همیشه روی حساب شما می‌ماند.",
    active: true,
    sortOrder: 1,
  },
  {
    id: "why_time_billing",
    category: "بسته‌ها و زمان",
    question: "چرا محاسبه بر اساس زمان (دقیقه و ثانیه) است نه تعداد درخواست؟",
    answer:
      "در مدل درخواستی، یک پیام ۵ ثانیه‌ای و یک جلسه ۴۰ دقیقه‌ای هر دو یک سهمیه کم می‌کردند که منصفانه نبود. در مدل زمانی، دقیقاً به اندازه مدت واقعی صوتی که تبدیل می‌کنید (بر حسب ثانیه) از موجودی شما کسر می‌شود.",
    active: true,
    sortOrder: 2,
  },
  {
    id: "short_vs_long_audio",
    category: "بسته‌ها و زمان",
    question: "برای فایل‌های خیلی کوتاه یا خیلی طولانی چقدر زمان کسر می‌شود؟",
    answer:
      "حداقل کسر برای هر درخواست صوتی ابری ۵ ثانیه است تا حتی ویس‌های کوتاه هم هزینه بسیار ناچیزی داشته باشند. سقف هر فایل تکی در پردازش ابری نیز ۲ ساعت (۱۲۰ دقیقه) است و مدت واقعی فایل در سرور محاسبه می‌شود.",
    active: true,
    sortOrder: 3,
  },
  {
    id: "transform_tts_billing",
    category: "بسته‌ها و زمان",
    question: "هزینه بازنویسی هوشمند و تبدیل متن به صوت (TTS) چطور محاسبه می‌شود؟",
    answer:
      "در تبدیل صوت به متن (STT)، مدت واقعی صوت کسر می‌شود. در بازنویسی هوشمند، معادل زمانی بسیار سبک بر اساس طول متن (حداقل ۱۰ ثانیه، هر ۲۵ حرف یک ثانیه) و در خوانش صوتی (TTS) معادل مدت تقریبی گفتار محاسبه می‌شود.",
    active: true,
    sortOrder: 4,
  },
  {
    id: "auto_refund_on_error",
    category: "بسته‌ها و زمان",
    question: "اگر تبدیل صوت به دلیل خطای اینترنت یا سرور ناموفق شود، زمانم می‌سوزد؟",
    answer:
      "خیر. زمان قبل از شروع پردازش به‌صورت موقت رزرو می‌شود و در صورت بروز هرگونه خطای شبکه یا ناتمام ماندن درخواست، همان مقدار ثانیه به‌صورت خودکار و فوری به موجودی شما برمی‌گردد.",
    active: true,
    sortOrder: 5,
  },
  {
    id: "multiple_packs_stack",
    category: "بسته‌ها و زمان",
    question: "اگر چند بسته زمانی بخرم، موجودی آن‌ها با هم جمع می‌شود؟",
    answer:
      "بله. هر بسته جدید یا کد هدیه بلافاصله به موجودی فعلی شما اضافه می‌شود و همه دقایق به‌صورت یکپارچه و بدون تاریخ انقضا ذخیره می‌مانند.",
    active: true,
    sortOrder: 6,
  },
  {
    id: "local_models_free",
    category: "موتور و هوش مصنوعی",
    question: "استفاده از مدل‌های لوکال ویندوز (Whisper آفلاین) هم از زمان کم می‌کند؟",
    answer:
      "اصلاً. مدل‌های لوکال مستقیماً روی پردازنده یا کارت گرافیک خودتان اجرا می‌شوند، هیچ نیازی به اینترنت یا ورود به حساب ندارند و همیشه ۱۰۰٪ رایگان و نامحدود هستند.",
    active: true,
    sortOrder: 7,
  },
  {
    id: "bilingual_auto_detect",
    category: "موتور و هوش مصنوعی",
    question: "تشخیص هوشمند فارسی-انگلیسی و اعداد چطور کار می‌کند؟",
    answer:
      "در حالت خودکار (Auto)، آوا فلو خودش زبان فارسی یا انگلیسی را تشخیص می‌دهد. اگر در میان جمله فارسی اصطلاح انگلیسی (مثل API یا GitHub) بگویید آن را انگلیسی می‌نویسد و اعداد گفته‌شده را نیز به‌صورت رقم ثبت می‌کند.",
    active: true,
    sortOrder: 8,
  },
  {
    id: "speed_tips",
    category: "موتور و هوش مصنوعی",
    question: "چطور سرعت تبدیل صوت به متن را بیشتر کنم؟",
    answer:
      "برای بیشترین سرعت در حالت ابری از موتور پیش‌فرض ابری یا کلیدهای سریع (مثل Groq) استفاده کنید. در حالت لوکال ویندوز نیز انتخاب مدل سبک‌تر متناسب با سخت‌افزار (مثل Small یا Turbo) سرعت را چندین برابر می‌کند.",
    active: true,
    sortOrder: 9,
  },
  {
    id: "win32_text_injection",
    category: "نسخه ویندوز و تزریق متن",
    question: "آیا متن تبدیل‌شده مستقیماً در برنامه‌های دیگر تایپ می‌شود؟",
    answer:
      "بله. در نسخه دسکتاپ ویندوز، آوا فلو با موتور تزریق مستقیم Win32 متن را دقیقاً همان‌جایی که نشانگر موس قرار دارد (ورد، تلگرام، مرورگر، کدنویس و...) تایپ می‌کند و در کنار آن یک نسخه هم جهت اطمینان در کلیپ‌بورد نگه می‌دارد.",
    active: true,
    sortOrder: 10,
  },
  {
    id: "autostart_fullscreen",
    category: "نسخه ویندوز و تزریق متن",
    question: "چطور برنامه با روشن شدن ویندوز اجرا شود یا موقع بازی مزاحم نشود؟",
    answer:
      "از بخش «ویندوز و رفتار» گزینه «راه‌اندازی خودکار با ویندوز» را فعال کنید تا آوا فلو به‌صورت پایدار همراه ویندوز بالا بیاید. همچنین می‌توانید مخفی شدن خودکار در حالت تمام‌صفحه یا فهرست بازی‌های دلخواه را روشن کنید.",
    active: true,
    sortOrder: 11,
  },
  {
    id: "privacy_security",
    category: "حریم خصوصی و امنیت",
    question: "صداها و کلیدهای API من چطور محافظت می‌شوند؟",
    answer:
      "صداهای شما برای ذخیره‌سازی دائمی روی سرور نگه داشته نمی‌شوند و پس از تبدیل بلافاصله حذف می‌شوند. کلیدهای API شخصی شما در نسخه دسکتاپ با رمزنگاری بومی سیستم‌عامل (DPAPI) ذخیره می‌شوند و هر زمان بخواهید می‌توانید همه داده‌های ابری یا محلی خود را پاک کنید.",
    active: true,
    sortOrder: 12,
  },
  {
    id: "payment_failed_zarinpal",
    category: "پرداخت و کدها",
    question: "اگر در درگاه زرین‌پال پرداخت ناموفق شد یا پول کسر شد چه کنم؟",
    answer:
      "در صورت انصراف یا خطای بانکی، طبق روال شاپرک مبلغ طی حداکثر ۷۲ ساعت خودکار به حساب شما برمی‌گردد. اگر مبلغ کسر شده اما زمان شارژ نشده، با ذکر شناسه پیگیری (Ref ID) در بخش «اطلاعات ← پشتیبانی» پیام بگذارید تا بررسی و شارژ شود.",
    active: true,
    sortOrder: 13,
  },
  {
    id: "coupons_and_gifts",
    category: "پرداخت و کدها",
    question: "فرق کد تخفیف با کد هدیه (AVA-XXXX) چیست؟",
    answer:
      "کد تخفیف قبل از پرداخت آنلاین درصد یا مبلغی از قیمت بسته کم می‌کند. کد هدیه یا لایسنس یک کد یک‌بارمصرف است که بدون نیاز به پرداخت بانکی، زمان بسته را مستقیم روی حساب شما فعال می‌کند.",
    active: true,
    sortOrder: 14,
  },
  {
    id: "web_desktop_sync",
    category: "حساب و به‌روزرسانی",
    question: "آیا زمان ابری و تنظیمات بین وب و نسخه ویندوز مشترک است؟",
    answer:
      "بله. با ورود به یک حساب گوگل در مرورگر و اپلیکیشن دسکتاپ ویندوز، به همان موجودی زمانی، اعلان‌ها، رسیدها، واژه‌نامه شخصی و تنظیمات ظاهر خود دسترسی خواهید داشت.",
    active: true,
    sortOrder: 15,
  },
  {
    id: "live_vs_app_updates",
    category: "حساب و به‌روزرسانی",
    question: "تغییرات قیمت، سوالات متداول و اعلان‌ها چطور به‌روزرسانی می‌شوند؟",
    answer:
      "اطلاعات آنلاین مثل قیمت بسته‌ها، سوالات متداول، کدهای تخفیف و اعلان‌های حساب به‌صورت لحظه‌ای از سرور دریافت می‌شوند و نیازی به دانلود نسخه جدید نیست. تنها زمانی که قابلیت‌های هسته‌ای ویندوز (مثل تزریق متن یا موتور لوکال) تغییر کنند، نسخه جدید منتشر می‌شود.",
    active: true,
    sortOrder: 16,
  },
];

function cloneDefaultFaqs(): FaqItem[] {
  const nowIso = new Date().toISOString();
  return DEFAULT_FAQS.map((f) => ({ ...f, updatedAt: nowIso }));
}

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype", "toString", "valueOf"]);

function isSafeRecordKey(key: string): boolean {
  return typeof key === "string" && key.length >= 1 && key.length <= 160 && !RESERVED_KEYS.has(key);
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function maskEmail(email: string): string {
  const clean = String(email || "").trim();
  const at = clean.indexOf("@");
  if (at <= 1) return clean ? "***" : "—";
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  return `${local.slice(0, 2)}***@${domain}`;
}

export function maskLicenseCode(code: string): string {
  const clean = String(code || "").trim().toUpperCase();
  if (clean.length < 8) return "AVA-****";
  return `AVA-****-****-${clean.slice(-4)}`;
}

export function maskAuthority(authority: string): string {
  const clean = String(authority || "").trim();
  if (clean.length <= 10) return clean || "—";
  return `${clean.slice(0, 6)}…${clean.slice(-4)}`;
}

/**
 * Estimates audio duration securely on the server.
 * - For WAV buffers, parses the exact RIFF/fmt/data header.
 * - For compressed audio, enforces a physical lower bound (512 kbps max) so client hints
 *   cannot under-report duration to bypass fair time billing.
 */
export function estimateAudioDurationSeconds(
  buf: Buffer,
  baseMime: string,
  clientDurationHint?: unknown,
): number {
  let exactWavSec = 0;
  if (
    buf.length >= 44 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    let offset = 12;
    let byteRate = 0;
    let dataSize = 0;
    while (offset + 8 <= buf.length && offset < 4096) {
      const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
      const chunkSize = buf.readUInt32LE(offset + 4);
      if (chunkId === "fmt " && chunkSize >= 16 && offset + 20 <= buf.length) {
        byteRate = buf.readUInt32LE(offset + 16);
      } else if (chunkId === "data") {
        dataSize = Math.min(chunkSize, buf.length - (offset + 8));
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    if (byteRate > 0 && dataSize > 0) {
      exactWavSec = Math.ceil(dataSize / byteRate);
    }
  }

  if (exactWavSec > 0) {
    return Math.max(MIN_CHARGE_SECONDS, Math.min(MAX_SINGLE_CHARGE_SECONDS, exactWavSec));
  }

  // Physical lower bound assuming very high 512 kbps bitrate (64,000 bytes/sec)
  const minPhysicalSec = Math.max(MIN_CHARGE_SECONDS, Math.floor(buf.length / 64_000));
  const hint = typeof clientDurationHint === "number" ? clientDurationHint : Number(clientDurationHint);
  if (Number.isFinite(hint) && hint >= 1 && hint <= MAX_SINGLE_CHARGE_SECONDS * 2) {
    return Math.max(
      minPhysicalSec,
      Math.min(MAX_SINGLE_CHARGE_SECONDS, Math.ceil(hint)),
    );
  }

  // Fallback realistic codec bitrate estimates when no client hint is supplied
  let bytesPerSec = 8_000;
  if (baseMime.includes("webm") || baseMime.includes("ogg") || baseMime.includes("opus")) {
    bytesPerSec = 3_500;
  } else if (baseMime.includes("mpeg") || baseMime.includes("mp3")) {
    bytesPerSec = 16_000;
  } else if (baseMime.includes("mp4") || baseMime.includes("m4a") || baseMime.includes("aac")) {
    bytesPerSec = 12_000;
  } else if (baseMime.includes("flac")) {
    bytesPerSec = 60_000;
  } else if (baseMime.includes("wav")) {
    bytesPerSec = 32_000;
  }

  const estimated = Math.ceil(buf.length / bytesPerSec);
  return Math.max(MIN_CHARGE_SECONDS, Math.min(MAX_SINGLE_CHARGE_SECONDS, estimated));
}

export function estimateTransformChargeSeconds(text: string): number {
  const len = Math.max(0, String(text || "").trim().length);
  return Math.max(10, Math.min(300, Math.ceil(len / 25)));
}

export function estimateTtsChargeSeconds(text: string): number {
  const len = Math.max(0, String(text || "").trim().length);
  return Math.max(10, Math.min(300, Math.ceil(len / 14)));
}

function inferTier(id: string, minutes: number, rawTier?: unknown): PackTier {
  if (rawTier === "starter" || rawTier === "plus" || rawTier === "pro" || rawTier === "studio") {
    return rawTier;
  }
  const low = id.toLowerCase();
  if (low.includes("studio") || minutes >= 900) return "studio";
  if (low.includes("pro") || minutes >= 360) return "pro";
  if (low.includes("plus") || minutes >= 120) return "plus";
  return "starter";
}

function cloneDefaultProducts(): BillingProduct[] {
  return DEFAULT_BILLING_PRODUCTS.map((p) => ({ ...p, features: [...p.features] }));
}

function sanitizeProduct(raw: unknown): BillingProduct | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = String(o.id || "").trim().toLowerCase();
  if (!PRODUCT_ID_REGEX.test(id)) return null;
  const title = String(o.title || "").trim().slice(0, 80);
  const subtitle = String(o.subtitle || "").trim().slice(0, 140);
  const amountToman = Math.floor(Number(o.amountToman || 0));

  let minutesAmount = Math.floor(Number(o.minutesAmount || 0));
  if (minutesAmount <= 0 && Number(o.secondsAmount) > 0) {
    minutesAmount = Math.max(1, Math.round(Number(o.secondsAmount) / 60));
  }
  if (minutesAmount <= 0 && Number(o.creditsAmount) > 0) {
    minutesAmount = Math.max(1, Math.round((Number(o.creditsAmount) * 30) / 60));
  }

  if (!title || !Number.isSafeInteger(amountToman) || amountToman < MIN_ZARINPAL_TOMAN) return null;
  if (!Number.isSafeInteger(minutesAmount) || minutesAmount < 1 || minutesAmount > MAX_MINUTES_PER_PACK) {
    return null;
  }

  const compareRaw =
    o.compareAtToman !== undefined && o.compareAtToman !== null
      ? Math.floor(Number(o.compareAtToman))
      : undefined;
  const compareAtToman =
    compareRaw && Number.isSafeInteger(compareRaw) && compareRaw > amountToman
      ? compareRaw
      : undefined;
  const badge = typeof o.badge === "string" && o.badge.trim() ? o.badge.trim().slice(0, 32) : undefined;
  const features = Array.isArray(o.features)
    ? o.features
        .map((f) => String(f || "").trim().slice(0, 140))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const sortOrder = Number.isFinite(Number(o.sortOrder)) ? Math.floor(Number(o.sortOrder)) : 50;

  return {
    id,
    kind: "time",
    tier: inferTier(id, minutesAmount, o.tier),
    title,
    subtitle,
    amountToman,
    compareAtToman,
    minutesAmount,
    secondsAmount: minutesAmount * 60,
    badge,
    features:
      features.length > 0
        ? features
        : [
            `${minutesAmount.toLocaleString("fa-IR")} دقیقه زمان ابری دائمی`,
            "بدون تاریخ انقضا و بدون اشتراک ماهانه",
          ],
    active: o.active !== false,
    sortOrder,
  };
}

function createEmptyStore(): BillingStoreFile {
  return {
    version: 4,
    products: cloneDefaultProducts(),
    coupons: Object.create(null) as Record<string, CouponRecord>,
    users: Object.create(null) as Record<string, UserBillingRecord>,
    licenses: Object.create(null) as Record<string, LicenseRecord>,
    payments: [],
    bankTransferConfig: createDefaultBankTransferConfig(),
    receipts: [],
    faqs: cloneDefaultFaqs(),
    creditGrants: [],
    notifications: [],
    auditLog: [],
  };
}

function copyToNullProto<T>(raw: unknown): Record<string, T> {
  const out = Object.create(null) as Record<string, T>;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, T>)) {
    if (isSafeRecordKey(k) && v && typeof v === "object") {
      out[k] = v;
    }
  }
  return out;
}

let cachedStore: BillingStoreFile | null = null;

function migrateUserRecord(
  raw: Partial<UserBillingRecord> & { uid?: string; creditsBalance?: number },
  fallbackUid: string,
): UserBillingRecord {
  const nowIso = new Date().toISOString();
  const totalReq = Math.max(0, Math.floor(Number(raw.totalRequests || 0)));
  const bk = raw.usageByKind;
  const usageByKind: UserUsageBreakdown = {
    stt: Math.max(0, Math.floor(Number(bk?.stt ?? totalReq))),
    transform: Math.max(0, Math.floor(Number(bk?.transform ?? 0))),
    tts: Math.max(0, Math.floor(Number(bk?.tts ?? 0))),
  };
  const bks = raw.usageSecondsByKind;
  const usageSecondsByKind: UserUsageBreakdown = {
    stt: Math.max(0, Math.floor(Number(bks?.stt ?? usageByKind.stt * 20))),
    transform: Math.max(0, Math.floor(Number(bks?.transform ?? usageByKind.transform * 15))),
    tts: Math.max(0, Math.floor(Number(bks?.tts ?? usageByKind.tts * 15))),
  };

  let secondsBalance: number;
  if (typeof raw.secondsBalance === "number" && Number.isFinite(raw.secondsBalance)) {
    secondsBalance = Math.max(0, Math.floor(raw.secondsBalance));
  } else if (typeof raw.creditsBalance === "number" && Number.isFinite(raw.creditsBalance)) {
    // Generous migration: each legacy request credit becomes 30 seconds of permanent time
    secondsBalance = Math.max(FREE_STARTER_SECONDS, Math.floor(raw.creditsBalance * 30));
  } else {
    secondsBalance = FREE_STARTER_SECONDS;
  }

  const totalSecondsUsed =
    typeof raw.totalSecondsUsed === "number" && Number.isFinite(raw.totalSecondsUsed)
      ? Math.max(0, Math.floor(raw.totalSecondsUsed))
      : usageSecondsByKind.stt + usageSecondsByKind.transform + usageSecondsByKind.tts;

  return {
    uid: String(raw.uid || fallbackUid),
    email: String(raw.email || "").slice(0, 200),
    secondsBalance: Math.min(MAX_SECONDS_BALANCE, secondsBalance),
    totalSecondsUsed,
    totalRequests: totalReq,
    usageByKind,
    usageSecondsByKind,
    totalSpentToman: Math.max(0, Math.floor(Number(raw.totalSpentToman || 0))),
    lastActiveAt: String(raw.lastActiveAt || nowIso),
    updatedAt: String(raw.updatedAt || nowIso),
  };
}

function ensureStoreLoaded(): BillingStoreFile {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<BillingStoreFile> & { version?: number };
      const isLegacyVersion = (parsed.version || 0) < 4;

      const rawUsers = copyToNullProto<Partial<UserBillingRecord> & { creditsBalance?: number }>(parsed.users);
      const users = Object.create(null) as Record<string, UserBillingRecord>;
      for (const [k, u] of Object.entries(rawUsers)) {
        users[k] = migrateUserRecord(u, k);
      }

      let products: BillingProduct[] = [];
      if (Array.isArray(parsed.products)) {
        const sanitized = parsed.products
          .filter((p) => {
            if (!isLegacyVersion) return true;
            const id = String((p as { id?: string })?.id || "").toLowerCase();
            return !LEGACY_DEFAULT_IDS.has(id);
          })
          .map(sanitizeProduct)
          .filter((p): p is BillingProduct => Boolean(p));
        products = isLegacyVersion
          ? [...cloneDefaultProducts(), ...sanitized.filter((s) => !DEFAULT_BILLING_PRODUCTS.some((d) => d.id === s.id))]
          : sanitized;
      }
      if (products.length === 0) products = cloneDefaultProducts();

      const rawPayments = Array.isArray(parsed.payments) ? parsed.payments.slice(0, MAX_PAYMENTS) : [];
      const payments: PaymentRecord[] = rawPayments.map((p) => {
        const rec = p as Partial<PaymentRecord> & { creditsAmount?: number };
        const amt = Math.max(0, Math.floor(Number(rec.amountToman || 0)));
        const legacyMins =
          typeof rec.minutesAmount === "number" && rec.minutesAmount > 0
            ? Math.floor(rec.minutesAmount)
            : typeof rec.creditsAmount === "number" && rec.creditsAmount > 0
              ? Math.max(1, Math.round((rec.creditsAmount * 30) / 60))
              : 0;
        const secondsAmount =
          typeof rec.secondsAmount === "number" && rec.secondsAmount > 0
            ? Math.floor(rec.secondsAmount)
            : legacyMins * 60;
        return {
          id: String(rec.id || `pay-${Date.now()}`),
          authority: String(rec.authority || ""),
          uid: String(rec.uid || ""),
          email: String(rec.email || ""),
          productId: String(rec.productId || "starter_60"),
          productTitle: String(rec.productTitle || rec.productId || "بسته زمانی"),
          minutesAmount: legacyMins,
          secondsAmount,
          originalAmountToman: Math.max(amt, Math.floor(Number(rec.originalAmountToman || amt))),
          discountToman: Math.max(0, Math.floor(Number(rec.discountToman || 0))),
          couponCode: rec.couponCode ? String(rec.couponCode).toUpperCase() : null,
          amountToman: amt,
          gateway: "zarinpal",
          sandbox: Boolean(rec.sandbox),
          status: rec.status || "failed",
          refId: rec.refId ? String(rec.refId) : null,
          createdAt: String(rec.createdAt || new Date().toISOString()),
          verifiedAt: rec.verifiedAt ? String(rec.verifiedAt) : null,
          note: rec.note ? String(rec.note) : undefined,
        };
      });

      const rawFaqs = Array.isArray(parsed.faqs)
        ? parsed.faqs.map(sanitizeFaq).filter((f): f is FaqItem => Boolean(f))
        : [];
      const faqs = rawFaqs.length > 0 ? rawFaqs : cloneDefaultFaqs();
      const creditGrants = Array.isArray(parsed.creditGrants)
        ? parsed.creditGrants.slice(0, MAX_GRANTS)
        : [];
      const notifications = Array.isArray(parsed.notifications)
        ? parsed.notifications.slice(0, MAX_NOTIFICATIONS)
        : [];

      const bankTransferConfig = sanitizeBankTransferConfig(
        (parsed as Partial<BillingStoreFile>).bankTransferConfig,
      );
      const receipts = Array.isArray((parsed as Partial<BillingStoreFile>).receipts)
        ? ((parsed as Partial<BillingStoreFile>).receipts || []).slice(0, MAX_RECEIPTS)
        : [];

      cachedStore = {
        version: 4,
        products,
        coupons: copyToNullProto<CouponRecord>(parsed.coupons),
        users,
        licenses: copyToNullProto<LicenseRecord>(parsed.licenses),
        payments,
        bankTransferConfig,
        receipts,
        faqs,
        creditGrants,
        notifications,
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog.slice(0, MAX_AUDIT_LOGS) : [],
      };
      if (isLegacyVersion || rawFaqs.length === 0) {
        persistStore(true);
      }
      return cachedStore;
    }
  } catch (err) {
    console.error("Failed to read billing-store.json, starting clean:", err instanceof Error ? err.message : "unknown");
  }
  cachedStore = createEmptyStore();
  return cachedStore;
}

let persistTimer: NodeJS.Timeout | null = null;
let persistDirty = false;

function writeStoreAtomically(): void {
  if (!cachedStore) return;
  persistDirty = false;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  const tmpPath = `${STORE_PATH}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(tmpPath, JSON.stringify(cachedStore), {
      encoding: "utf8",
      mode: 0o600,
    });
    fs.renameSync(tmpPath, STORE_PATH);
    try {
      fs.chmodSync(STORE_PATH, 0o600);
    } catch {
      // ignore chmod failures on restricted filesystems
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    console.error("Failed to persist billing-store.json:", err instanceof Error ? err.message : "unknown");
  }
}

function persistStore(immediate = true): void {
  if (!cachedStore) return;
  if (immediate) {
    writeStoreAtomically();
    return;
  }
  persistDirty = true;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (persistDirty) writeStoreAtomically();
  }, 2000);
  persistTimer.unref?.();
}

export function flushPendingPersist(): void {
  if (persistDirty) {
    writeStoreAtomically();
  }
}

export function appendAuditEvent(params: {
  kind: SecurityEventKind;
  severity: "info" | "warn" | "critical";
  actor: string;
  summary: string;
  persist?: boolean;
}): void {
  const store = ensureStoreLoaded();
  const entry: SecurityAuditEntry = {
    id: `aud-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    ts: new Date().toISOString(),
    kind: params.kind,
    severity: params.severity,
    actor: String(params.actor || "system").slice(0, 120),
    summary: String(params.summary || "").slice(0, 260),
  };
  store.auditLog.unshift(entry);
  if (store.auditLog.length > MAX_AUDIT_LOGS) {
    store.auditLog.length = MAX_AUDIT_LOGS;
  }
  if (params.persist !== false) {
    persistStore();
  }
}

// ===== Products (Admin-editable permanent time packs) =====
export function getAllProducts(includeInactive = false): BillingProduct[] {
  const store = ensureStoreLoaded();
  const list = includeInactive ? store.products : store.products.filter((p) => p.active);
  return [...list]
    .sort((a, b) => (a.sortOrder ?? 50) - (b.sortOrder ?? 50) || a.amountToman - b.amountToman)
    .map((p) => ({ ...p, features: [...p.features] }));
}

export function getProductById(id: string, includeInactive = false): BillingProduct | null {
  if (typeof id !== "string") return null;
  const clean = id.trim().toLowerCase();
  const store = ensureStoreLoaded();
  const hit = store.products.find((p) => p.id === clean);
  if (!hit) return null;
  if (!includeInactive && !hit.active) return null;
  return { ...hit, features: [...hit.features] };
}

export function upsertProduct(input: unknown, actor: string): BillingProduct | null {
  const clean = sanitizeProduct(input);
  if (!clean) return null;
  const store = ensureStoreLoaded();
  const idx = store.products.findIndex((p) => p.id === clean.id);
  if (idx >= 0) {
    store.products[idx] = clean;
  } else {
    store.products.push(clean);
  }
  appendAuditEvent({
    kind: "product_updated",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `${idx >= 0 ? "ویرایش" : "افزودن"} بسته ${clean.id} (${clean.title}): ${clean.minutesAmount} دقیقه · ${clean.amountToman.toLocaleString("en-US")} تومان (${clean.active ? "فعال" : "غیرفعال"})`,
    persist: false,
  });
  persistStore();
  return { ...clean, features: [...clean.features] };
}

export function deleteProduct(productId: string, actor: string): boolean {
  const clean = String(productId || "").trim().toLowerCase();
  const store = ensureStoreLoaded();
  if (store.products.length <= 1) return false;
  const idx = store.products.findIndex((p) => p.id === clean);
  if (idx < 0) return false;
  store.products.splice(idx, 1);
  appendAuditEvent({
    kind: "product_updated",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `حذف بسته زمانی ${clean}`,
    persist: false,
  });
  persistStore();
  return true;
}

// ===== Coupons / Discount Codes =====
export function normalizeCouponCode(raw: string): string {
  return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
}

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  couponCode?: string;
  kind?: "percent" | "fixed";
  value?: number;
  originalAmountToman: number;
  discountToman: number;
  finalAmountToman: number;
}

export function validateCouponForProduct(
  rawCode: string,
  product: BillingProduct,
): CouponValidationResult {
  const orig = product.amountToman;
  const code = normalizeCouponCode(rawCode);
  if (!code || !COUPON_CODE_REGEX.test(code)) {
    return {
      valid: false,
      error: "کد تخفیف واردشده معتبر نیست.",
      originalAmountToman: orig,
      discountToman: 0,
      finalAmountToman: orig,
    };
  }
  const store = ensureStoreLoaded();
  const coupon = Object.hasOwn(store.coupons, code) ? store.coupons[code] : undefined;
  if (!coupon || !coupon.active) {
    return {
      valid: false,
      error: "کد تخفیف پیدا نشد یا غیرفعال است.",
      originalAmountToman: orig,
      discountToman: 0,
      finalAmountToman: orig,
    };
  }
  if (coupon.expiresAt) {
    const expMs = Date.parse(coupon.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= Date.now()) {
      return {
        valid: false,
        error: "مهلت استفاده از این کد تخفیف به پایان رسیده است.",
        originalAmountToman: orig,
        discountToman: 0,
        finalAmountToman: orig,
      };
    }
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return {
      valid: false,
      error: "ظرفیت استفاده از این کد تخفیف تکمیل شده است.",
      originalAmountToman: orig,
      discountToman: 0,
      finalAmountToman: orig,
    };
  }
  if (coupon.productId && coupon.productId !== product.id) {
    return {
      valid: false,
      error: "این کد تخفیف برای بسته انتخابی قابل استفاده نیست.",
      originalAmountToman: orig,
      discountToman: 0,
      finalAmountToman: orig,
    };
  }

  let discount =
    coupon.kind === "percent"
      ? Math.floor((orig * Math.max(0, Math.min(99, coupon.value))) / 100)
      : Math.floor(Math.max(0, coupon.value));

  const maxAllowedDiscount = Math.max(0, orig - MIN_ZARINPAL_TOMAN);
  if (discount > maxAllowedDiscount) {
    discount = maxAllowedDiscount;
  }
  const finalAmountToman = Math.max(MIN_ZARINPAL_TOMAN, orig - discount);

  return {
    valid: true,
    couponCode: coupon.code,
    kind: coupon.kind,
    value: coupon.value,
    originalAmountToman: orig,
    discountToman: orig - finalAmountToman,
    finalAmountToman,
  };
}

export function createCoupon(params: {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  maxUses?: number | null;
  expiresAt?: string | null;
  productId?: string | null;
  note?: string;
  createdBy: string;
}): { ok: true; coupon: CouponRecord } | { ok: false; error: string } {
  const code = normalizeCouponCode(params.code);
  if (!COUPON_CODE_REGEX.test(code)) {
    return { ok: false, error: "کد تخفیف باید ۳ تا ۲۵ حرف/عدد انگلیسی (یا خط تیره) باشد." };
  }
  const kind = params.kind === "fixed" ? "fixed" : "percent";
  const value = Math.floor(Number(params.value || 0));
  if (kind === "percent" && (value < 1 || value > 95)) {
    return { ok: false, error: "درصد تخفیف باید بین ۱ تا ۹۵ باشد." };
  }
  if (kind === "fixed" && (value < 1000 || value > 50_000_000)) {
    return { ok: false, error: "مبلغ تخفیف ثابت باید حداقل ۱,۰۰۰ تومان باشد." };
  }
  const store = ensureStoreLoaded();
  if (Object.hasOwn(store.coupons, code)) {
    return { ok: false, error: "این کد تخفیف قبلاً ثبت شده است." };
  }

  let maxUses: number | null = null;
  if (params.maxUses !== undefined && params.maxUses !== null && String(params.maxUses).trim() !== "") {
    const n = Math.floor(Number(params.maxUses));
    if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000) {
      return { ok: false, error: "سقف استفاده معتبر نیست." };
    }
    maxUses = n;
  }

  let expiresAt: string | null = null;
  if (params.expiresAt && String(params.expiresAt).trim()) {
    const ms = Date.parse(String(params.expiresAt).trim());
    if (!Number.isFinite(ms)) {
      return { ok: false, error: "تاریخ انقضا معتبر نیست." };
    }
    expiresAt = new Date(ms).toISOString();
  }

  const productId =
    params.productId && String(params.productId).trim()
      ? String(params.productId).trim().toLowerCase()
      : null;

  const coupon: CouponRecord = {
    code,
    kind,
    value,
    maxUses,
    usedCount: 0,
    expiresAt,
    productId,
    note: String(params.note || "").trim().slice(0, 120),
    active: true,
    createdBy: params.createdBy,
    createdAt: new Date().toISOString(),
  };

  store.coupons[code] = coupon;
  appendAuditEvent({
    kind: "coupon_created",
    severity: "info",
    actor: maskEmail(params.createdBy),
    summary: `ایجاد کد تخفیف ${code} (${kind === "percent" ? `${value}%` : `${value.toLocaleString("en-US")} تومان`})`,
    persist: false,
  });
  persistStore();
  return { ok: true, coupon: { ...coupon } };
}

export function toggleCouponActive(rawCode: string, active: boolean, actor: string): CouponRecord | null {
  const code = normalizeCouponCode(rawCode);
  const store = ensureStoreLoaded();
  const c = Object.hasOwn(store.coupons, code) ? store.coupons[code] : undefined;
  if (!c) return null;
  c.active = Boolean(active);
  appendAuditEvent({
    kind: "coupon_updated",
    severity: "info",
    actor: maskEmail(actor),
    summary: `${c.active ? "فعال‌سازی" : "غیرفعال‌سازی"} کد تخفیف ${code}`,
    persist: false,
  });
  persistStore();
  return { ...c };
}

export function deleteCoupon(rawCode: string, actor: string): boolean {
  const code = normalizeCouponCode(rawCode);
  const store = ensureStoreLoaded();
  if (!Object.hasOwn(store.coupons, code)) return false;
  delete store.coupons[code];
  appendAuditEvent({
    kind: "coupon_deleted",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `حذف کد تخفیف ${code}`,
    persist: false,
  });
  persistStore();
  return true;
}

export function getAdminCouponsList(): CouponRecord[] {
  const store = ensureStoreLoaded();
  return Object.values(store.coupons)
    .map((c) => ({ ...c }))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

// ===== Users & Time-Based Quota (seconds internally) =====
export function ensureUserBilling(uid: string, email = ""): UserBillingRecord {
  if (!isSafeRecordKey(uid)) {
    throw new Error("Invalid user identifier");
  }
  const store = ensureStoreLoaded();
  const nowIso = new Date().toISOString();
  let rec = Object.hasOwn(store.users, uid) ? store.users[uid] : undefined;

  if (!rec) {
    rec = {
      uid,
      email: String(email || "").slice(0, 200),
      secondsBalance: FREE_STARTER_SECONDS,
      totalSecondsUsed: 0,
      totalRequests: 0,
      usageByKind: { stt: 0, transform: 0, tts: 0 },
      usageSecondsByKind: { stt: 0, transform: 0, tts: 0 },
      totalSpentToman: 0,
      lastActiveAt: nowIso,
      updatedAt: nowIso,
    };
    store.users[uid] = rec;
    persistStore();
    return rec;
  }

  let dirty = false;
  const cleanEmail = String(email || "").slice(0, 200);
  if (cleanEmail && rec.email !== cleanEmail) {
    rec.email = cleanEmail;
    dirty = true;
  }
  if (rec.secondsBalance < 0 || !Number.isFinite(rec.secondsBalance)) {
    rec.secondsBalance = 0;
    dirty = true;
  }
  if (!rec.usageByKind) {
    rec.usageByKind = { stt: rec.totalRequests, transform: 0, tts: 0 };
    dirty = true;
  }
  if (!rec.usageSecondsByKind) {
    rec.usageSecondsByKind = { stt: rec.totalSecondsUsed, transform: 0, tts: 0 };
    dirty = true;
  }
  rec.lastActiveAt = nowIso;
  if (dirty) {
    rec.updatedAt = nowIso;
    persistStore(false);
  }
  return rec;
}

export function getUserQuotaSnapshot(uid: string, email = "") {
  const rec = ensureUserBilling(uid, email);
  return {
    billingMode: "time" as const,
    secondsBalance: Math.max(0, Math.floor(rec.secondsBalance)),
    totalSecondsUsed: Math.max(0, Math.floor(rec.totalSecondsUsed)),
    totalRequests: Math.max(0, Math.floor(rec.totalRequests)),
    usageByKind: {
      stt: Math.max(0, Math.floor(rec.usageByKind?.stt || 0)),
      transform: Math.max(0, Math.floor(rec.usageByKind?.transform || 0)),
      tts: Math.max(0, Math.floor(rec.usageByKind?.tts || 0)),
    },
    usageSecondsByKind: {
      stt: Math.max(0, Math.floor(rec.usageSecondsByKind?.stt || 0)),
      transform: Math.max(0, Math.floor(rec.usageSecondsByKind?.transform || 0)),
      tts: Math.max(0, Math.floor(rec.usageSecondsByKind?.tts || 0)),
    },
    totalSpentToman: Math.max(0, Math.floor(rec.totalSpentToman || 0)),
  };
}

/**
 * Atomically deducts `seconds` for a cloud request (stt | transform | tts).
 * Call refundCloudUnit(reservation) on validation or upstream error so users never lose time.
 */
export function reserveCloudUnit(
  uid: string,
  email = "",
  kind: UsageKind = "stt",
  seconds = 10,
):
  | { allowed: true; reservation: QuotaReservation; snapshot: ReturnType<typeof getUserQuotaSnapshot> }
  | { allowed: false; reservation: null; neededSeconds: number; snapshot: ReturnType<typeof getUserQuotaSnapshot> } {
  const rec = ensureUserBilling(uid, email);
  const chargeSec = Math.max(MIN_CHARGE_SECONDS, Math.min(MAX_SINGLE_CHARGE_SECONDS, Math.ceil(seconds)));

  if (rec.secondsBalance < chargeSec) {
    return {
      allowed: false,
      reservation: null,
      neededSeconds: chargeSec,
      snapshot: getUserQuotaSnapshot(uid, email),
    };
  }

  rec.secondsBalance -= chargeSec;
  rec.totalSecondsUsed += chargeSec;
  rec.totalRequests += 1;
  rec.usageByKind[kind] = (rec.usageByKind[kind] || 0) + 1;
  rec.usageSecondsByKind[kind] = (rec.usageSecondsByKind[kind] || 0) + chargeSec;
  rec.updatedAt = new Date().toISOString();
  persistStore(false);
  return {
    allowed: true,
    reservation: { uid, kind, seconds: chargeSec },
    snapshot: getUserQuotaSnapshot(uid, email),
  };
}

export function refundCloudUnit(reservation: QuotaReservation | null): void {
  if (!reservation || !isSafeRecordKey(reservation.uid)) return;
  const store = ensureStoreLoaded();
  const rec = Object.hasOwn(store.users, reservation.uid) ? store.users[reservation.uid] : undefined;
  if (!rec) return;

  const sec = Math.max(0, Math.floor(reservation.seconds || 0));
  rec.secondsBalance = Math.min(MAX_SECONDS_BALANCE, rec.secondsBalance + sec);
  rec.totalSecondsUsed = Math.max(0, rec.totalSecondsUsed - sec);
  if (rec.totalRequests > 0) rec.totalRequests -= 1;
  if (rec.usageByKind && rec.usageByKind[reservation.kind] > 0) {
    rec.usageByKind[reservation.kind] -= 1;
  }
  if (rec.usageSecondsByKind && rec.usageSecondsByKind[reservation.kind] > 0) {
    rec.usageSecondsByKind[reservation.kind] = Math.max(
      0,
      rec.usageSecondsByKind[reservation.kind] - sec,
    );
  }
  rec.updatedAt = new Date().toISOString();
  persistStore(false);
}

export function grantSecondsToUser(
  uid: string,
  email: string,
  secondsAmount: number,
  spentToman = 0,
): UserBillingRecord {
  const rec = ensureUserBilling(uid, email);
  const safeSeconds = Math.max(0, Math.floor(secondsAmount || 0));
  rec.secondsBalance = Math.min(MAX_SECONDS_BALANCE, rec.secondsBalance + safeSeconds);
  if (spentToman > 0) {
    rec.totalSpentToman = Math.max(0, Math.floor((rec.totalSpentToman || 0) + spentToman));
  }
  rec.updatedAt = new Date().toISOString();
  persistStore();
  return rec;
}

// ===== Licenses =====
function generateLicenseCode(): string {
  let raw = "";
  for (let i = 0; i < 12; i++) {
    raw += LICENSE_ALPHABET[crypto.randomInt(0, LICENSE_ALPHABET.length)];
  }
  return `AVA-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function findLicenseConstantTime(store: BillingStoreFile, targetCode: string): LicenseRecord | null {
  const targetDigest = sha256Digest(targetCode);
  let matched: LicenseRecord | null = null;
  for (const key of Object.keys(store.licenses)) {
    const candidateDigest = sha256Digest(key);
    if (
      candidateDigest.length === targetDigest.length &&
      crypto.timingSafeEqual(candidateDigest, targetDigest)
    ) {
      matched = store.licenses[key];
    }
  }
  return matched;
}

export function createLicenses(params: {
  productId: ProductId;
  count: number;
  note: string;
  createdBy: string;
}): LicenseRecord[] {
  const store = ensureStoreLoaded();
  const safeCount = Math.max(1, Math.min(20, Math.floor(params.count || 1)));
  const cleanNote = String(params.note || "").trim().slice(0, 140);
  const created: LicenseRecord[] = [];
  const nowIso = new Date().toISOString();

  for (let i = 0; i < safeCount; i++) {
    let code = generateLicenseCode();
    while (Object.hasOwn(store.licenses, code)) {
      code = generateLicenseCode();
    }
    const entry: LicenseRecord = {
      code,
      productId: params.productId,
      note: cleanNote,
      createdBy: params.createdBy,
      createdAt: nowIso,
      usedByUid: null,
      usedByEmail: null,
      usedAt: null,
      revoked: false,
    };
    store.licenses[code] = entry;
    created.push(entry);
  }

  appendAuditEvent({
    kind: "license_created",
    severity: "info",
    actor: maskEmail(params.createdBy),
    summary: `ایجاد ${created.length} کد هدیه برای بسته ${params.productId}`,
    persist: false,
  });
  persistStore();
  return created;
}

export function redeemLicense(
  rawCode: string,
  uid: string,
  email: string,
):
  | { ok: true; product: BillingProduct; snapshot: ReturnType<typeof getUserQuotaSnapshot> }
  | { ok: false; error: string } {
  const store = ensureStoreLoaded();
  const code = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!LICENSE_REGEX.test(code)) {
    return { ok: false, error: "کد واردشده معتبر نیست یا قبلاً استفاده شده است." };
  }

  const lic = findLicenseConstantTime(store, code);
  if (!lic || lic.revoked || lic.usedByUid) {
    return { ok: false, error: "کد واردشده معتبر نیست یا قبلاً استفاده شده است." };
  }

  const product = getProductById(lic.productId, true);
  if (!product) {
    return { ok: false, error: "کد واردشده معتبر نیست یا قبلاً استفاده شده است." };
  }

  lic.usedByUid = uid;
  lic.usedByEmail = email;
  lic.usedAt = new Date().toISOString();
  grantSecondsToUser(uid, email, product.secondsAmount, 0);
  appendAuditEvent({
    kind: "license_redeemed",
    severity: "info",
    actor: maskEmail(email || uid),
    summary: `فعال‌سازی کد ${maskLicenseCode(code)} (+${product.minutesAmount} دقیقه)`,
    persist: false,
  });
  persistStore();

  return {
    ok: true,
    product,
    snapshot: getUserQuotaSnapshot(uid, email),
  };
}

export function revokeLicense(rawCode: string, actor = "admin"): boolean {
  const store = ensureStoreLoaded();
  const code = String(rawCode || "").trim().toUpperCase();
  if (!LICENSE_REGEX.test(code)) return false;
  const lic = findLicenseConstantTime(store, code);
  if (!lic || lic.usedByUid || lic.revoked) return false;
  lic.revoked = true;
  appendAuditEvent({
    kind: "license_revoked",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `ابطال کد ${maskLicenseCode(code)}`,
    persist: false,
  });
  persistStore();
  return true;
}

// ===== Payments (authoritative coupon & immutable time snapshot) =====
export function createPaymentRecord(params: {
  authority: string;
  uid: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  minutesAmount: number;
  secondsAmount: number;
  originalAmountToman: number;
  discountToman: number;
  couponCode: string | null;
  amountToman: number;
  sandbox: boolean;
}): PaymentRecord {
  if (!Number.isSafeInteger(params.amountToman) || params.amountToman < MIN_ZARINPAL_TOMAN) {
    throw new Error("Invalid payment amount");
  }
  const store = ensureStoreLoaded();
  const safeMinutes = Math.max(1, Math.floor(params.minutesAmount));
  const record: PaymentRecord = {
    id: `pay-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
    authority: params.authority,
    uid: params.uid,
    email: params.email,
    productId: params.productId,
    productTitle: String(params.productTitle || params.productId).slice(0, 80),
    minutesAmount: safeMinutes,
    secondsAmount: Math.max(60, Math.floor(params.secondsAmount || safeMinutes * 60)),
    originalAmountToman: Math.max(params.amountToman, Math.floor(params.originalAmountToman)),
    discountToman: Math.max(0, Math.floor(params.discountToman)),
    couponCode: params.couponCode ? normalizeCouponCode(params.couponCode) : null,
    amountToman: params.amountToman,
    gateway: "zarinpal",
    sandbox: params.sandbox,
    status: "pending",
    refId: null,
    createdAt: new Date().toISOString(),
    verifiedAt: null,
  };
  store.payments.unshift(record);
  if (store.payments.length > MAX_PAYMENTS) {
    store.payments.length = MAX_PAYMENTS;
  }
  appendAuditEvent({
    kind: "payment_requested",
    severity: "info",
    actor: maskEmail(params.email || params.uid),
    summary: `فاکتور ${record.productTitle} (+${record.minutesAmount} دقیقه · ${record.amountToman} تومان${record.couponCode ? ` · کد ${record.couponCode}` : ""})`,
    persist: false,
  });
  persistStore();
  return record;
}

export function findPaymentByAuthority(authority: string): PaymentRecord | null {
  const clean = String(authority || "").trim();
  if (!clean || clean.length < 10 || clean.length > 80) return null;
  const store = ensureStoreLoaded();
  return store.payments.find((p) => p.authority === clean) || null;
}

export function claimPaymentForVerification(authority: string):
  | { state: "claimed"; record: PaymentRecord }
  | { state: "already_paid"; record: PaymentRecord }
  | { state: "in_progress"; record: PaymentRecord }
  | { state: "expired"; record: PaymentRecord }
  | { state: "failed"; record: PaymentRecord }
  | { state: "not_found"; record: null } {
  const rec = findPaymentByAuthority(authority);
  if (!rec) return { state: "not_found", record: null };
  if (rec.status === "paid") return { state: "already_paid", record: rec };
  if (rec.status === "verifying") return { state: "in_progress", record: rec };
  if (rec.status === "failed") return { state: "failed", record: rec };
  if (rec.status === "expired") return { state: "expired", record: rec };

  const createdMs = Date.parse(rec.createdAt);
  if (!Number.isFinite(createdMs) || Date.now() - createdMs > PENDING_PAYMENT_TTL_MS) {
    rec.status = "expired";
    rec.verifiedAt = new Date().toISOString();
    rec.note = "expired_before_callback";
    persistStore();
    return { state: "expired", record: rec };
  }

  rec.status = "verifying";
  persistStore();
  return { state: "claimed", record: rec };
}

export function releasePaymentVerification(authority: string): void {
  const rec = findPaymentByAuthority(authority);
  if (!rec || rec.status !== "verifying") return;
  rec.status = "pending";
  persistStore();
}

export function markPaymentPaid(
  authority: string,
  refId: string,
  verifiedAmountToman?: number,
): PaymentRecord | null {
  const rec = findPaymentByAuthority(authority);
  if (!rec) return null;
  if (rec.status === "paid") return rec;

  if (
    typeof verifiedAmountToman === "number" &&
    (!Number.isSafeInteger(verifiedAmountToman) || verifiedAmountToman !== rec.amountToman)
  ) {
    rec.status = "failed";
    rec.note = "amount_mismatch";
    rec.verifiedAt = new Date().toISOString();
    appendAuditEvent({
      kind: "payment_rejected",
      severity: "critical",
      actor: maskEmail(rec.email || rec.uid),
      summary: `عدم تطابق مبلغ پرداخت ${maskAuthority(authority)}`,
      persist: false,
    });
    persistStore();
    return null;
  }

  const secondsToGrant =
    rec.secondsAmount > 0
      ? rec.secondsAmount
      : getProductById(rec.productId, true)?.secondsAmount || 0;
  if (secondsToGrant <= 0) {
    rec.status = "failed";
    rec.note = "time_snapshot_missing";
    rec.verifiedAt = new Date().toISOString();
    appendAuditEvent({
      kind: "payment_rejected",
      severity: "critical",
      actor: maskEmail(rec.email || rec.uid),
      summary: `عدم تطابق زمان در تراکنش ${maskAuthority(authority)}`,
      persist: false,
    });
    persistStore();
    return null;
  }

  rec.status = "paid";
  rec.refId = String(refId || "").slice(0, 64);
  rec.verifiedAt = new Date().toISOString();

  if (rec.couponCode) {
    const store = ensureStoreLoaded();
    const coupon = Object.hasOwn(store.coupons, rec.couponCode)
      ? store.coupons[rec.couponCode]
      : undefined;
    if (coupon) {
      coupon.usedCount += 1;
    }
  }

  grantSecondsToUser(rec.uid, rec.email, secondsToGrant, rec.amountToman);
  appendAuditEvent({
    kind: "payment_verified",
    severity: "info",
    actor: maskEmail(rec.email || rec.uid),
    summary: `تأیید پرداخت +${Math.round(secondsToGrant / 60)} دقیقه (${rec.amountToman} تومان، Ref: ${rec.refId || "—"})`,
    persist: false,
  });
  persistStore();
  return rec;
}

export function markPaymentFailed(authority: string, reason = "failed"): PaymentRecord | null {
  const rec = findPaymentByAuthority(authority);
  if (!rec || rec.status === "paid") return rec;
  rec.status = "failed";
  rec.note = String(reason || "failed").slice(0, 80);
  rec.verifiedAt = new Date().toISOString();
  appendAuditEvent({
    kind: "payment_failed",
    severity: "warn",
    actor: maskEmail(rec.email || rec.uid),
    summary: `پرداخت ناموفق/لغوشده (${rec.note}, ${maskAuthority(authority)})`,
    persist: false,
  });
  persistStore();
  return rec;
}

// ===== Live FAQs (Public read + Admin CRUD) =====
function sanitizeFaq(raw: unknown): FaqItem | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  let id = String(o.id || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  if (!id || !FAQ_ID_REGEX.test(id)) {
    id = `faq_${crypto.randomBytes(4).toString("hex")}`;
  }
  const category = String(o.category || "عمومی").trim().slice(0, 48) || "عمومی";
  const question = String(o.question || "").trim().slice(0, 220);
  const answer = String(o.answer || "").trim().slice(0, 1200);
  if (!question || !answer) return null;
  const sortOrder = Number.isFinite(Number(o.sortOrder))
    ? Math.max(0, Math.min(999, Math.floor(Number(o.sortOrder))))
    : 50;
  return {
    id,
    category,
    question,
    answer,
    active: o.active !== false,
    sortOrder,
    updatedAt: typeof o.updatedAt === "string" && o.updatedAt ? o.updatedAt : new Date().toISOString(),
  };
}

export function getPublicFaqs(): FaqItem[] {
  const store = ensureStoreLoaded();
  return [...store.faqs]
    .filter((f) => f.active)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.updatedAt.localeCompare(b.updatedAt))
    .map((f) => ({ ...f }));
}

export function getAdminFaqs(): FaqItem[] {
  const store = ensureStoreLoaded();
  return [...store.faqs]
    .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt.localeCompare(a.updatedAt))
    .map((f) => ({ ...f }));
}

export function upsertFaq(input: unknown, actor: string): FaqItem | null {
  const store = ensureStoreLoaded();
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const suppliedId = typeof raw.id === "string" ? raw.id.trim().toLowerCase() : "";
  const clean = sanitizeFaq({
    ...raw,
    id: suppliedId || `faq_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
    updatedAt: new Date().toISOString(),
  });
  if (!clean) return null;
  const idx = store.faqs.findIndex((f) => f.id === clean.id);
  if (idx >= 0) {
    store.faqs[idx] = clean;
  } else {
    if (store.faqs.length >= MAX_FAQS) return null;
    store.faqs.push(clean);
  }
  appendAuditEvent({
    kind: "faq_updated",
    severity: "info",
    actor: maskEmail(actor),
    summary: `${idx >= 0 ? "ویرایش" : "افزودن"} سوال متداول: ${clean.question.slice(0, 70)}`,
    persist: false,
  });
  persistStore();
  return { ...clean };
}

export function deleteFaq(id: string, actor: string): boolean {
  const clean = String(id || "").trim().toLowerCase();
  const store = ensureStoreLoaded();
  const idx = store.faqs.findIndex((f) => f.id === clean);
  if (idx < 0) return false;
  const removed = store.faqs[idx];
  store.faqs.splice(idx, 1);
  appendAuditEvent({
    kind: "faq_updated",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `حذف سوال متداول: ${removed.question.slice(0, 70)}`,
    persist: false,
  });
  persistStore();
  return true;
}

// ===== User Notifications (strictly scoped by uid) =====
function pushUserNotification(params: {
  uid: string;
  title: string;
  message: string;
  kind: UserNotification["kind"];
  grantId?: string;
}): UserNotification {
  const store = ensureStoreLoaded();
  const notif: UserNotification = {
    id: `ntf-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    uid: params.uid,
    title: String(params.title || "").trim().slice(0, 120),
    message: String(params.message || "").trim().slice(0, 400),
    kind: params.kind,
    grantId: params.grantId,
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  if (store.notifications.length > MAX_NOTIFICATIONS) {
    store.notifications.length = MAX_NOTIFICATIONS;
  }
  return notif;
}

export function getUserNotifications(uid: string): UserNotification[] {
  const store = ensureStoreLoaded();
  return store.notifications
    .filter((n) => n.uid === uid)
    .slice(0, 40)
    .map((n) => ({ ...n }));
}

export function markUserNotificationsRead(uid: string, notificationId?: string): number {
  const store = ensureStoreLoaded();
  let updated = 0;
  for (const n of store.notifications) {
    if (n.uid !== uid || n.read) continue;
    if (!notificationId || n.id === notificationId) {
      n.read = true;
      updated += 1;
    }
  }
  if (updated > 0) persistStore();
  return updated;
}

// ===== Admin Management (minute-based adjustments with ledger + revocation + user notification) =====
export function adminUpdateUser(params: {
  uid: string;
  action: "add_minutes" | "remove_minutes" | "set_minutes";
  amount: number;
  reason?: string;
  actor: string;
}): { user: UserBillingRecord; grant: CreditGrantRecord } | null {
  if (!isSafeRecordKey(params.uid)) return null;
  const store = ensureStoreLoaded();
  const rec = Object.hasOwn(store.users, params.uid) ? store.users[params.uid] : undefined;
  if (!rec) return null;

  const mins = Math.floor(Number(params.amount));
  if (!Number.isSafeInteger(mins) || mins < 0 || mins > 50_000) return null;
  const secs = mins * 60;
  const previousSeconds = rec.secondsBalance;

  if (params.action === "add_minutes") {
    rec.secondsBalance = Math.min(MAX_SECONDS_BALANCE, rec.secondsBalance + secs);
  } else if (params.action === "remove_minutes") {
    rec.secondsBalance = Math.max(0, rec.secondsBalance - secs);
  } else if (params.action === "set_minutes") {
    rec.secondsBalance = Math.max(0, Math.min(MAX_SECONDS_BALANCE, secs));
  }

  const deltaSeconds = rec.secondsBalance - previousSeconds;
  const nowIso = new Date().toISOString();
  const cleanReason = String(params.reason || "").trim().slice(0, 240);
  rec.updatedAt = nowIso;

  const grant: CreditGrantRecord = {
    id: `gr-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    uid: rec.uid,
    email: rec.email,
    action: params.action,
    minutesAmount: mins,
    deltaSeconds,
    previousSeconds,
    newSeconds: rec.secondsBalance,
    reason: cleanReason,
    actor: maskEmail(params.actor),
    createdAt: nowIso,
    revoked: false,
    revokedAt: null,
    revokedBy: null,
  };
  store.creditGrants.unshift(grant);
  if (store.creditGrants.length > MAX_GRANTS) {
    store.creditGrants.length = MAX_GRANTS;
  }

  const deltaMinsAbs = Math.round(Math.abs(deltaSeconds) / 60);
  if (deltaSeconds > 0) {
    pushUserNotification({
      uid: rec.uid,
      title: `${deltaMinsAbs.toLocaleString("fa-IR")} دقیقه به حساب شما اضافه شد`,
      message: cleanReason
        ? `دلیل: ${cleanReason}`
        : "اعتبار زمانی توسط مدیریت آوا فلو به موجودی دائمی شما افزوده شد.",
      kind: "credit_grant",
      grantId: grant.id,
    });
  } else if (deltaSeconds < 0) {
    pushUserNotification({
      uid: rec.uid,
      title: `${deltaMinsAbs.toLocaleString("fa-IR")} دقیقه از موجودی حساب شما اصلاح شد`,
      message: cleanReason
        ? `دلیل: ${cleanReason}`
        : "موجودی زمانی حساب شما توسط مدیریت آوا فلو بازنگری و به‌روزرسانی شد.",
      kind: "info",
      grantId: grant.id,
    });
  }

  appendAuditEvent({
    kind: "admin_user_update",
    severity: "warn",
    actor: maskEmail(params.actor),
    summary: `تغییر زمان (${params.action}: ${mins} دقیقه) برای ${maskEmail(rec.email || rec.uid)} ← مانده ${Math.floor(rec.secondsBalance / 60)} دقیقه${cleanReason ? ` · ${cleanReason.slice(0, 60)}` : ""}`,
    persist: false,
  });
  persistStore();
  return { user: rec, grant: { ...grant } };
}

export function getAdminCreditGrants(): CreditGrantRecord[] {
  const store = ensureStoreLoaded();
  return store.creditGrants.slice(0, 200).map((g) => ({ ...g }));
}

export function revokeCreditGrant(
  grantId: string,
  actor: string,
  revokeReason = "",
):
  | { ok: true; grant: CreditGrantRecord; user: UserBillingRecord }
  | { ok: false; error: string } {
  const cleanId = String(grantId || "").trim();
  const store = ensureStoreLoaded();
  const grant = store.creditGrants.find((g) => g.id === cleanId);
  if (!grant) return { ok: false, error: "رکورد شارژ موردنظر پیدا نشد." };
  if (grant.revoked) return { ok: false, error: "این شارژ قبلاً لغو شده است." };
  if (grant.deltaSeconds === 0) return { ok: false, error: "این تغییر بدون اختلاف زمانی بوده و قابل لغو نیست." };

  const user = Object.hasOwn(store.users, grant.uid) ? store.users[grant.uid] : undefined;
  if (!user) return { ok: false, error: "حساب کاربری مرتبط پیدا نشد." };

  // Reverse ONLY this specific grant's delta (never ban or touch the account!)
  user.secondsBalance = Math.max(
    0,
    Math.min(MAX_SECONDS_BALANCE, user.secondsBalance - grant.deltaSeconds),
  );
  const nowIso = new Date().toISOString();
  user.updatedAt = nowIso;
  grant.revoked = true;
  grant.revokedAt = nowIso;
  grant.revokedBy = maskEmail(actor);

  const deltaMinsAbs = Math.round(Math.abs(grant.deltaSeconds) / 60);
  const cleanReason = String(revokeReason || "").trim().slice(0, 200);
  pushUserNotification({
    uid: user.uid,
    title:
      grant.deltaSeconds > 0
        ? `شارژ دستی ${deltaMinsAbs.toLocaleString("fa-IR")} دقیقه لغو شد`
        : `کسر دستی ${deltaMinsAbs.toLocaleString("fa-IR")} دقیقه بازگردانده شد`,
    message: cleanReason
      ? `توضیح: ${cleanReason} (حساب کاربری شما بدون تغییر فعال است.)`
      : "این تغییر اعتباری توسط مدیریت بازگردانی شد. حساب کاربری شما بدون هیچ محدودیتی فعال است.",
    kind: "credit_revoked",
    grantId: grant.id,
  });

  appendAuditEvent({
    kind: "grant_revoked",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `لغو شارژ دستی ${grant.id} (${grant.deltaSeconds > 0 ? "-" : "+"}${deltaMinsAbs} دقیقه) برای ${maskEmail(user.email || user.uid)} ← مانده ${Math.floor(user.secondsBalance / 60)} دقیقه`,
    persist: false,
  });
  persistStore();
  return { ok: true, grant: { ...grant }, user };
}

export function getAdminOverview() {
  const store = ensureStoreLoaded();
  const users = Object.values(store.users);
  const licenses = Object.values(store.licenses);
  const coupons = Object.values(store.coupons);

  let totalSecondsUsed = 0;
  let totalSecondsRemaining = 0;
  for (let i = 0; i < users.length; i++) {
    totalSecondsUsed += users[i].totalSecondsUsed;
    totalSecondsRemaining += users[i].secondsBalance;
  }

  let totalRevenueToman = 0;
  let paidPaymentsCount = 0;
  for (let i = 0; i < store.payments.length; i++) {
    const p = store.payments[i];
    if (p.status === "paid") {
      paidPaymentsCount += 1;
      totalRevenueToman += p.amountToman;
    }
  }

  const unusedLicensesCount = licenses.filter((l) => !l.usedByUid && !l.revoked).length;
  const activeCouponsCount = coupons.filter((c) => c.active).length;
  const activeFaqsCount = store.faqs.filter((f) => f.active).length;
  const pendingReceiptsCount = store.receipts.filter((r) => r.status === "pending").length;
  const approvedReceiptsRevenueToman = store.receipts
    .filter((r) => r.status === "approved")
    .reduce((acc, r) => acc + Math.max(0, r.amountToman || 0), 0);
  const approvedReceiptsCount = store.receipts.filter((r) => r.status === "approved").length;
  const securityWarningsCount = store.auditLog.filter(
    (s) => s.severity === "warn" || s.severity === "critical",
  ).length;

  return {
    totalUsers: users.length,
    totalSecondsRemaining,
    totalSecondsUsed,
    totalRevenueToman: totalRevenueToman + approvedReceiptsRevenueToman,
    paidPaymentsCount: paidPaymentsCount + approvedReceiptsCount,
    pendingReceiptsCount,
    unusedLicensesCount,
    activeCouponsCount,
    activeFaqsCount,
    securityWarningsCount,
    estimatedCostToman: Math.round((totalSecondsUsed / 60) * ESTIMATED_COST_PER_MIN_TOMAN),
    zarinpalConfigured: (process.env.ZARINPAL_MERCHANT_ID || "").trim().length >= 20,
    zarinpalSandbox: String(process.env.ZARINPAL_SANDBOX || "true").toLowerCase() !== "false",
  };
}

export function getAdminUsersList(): UserBillingRecord[] {
  const store = ensureStoreLoaded();
  return Object.values(store.users).sort((a, b) =>
    (b.lastActiveAt || "").localeCompare(a.lastActiveAt || ""),
  );
}

export function getAdminLicensesList(): LicenseRecord[] {
  const store = ensureStoreLoaded();
  return Object.values(store.licenses).sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || ""),
  );
}

export function getAdminPaymentsList(): PaymentRecord[] {
  const store = ensureStoreLoaded();
  return [...store.payments];
}

export function getUserPaymentsList(uid: string) {
  const store = ensureStoreLoaded();
  return store.payments
    .filter((p) => p.uid === uid)
    .slice(0, 30)
    .map((p) => ({
      id: p.id,
      productId: p.productId,
      productTitle: p.productTitle,
      minutesAmount: p.minutesAmount,
      secondsAmount: p.secondsAmount,
      originalAmountToman: p.originalAmountToman,
      discountToman: p.discountToman,
      couponCode: p.couponCode,
      amountToman: p.amountToman,
      status: p.status,
      sandbox: p.sandbox,
      refId: p.refId,
      maskedAuthority: maskAuthority(p.authority),
      createdAt: p.createdAt,
      verifiedAt: p.verifiedAt,
    }));
}

export function getAdminAuditList(): SecurityAuditEntry[] {
  const store = ensureStoreLoaded();
  return [...store.auditLog].slice(0, 200);
}

// ===== Card-to-Card / Bank Transfer Receipts (Private, Admin-Reviewed) =====
function detectImageMimeFromMagic(buf: Buffer): {
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
} | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.slice(0, 4).toString("ascii") === "RIFF" &&
    buf.slice(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

function resolveSafeReceiptPath(filename: string): string | null {
  const clean = path.basename(String(filename || ""));
  if (!/^(rcp-[0-9]{10,16}-[a-f0-9]{8})\.(jpg|png|webp)$/.test(clean)) return null;
  const resolved = path.resolve(RECEIPTS_DIR, clean);
  if (!resolved.startsWith(RECEIPTS_DIR + path.sep)) return null;
  return resolved;
}

export function getBankTransferConfig(): BankTransferConfig {
  const store = ensureStoreLoaded();
  return { ...store.bankTransferConfig };
}

export function updateBankTransferConfig(
  patch: Partial<BankTransferConfig>,
  actor: string,
): { ok: true; config: BankTransferConfig } | { ok: false; error: string } {
  const store = ensureStoreLoaded();
  const next = sanitizeBankTransferConfig({
    ...store.bankTransferConfig,
    ...patch,
    updatedAt: new Date().toISOString(),
  });
  if (next.cardNumber && next.cardNumber.length !== 16) {
    return { ok: false, error: "شماره کارت باید دقیقاً ۱۶ رقم باشد (یا خالی بگذارید)." };
  }
  if (next.iban && !/^IR[0-9]{24}$/.test(next.iban)) {
    return { ok: false, error: "شماره شبا باید با IR و دقیقاً ۲۴ رقم باشد (یا خالی بگذارید)." };
  }
  store.bankTransferConfig = next;
  appendAuditEvent({
    kind: "bank_config_updated",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `به‌روزرسانی اطلاعات کارت‌به‌کارت (${next.enabled ? "فعال" : "غیرفعال"}${next.cardNumber ? ` · ****${next.cardNumber.slice(-4)}` : ""})`,
    persist: false,
  });
  persistStore();
  return { ok: true, config: { ...next } };
}

export function createPaymentReceipt(params: {
  uid: string;
  email: string;
  productId: ProductId;
  couponCode?: string;
  trackingCode: string;
  senderCardLast4?: string;
  userNote?: string;
  imageBase64?: string;
}):
  | { ok: true; receipt: Omit<PaymentReceiptRecord, "imageFilename"> }
  | { ok: false; error: string; statusCode?: number } {
  const store = ensureStoreLoaded();
  if (!store.bankTransferConfig.enabled || !store.bankTransferConfig.cardNumber) {
    return {
      ok: false,
      error: "پرداخت کارت‌به‌کارت در حال حاضر فعال نیست. لطفاً با مدیریت تماس بگیرید یا از درگاه آنلاین استفاده کنید.",
      statusCode: 400,
    };
  }

  const product = getProductById(params.productId, false);
  if (!product) {
    return { ok: false, error: "بسته انتخاب‌شده نامعتبر یا غیرفعال است.", statusCode: 400 };
  }

  const pendingForUser = store.receipts.filter(
    (r) => r.uid === params.uid && r.status === "pending",
  ).length;
  if (pendingForUser >= MAX_PENDING_RECEIPTS_PER_USER) {
    return {
      ok: false,
      error: `حداکثر ${MAX_PENDING_RECEIPTS_PER_USER} رسید در انتظار بررسی می‌توانید همزمان داشته باشید.`,
      statusCode: 429,
    };
  }

  const trackingCode = String(params.trackingCode || "")
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim()
    .slice(0, 64);
  if (trackingCode.length < 4) {
    return { ok: false, error: "لطفاً کد پیگیری / شماره مرجع واریز را وارد کنید (حداقل ۴ کاراکتر).", statusCode: 400 };
  }

  const senderCardLast4 = String(params.senderCardLast4 || "")
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^0-9]/g, "")
    .slice(-4);
  const userNote = String(params.userNote || "").trim().slice(0, 300);

  // Authoritative server-side price + coupon calculation (never trust client price!)
  let originalAmountToman = product.amountToman;
  let discountToman = 0;
  let finalAmountToman = product.amountToman;
  let appliedCoupon: string | null = null;
  const rawCoupon = String(params.couponCode || "").trim().toUpperCase();
  if (rawCoupon) {
    const check = validateCouponForProduct(rawCoupon, product);
    if (!check.valid) {
      return { ok: false, error: check.error || "کد تخفیف معتبر نیست.", statusCode: 400 };
    }
    originalAmountToman = check.originalAmountToman;
    discountToman = check.discountToman;
    finalAmountToman = check.finalAmountToman;
    appliedCoupon = check.couponCode || rawCoupon;
  }

  const receiptId = `rcp-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  let imageFilename: string | null = null;
  let imageMime: "image/jpeg" | "image/png" | "image/webp" | null = null;

  const rawImg = typeof params.imageBase64 === "string" ? params.imageBase64.trim() : "";
  if (rawImg) {
    const base64Body = rawImg.includes(",") ? rawImg.slice(rawImg.indexOf(",") + 1) : rawImg;
    if (base64Body.length > Math.ceil(MAX_RECEIPT_IMAGE_BYTES * 1.4)) {
      return { ok: false, error: "حجم تصویر رسید باید کمتر از ۲ مگابایت باشد.", statusCode: 413 };
    }
    const buf = Buffer.from(base64Body, "base64");
    if (buf.length === 0 || buf.length > MAX_RECEIPT_IMAGE_BYTES) {
      return { ok: false, error: "تصویر رسید نامعتبر است یا حجم آن بیش از ۲ مگابایت است.", statusCode: 400 };
    }
    const detected = detectImageMimeFromMagic(buf);
    if (!detected) {
      return {
        ok: false,
        error: "فرمت تصویر رسید پشتیبانی نمی‌شود. فقط JPG، PNG یا WEBP مجاز است.",
        statusCode: 400,
      };
    }
    const fname = `${receiptId}.${detected.ext}`;
    const dest = resolveSafeReceiptPath(fname);
    if (!dest) {
      return { ok: false, error: "خطا در ذخیره‌سازی امن تصویر رسید.", statusCode: 500 };
    }
    try {
      fs.mkdirSync(RECEIPTS_DIR, { recursive: true, mode: 0o700 });
      fs.writeFileSync(dest, buf, { mode: 0o600 });
      imageFilename = fname;
      imageMime = detected.mime;
    } catch {
      return { ok: false, error: "خطا در ذخیره فایل تصویر رسید.", statusCode: 500 };
    }
  }

  ensureUserBilling(params.uid, params.email);
  const rec: PaymentReceiptRecord = {
    id: receiptId,
    uid: params.uid,
    email: params.email,
    productId: product.id,
    productTitle: product.title,
    minutesAmount: product.minutesAmount,
    secondsAmount: product.secondsAmount,
    originalAmountToman,
    discountToman,
    couponCode: appliedCoupon,
    amountToman: finalAmountToman,
    trackingCode,
    senderCardLast4,
    userNote,
    hasImage: Boolean(imageFilename),
    imageMime,
    imageFilename,
    status: "pending",
    adminNote: "",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  };

  store.receipts.unshift(rec);
  if (store.receipts.length > MAX_RECEIPTS) {
    const removed = store.receipts.splice(MAX_RECEIPTS);
    for (const old of removed) {
      if (old.imageFilename) {
        const oldPath = resolveSafeReceiptPath(old.imageFilename);
        if (oldPath && fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
        }
      }
    }
  }

  appendAuditEvent({
    kind: "receipt_submitted",
    severity: "info",
    actor: maskEmail(params.email || params.uid),
    summary: `ارسال رسید ${rec.id} برای ${rec.productTitle} (${rec.amountToman.toLocaleString("fa-IR")} تومان · پیگیری ${trackingCode.slice(0, 16)})`,
    persist: false,
  });
  persistStore();

  const { imageFilename: _hidden, ...publicRec } = rec;
  void _hidden;
  return { ok: true, receipt: publicRec };
}

export function getUserReceipts(uid: string): Omit<PaymentReceiptRecord, "imageFilename">[] {
  const store = ensureStoreLoaded();
  return store.receipts
    .filter((r) => r.uid === uid)
    .slice(0, 40)
    .map(({ imageFilename: _hidden, ...rest }) => {
      void _hidden;
      return rest;
    });
}

export function getAdminReceipts(): Omit<PaymentReceiptRecord, "imageFilename">[] {
  const store = ensureStoreLoaded();
  return store.receipts.slice(0, 300).map(({ imageFilename: _hidden, ...rest }) => {
    void _hidden;
    return rest;
  });
}

export function readReceiptImageForAdmin(receiptId: string): {
  buffer: Buffer;
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
} | null {
  const cleanId = String(receiptId || "").trim();
  if (!RECEIPT_ID_REGEX.test(cleanId)) return null;
  const store = ensureStoreLoaded();
  const rec = store.receipts.find((r) => r.id === cleanId);
  if (!rec || !rec.imageFilename) return null;
  const resolved = resolveSafeReceiptPath(rec.imageFilename);
  if (!resolved || !fs.existsSync(resolved)) return null;
  try {
    const buffer = fs.readFileSync(resolved);
    const detected = detectImageMimeFromMagic(buffer);
    if (!detected) return null;
    return { buffer, mime: detected.mime, ext: detected.ext };
  } catch {
    return null;
  }
}

export function approvePaymentReceipt(
  receiptId: string,
  actor: string,
  adminNote = "",
):
  | { ok: true; receipt: Omit<PaymentReceiptRecord, "imageFilename">; user: UserBillingRecord }
  | { ok: false; error: string } {
  const cleanId = String(receiptId || "").trim();
  if (!RECEIPT_ID_REGEX.test(cleanId)) {
    return { ok: false, error: "شناسه رسید نامعتبر است." };
  }
  const store = ensureStoreLoaded();
  const rec = store.receipts.find((r) => r.id === cleanId);
  if (!rec) return { ok: false, error: "رسید موردنظر پیدا نشد." };
  // Atomic single-approval guard: prevents double crediting
  if (rec.status !== "pending") {
    return { ok: false, error: "این رسید قبلاً بررسی شده است." };
  }

  const nowIso = new Date().toISOString();
  rec.status = "approved";
  rec.adminNote = String(adminNote || "").trim().slice(0, 240);
  rec.reviewedBy = maskEmail(actor);
  rec.reviewedAt = nowIso;

  // Increment coupon usage atomically when approved
  if (rec.couponCode && Object.hasOwn(store.coupons, rec.couponCode)) {
    const coupon = store.coupons[rec.couponCode];
    coupon.usedCount = Math.max(0, (coupon.usedCount || 0) + 1);
  }

  const user = grantSecondsToUser(rec.uid, rec.email, rec.secondsAmount, rec.amountToman);
  pushUserNotification({
    uid: rec.uid,
    title: `رسید پرداخت تأیید شد (+${rec.minutesAmount.toLocaleString("fa-IR")} دقیقه)`,
    message: rec.adminNote
      ? `${rec.productTitle} به حساب شما اضافه شد. پیام مدیریت: ${rec.adminNote}`
      : `${rec.productTitle} پس از بررسی رسید با کد پیگیری ${rec.trackingCode} به موجودی دائمی شما اضافه شد.`,
    kind: "receipt_approved",
  });

  appendAuditEvent({
    kind: "receipt_approved",
    severity: "warn",
    actor: maskEmail(actor),
    summary: `تأیید رسید ${rec.id} (+${rec.minutesAmount} دقیقه / ${rec.amountToman.toLocaleString("fa-IR")} تومان) برای ${maskEmail(rec.email || rec.uid)}`,
    persist: false,
  });
  persistStore();

  const { imageFilename: _hidden, ...publicRec } = rec;
  void _hidden;
  return { ok: true, receipt: publicRec, user };
}

export function rejectPaymentReceipt(
  receiptId: string,
  actor: string,
  adminNote = "",
):
  | { ok: true; receipt: Omit<PaymentReceiptRecord, "imageFilename"> }
  | { ok: false; error: string } {
  const cleanId = String(receiptId || "").trim();
  if (!RECEIPT_ID_REGEX.test(cleanId)) {
    return { ok: false, error: "شناسه رسید نامعتبر است." };
  }
  const store = ensureStoreLoaded();
  const rec = store.receipts.find((r) => r.id === cleanId);
  if (!rec) return { ok: false, error: "رسید موردنظر پیدا نشد." };
  if (rec.status !== "pending") {
    return { ok: false, error: "این رسید قبلاً بررسی شده است." };
  }

  const nowIso = new Date().toISOString();
  rec.status = "rejected";
  rec.adminNote = String(adminNote || "").trim().slice(0, 240);
  rec.reviewedBy = maskEmail(actor);
  rec.reviewedAt = nowIso;

  pushUserNotification({
    uid: rec.uid,
    title: "رسید پرداخت تأیید نشد",
    message: rec.adminNote
      ? `دلیل: ${rec.adminNote} (کد پیگیری: ${rec.trackingCode})`
      : `رسید مربوط به ${rec.productTitle} (کد پیگیری: ${rec.trackingCode}) قابل تأیید نبود. در صورت کسر وجه با پشتیبانی تماس بگیرید.`,
    kind: "receipt_rejected",
  });

  appendAuditEvent({
    kind: "receipt_rejected",
    severity: "info",
    actor: maskEmail(actor),
    summary: `رد رسید ${rec.id} (${rec.amountToman.toLocaleString("fa-IR")} تومان) برای ${maskEmail(rec.email || rec.uid)}${rec.adminNote ? ` · ${rec.adminNote.slice(0, 50)}` : ""}`,
    persist: false,
  });
  persistStore();

  const { imageFilename: _hidden, ...publicRec } = rec;
  void _hidden;
  return { ok: true, receipt: publicRec };
}
