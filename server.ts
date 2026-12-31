import "dotenv/config";
import dns from "dns/promises";
import express from "express";
import fs from "fs";
import net from "net";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { GoogleGenAI } from "@google/genai";
import { createZipBuffer, type ZipEntry } from "./server/zip.js";
import { getElectronPackageFiles } from "./server/electronPackage.js";
import {
  MIN_ZARINPAL_TOMAN,
  adminUpdateUser,
  appendAuditEvent,
  approvePaymentReceipt,
  claimPaymentForVerification,
  createCoupon,
  createLicenses,
  createPaymentReceipt,
  createPaymentRecord,
  deleteCoupon,
  deleteFaq,
  deleteProduct,
  estimateAudioDurationSeconds,
  estimateTransformChargeSeconds,
  estimateTtsChargeSeconds,
  flushPendingPersist,
  getAdminAuditList,
  getAdminCouponsList,
  getAdminCreditGrants,
  getAdminFaqs,
  getAdminLicensesList,
  getAdminOverview,
  getAdminPaymentsList,
  getAdminReceipts,
  getAdminUsersList,
  getAllProducts,
  getBankTransferConfig,
  getProductById,
  getPublicFaqs,
  getUserNotifications,
  getUserPaymentsList,
  getUserQuotaSnapshot,
  getUserReceipts,
  markPaymentFailed,
  markPaymentPaid,
  markUserNotificationsRead,
  maskEmail,
  readReceiptImageForAdmin,
  redeemLicense,
  refundCloudUnit,
  rejectPaymentReceipt,
  releasePaymentVerification,
  reserveCloudUnit,
  revokeCreditGrant,
  revokeLicense,
  toggleCouponActive,
  updateBankTransferConfig,
  upsertFaq,
  upsertProduct,
  validateCouponForProduct,
  type ProductId,
  type QuotaReservation,
} from "./server/billingStore.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set("trust proxy", 1);

// Load Firebase projectId for IAM-free ID token verification (works on Starter Tier)
function loadFirebaseProjectId(): string {
  const candidates = [
    path.resolve(process.cwd(), "firebase-applet-config.json"),
    path.resolve(__dirname, "firebase-applet-config.json"),
    path.resolve(__dirname, "..", "firebase-applet-config.json"),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as { projectId?: string };
        if (parsed?.projectId && parsed.projectId !== "remixed-project-id") {
          return parsed.projectId;
        }
      }
    } catch {
      // continue checking next path
    }
  }
  return process.env.FIREBASE_PROJECT_ID || "";
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const adminAuth = FIREBASE_PROJECT_ID
  ? getAuth(
      getApps().length
        ? getApp()
        : initializeApp({ projectId: FIREBASE_PROJECT_ID }),
    )
  : null;

const RATE_WINDOW_MS = 60_000;
const MAX_RATE_BUCKETS = 10_000;
const AI_RATE_MAX_PER_MIN = 12;
const PROXY_RATE_MAX_PER_MIN = 30;
const LICENSE_RATE_MAX_PER_MIN = 6;
const PAY_CALLBACK_RATE_MAX_PER_MIN = 20;
const MAX_CONCURRENT_AI_PER_USER = 2;
const MAX_PROXY_RESPONSE_BYTES = 15 * 1024 * 1024;
const LICENSE_LOCKOUT_THRESHOLD = 5;
const LICENSE_LOCKOUT_WINDOW_MS = 10 * 60_000;
const LICENSE_LOCKOUT_DURATION_MS = 15 * 60_000;
const AUTHORITY_REGEX = /^[A-Za-z0-9_-]{10,80}$/;

const DEFAULT_ADMIN_EMAIL = "ali.1600.ashrafi@gmail.com";

function getAdminEmailSet(): Set<string> {
  const raw = (process.env.ADMIN_EMAILS || "").trim();
  const list = raw
    ? raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
    : [DEFAULT_ADMIN_EMAIL];
  return new Set(list);
}

function getZarinpalConfig() {
  const merchantId = (process.env.ZARINPAL_MERCHANT_ID || "").trim();
  const sandbox = String(process.env.ZARINPAL_SANDBOX || "true").toLowerCase() !== "false";
  const baseApi = sandbox
    ? "https://sandbox.zarinpal.com/pg/v4/payment"
    : "https://payment.zarinpal.com/pg/v4/payment";
  const startPayBase = sandbox
    ? "https://sandbox.zarinpal.com/pg/StartPay"
    : "https://www.zarinpal.com/pg/StartPay";
  return {
    configured: merchantId.length >= 20,
    merchantId,
    sandbox,
    baseApi,
    startPayBase,
  };
}

function getClientIp(req: express.Request): string {
  const raw = String(req.ip || req.socket?.remoteAddress || "unknown").trim();
  return raw.slice(0, 64) || "unknown";
}

function isSafeHostHeader(host: string): boolean {
  if (!host || host.length > 200) return false;
  if (/[@/\\\s\x00-\x1f]/.test(host)) return false;
  return /^[A-Za-z0-9.-]+(?::\d{1,5})?$/.test(host) || /^\[[0-9a-fA-F:]+\](?::\d{1,5})?$/.test(host);
}

function resolvePublicAppUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured && configured !== "MY_APP_URL") {
    try {
      const u = new URL(configured);
      if (u.protocol === "https:" || (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1"))) {
        return `${u.protocol}//${u.host}`;
      }
    } catch {
      // fall through to validated host header
    }
  }
  const rawHost = String(req.headers["x-forwarded-host"] || req.get("host") || `localhost:${PORT}`).split(",")[0].trim();
  const safeHost = isSafeHostHeader(rawHost) ? rawHost : `localhost:${PORT}`;
  const isLocal = /^localhost(?::\d+)?$/i.test(safeHost) || /^127\.0\.0\.1(?::\d+)?$/i.test(safeHost);
  const protoHeader = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim().toLowerCase();
  const safeProto = isLocal && protoHeader === "http" ? "http" : "https";
  return `${safeProto}://${safeHost}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isSameOriginRequest(req: express.Request): boolean {
  const origin = String(req.headers.origin || "").trim();
  if (!origin) return true; // non-browser or same-origin requests without Origin header
  try {
    const parsedOrigin = new URL(origin);
    const expected = new URL(resolvePublicAppUrl(req));
    return parsedOrigin.host.toLowerCase() === expected.host.toLowerCase();
  } catch {
    return false;
  }
}

interface AuthedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

const rateBuckets = new Map<string, number[]>();
const activeAiRequests = new Map<string, number>();
const licenseFailureTracker = new Map<string, { count: number; firstMs: number; lockedUntilMs: number }>();

// Periodic sweep to keep in-memory security maps strictly bounded
const sweepTimer = setInterval(() => {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  for (const [key, list] of rateBuckets.entries()) {
    const kept = list.filter((t) => t > cutoff);
    if (kept.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, kept);
  }
  for (const [key, entry] of licenseFailureTracker.entries()) {
    if (entry.lockedUntilMs < now && now - entry.firstMs > LICENSE_LOCKOUT_WINDOW_MS) {
      licenseFailureTracker.delete(key);
    }
  }
}, 60_000);
sweepTimer.unref?.();

function isAdminUser(user: AuthedUser | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return getAdminEmailSet().has(user.email.toLowerCase());
}

function checkRateLimit(bucketKey: string, maxPerMin: number): boolean {
  const now = Date.now();
  if (rateBuckets.size >= MAX_RATE_BUCKETS && !rateBuckets.has(bucketKey)) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }
  const cutoff = now - RATE_WINDOW_MS;
  const list = (rateBuckets.get(bucketKey) || []).filter((t) => t > cutoff);
  if (list.length >= maxPerMin) {
    rateBuckets.set(bucketKey, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(bucketKey, list);
  return true;
}

function checkLicenseLockout(key: string): number {
  const entry = licenseFailureTracker.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntilMs > now) return Math.ceil((entry.lockedUntilMs - now) / 1000);
  if (now - entry.firstMs > LICENSE_LOCKOUT_WINDOW_MS) {
    licenseFailureTracker.delete(key);
  }
  return 0;
}

function recordLicenseFailure(key: string, actor: string): boolean {
  const now = Date.now();
  const prev = licenseFailureTracker.get(key);
  if (!prev || now - prev.firstMs > LICENSE_LOCKOUT_WINDOW_MS) {
    licenseFailureTracker.set(key, { count: 1, firstMs: now, lockedUntilMs: 0 });
    return false;
  }
  prev.count += 1;
  if (prev.count >= LICENSE_LOCKOUT_THRESHOLD) {
    prev.lockedUntilMs = now + LICENSE_LOCKOUT_DURATION_MS;
    appendAuditEvent({
      kind: "license_bruteforce_block",
      severity: "critical",
      actor,
      summary: `مسدودسازی موقت تلاش مکرر کد لایسنس (${prev.count} خطا)`,
    });
    return true;
  }
  return false;
}

function clearLicenseFailures(key: string): void {
  licenseFailureTracker.delete(key);
}

async function verifyBearerUser(req: express.Request): Promise<AuthedUser | null> {
  if (!adminAuth) return null;
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token || token.length < 20 || token.length > 4096) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || typeof decoded.uid !== "string" || decoded.uid.length > 128) return null;
    if (FIREBASE_PROJECT_ID && decoded.aud !== FIREBASE_PROJECT_ID) return null;
    return {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : "",
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

async function requireSignedIn(
  req: express.Request,
  res: express.Response,
  options?: { requireVerifiedEmail?: boolean; checkOrigin?: boolean },
): Promise<AuthedUser | null> {
  if (options?.checkOrigin && !isSameOriginRequest(req)) {
    res.status(403).json({ error: "درخواست از مبدا نامعتبر رد شد.", code: "INVALID_ORIGIN" });
    return null;
  }
  const user = await verifyBearerUser(req);
  if (!user) {
    res.status(401).json({
      error: "برای انجام این عملیات لطفاً ابتدا وارد حساب کاربری خود شوید.",
      code: "AUTH_REQUIRED",
    });
    return null;
  }
  if (options?.requireVerifiedEmail && !user.emailVerified) {
    res.status(403).json({
      error: "برای انجام این عملیات، ایمیل حساب کاربری شما باید تأیید شده باشد.",
      code: "EMAIL_NOT_VERIFIED",
    });
    return null;
  }
  return user;
}

async function requireAdmin(
  req: express.Request,
  res: express.Response,
  checkOrigin = false,
): Promise<AuthedUser | null> {
  const user = await requireSignedIn(req, res, { requireVerifiedEmail: true, checkOrigin });
  if (!user) return null;
  if (!isAdminUser(user)) {
    appendAuditEvent({
      kind: "auth_denied",
      severity: "warn",
      actor: maskEmail(user.email || user.uid),
      summary: `تلاش غیرمجاز برای دسترسی به مسیر مدیریت ${req.path}`,
    });
    res.status(403).json({
      error: "دسترسی به پنل مدیریت فقط برای مدیر سیستم مجاز است.",
      code: "ADMIN_REQUIRED",
    });
    return null;
  }
  return user;
}

async function requireCloudAuth(
  req: express.Request,
  res: express.Response,
  options: { maxPerMin: number; scope: string },
): Promise<AuthedUser | null> {
  if (!isSameOriginRequest(req)) {
    res.status(403).json({ error: "درخواست از مبدا نامعتبر رد شد.", code: "INVALID_ORIGIN" });
    return null;
  }
  const user = await verifyBearerUser(req);
  if (!user) {
    res.status(401).json({
      error: "برای استفاده از سرویس ابری، لطفاً ابتدا وارد حساب کاربری خود شوید.",
      code: "AUTH_REQUIRED",
    });
    return null;
  }
  const ip = getClientIp(req);
  if (
    !checkRateLimit(`${options.scope}:u:${user.uid}`, options.maxPerMin) ||
    !checkRateLimit(`${options.scope}:ip:${ip}`, options.maxPerMin * 3)
  ) {
    res.status(429).json({
      error: "تعداد درخواست‌های شما در یک دقیقه بیش از حد مجاز است. چند لحظه صبر کنید.",
      code: "RATE_LIMITED",
    });
    return null;
  }
  return user;
}

function tryAcquireAiSlot(uid: string): boolean {
  const active = activeAiRequests.get(uid) || 0;
  if (active >= MAX_CONCURRENT_AI_PER_USER) return false;
  activeAiRequests.set(uid, active + 1);
  return true;
}

function releaseAiSlot(uid: string): void {
  const active = activeAiRequests.get(uid) || 0;
  if (active <= 1) activeAiRequests.delete(uid);
  else activeAiRequests.set(uid, active - 1);
}

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("Permissions-Policy", "microphone=(self)");
  if (req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.setHeader("Pragma", "no-cache");
  }
  next();
});

// Allow larger payloads for audio clips (base64 up to ~35MB) and form-based file downloads
app.use(express.json({ limit: "40mb" }));
app.use(express.urlencoded({ extended: false, limit: "10mb" }));

// Gracefully catch malformed JSON payloads without exposing parser stacks
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  const syntaxErr = err as { status?: number; type?: string };
  if (syntaxErr?.type === "entity.parse.failed" || syntaxErr?.status === 400) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  if (syntaxErr?.type === "entity.too.large" || syntaxErr?.status === 413) {
    return res.status(413).json({ error: "حجم درخواست بیشتر از حد مجاز است." });
  }
  return next(err);
});

// Shared standard client for text post-processing (gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for audio transcription & TTS (gemini-3.5-transcribe / gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB strict limit

const ALLOWED_AUDIO_MIME_PREFIXES = [
  "audio/webm",
  "audio/mp3",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/x-aac",
  "audio/flac",
  "audio/x-flac",
  "audio/x-ms-wma",
  "audio/amr",
];

function isDisallowedNonAudioBuffer(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true; // GIF
  if (buf[0] === 0x42 && buf[1] === 0x4d) return true; // BMP
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return true; // PDF
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return true; // WEBP
  }
  const head = buf.subarray(0, 32).toString("utf8").trimStart().toLowerCase();
  if (head.startsWith("<?xml") || head.startsWith("<svg") || head.startsWith("<!doctype html") || head.startsWith("<html")) {
    return true;
  }
  return false;
}

function normalizeMimeType(raw: string): string {
  const base = raw.split(";")[0].trim().toLowerCase();
  if (base === "audio/mpeg" || base === "audio/mp3") return "audio/mp3";
  if (base === "audio/x-wav" || base === "audio/wave") return "audio/wav";
  if (base === "audio/m4a" || base === "audio/x-m4a") return "audio/mp4";
  if (base === "audio/x-flac") return "audio/flac";
  if (base === "audio/x-aac") return "audio/aac";
  return base;
}

function getApiErrorPayload(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = e?.message || "خطای غیرمنتظره در ارتباط با سرویس تبدیل صوت.";
  const status = e?.status || e?.statusCode || 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: "سرویس ابری پیش‌فرض در این محیط پیکربندی نشده است. از پنل Secrets یا یک موتور جایگزین استفاده کنید.",
    };
  }
  if (status === 400 && /API_KEY_INVALID/i.test(rawMessage)) {
    return { status: 400, message: "کلید سرویس در پنل Settings > Secrets معتبر نیست." };
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
    return { status: 403, message: "دسترسی به سرویس رد شد. تنظیمات Settings > Secrets را بررسی کنید." };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return { status: 429, message: "محدودیت تعداد درخواست موقتاً پر شده است. چند لحظه بعد دوباره تلاش کنید." };
  }
  if (status >= 500) {
    console.error("Cloud API error:", rawMessage.slice(0, 300));
    return { status: 502, message: "خطای موقت در پردازش ابری رخ داد. لطفاً چند لحظه بعد دوباره تلاش کنید." };
  }
  return { status: status >= 400 && status < 500 ? status : 400, message: "درخواست ارسالی توسط سرویس پذیرفته نشد." };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    cloudAvailable: Boolean(process.env.GEMINI_API_KEY),
    authConfigured: Boolean(adminAuth),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/account/quota", async (req, res) => {
  const user = await verifyBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: "برای مشاهده سهمیه ابری وارد حساب کاربری شوید." });
  }
  const snapshot = getUserQuotaSnapshot(user.uid, user.email);
  const zp = getZarinpalConfig();
  return res.json({
    ...snapshot,
    zarinpalConfigured: zp.configured,
    zarinpalSandbox: zp.sandbox,
    isAdmin: isAdminUser(user),
  });
});

app.get("/api/account/notifications", async (req, res) => {
  const user = await requireSignedIn(req, res);
  if (!user) return;
  res.setHeader("Cache-Control", "no-store");
  const notifications = getUserNotifications(user.uid);
  const unreadCount = notifications.filter((n) => !n.read).length;
  return res.json({ notifications, unreadCount });
});

app.post("/api/account/notifications/read", async (req, res) => {
  const user = await requireSignedIn(req, res, { checkOrigin: true });
  if (!user) return;
  const notificationId =
    isPlainObject(req.body) && typeof req.body.id === "string" && req.body.id.trim()
      ? req.body.id.trim().slice(0, 80)
      : undefined;
  const updated = markUserNotificationsRead(user.uid, notificationId);
  return res.json({ ok: true, updated });
});

// ===== BILLING, CREDIT PACKS, COUPONS, LICENSES & ZARINPAL (IRANIAN GATEWAY) =====
app.get("/api/billing/plans", (_req, res) => {
  const zp = getZarinpalConfig();
  const bank = getBankTransferConfig();
  res.setHeader("Cache-Control", "no-store");
  return res.json({
    billingMode: "time",
    currency: "تومان",
    gateway: "zarinpal",
    zarinpalConfigured: zp.configured,
    zarinpalSandbox: zp.sandbox,
    bankTransferConfig: bank,
    products: getAllProducts(false),
  });
});

// ===== CARD-TO-CARD RECEIPT SUBMISSION (USER) =====
app.get("/api/payments/receipts/mine", async (req, res) => {
  const user = await requireSignedIn(req, res);
  if (!user) return;
  res.setHeader("Cache-Control", "no-store");
  return res.json({ receipts: getUserReceipts(user.uid) });
});

app.post("/api/payments/receipts", async (req, res) => {
  const user = await requireSignedIn(req, res, { checkOrigin: true });
  if (!user) return;
  const ip = getClientIp(req);
  if (!checkRateLimit(`rcp:u:${user.uid}`, 6) || !checkRateLimit(`rcp:ip:${ip}`, 12)) {
    return res.status(429).json({ error: "تعداد درخواست‌های ارسال رسید زیاد است. کمی صبر کنید." });
  }
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const productId = typeof req.body.productId === "string" ? req.body.productId.trim() : "";
  const couponCode = typeof req.body.couponCode === "string" ? req.body.couponCode.trim() : "";
  const trackingCode = typeof req.body.trackingCode === "string" ? req.body.trackingCode : "";
  const senderCardLast4 = typeof req.body.senderCardLast4 === "string" ? req.body.senderCardLast4 : "";
  const userNote = typeof req.body.userNote === "string" ? req.body.userNote : "";
  const imageBase64 = typeof req.body.imageBase64 === "string" ? req.body.imageBase64 : "";

  const result = createPaymentReceipt({
    uid: user.uid,
    email: user.email || "",
    productId,
    couponCode,
    trackingCode,
    senderCardLast4,
    userNote,
    imageBase64,
  });
  if (!result.ok) {
    return res.status(result.statusCode || 400).json({ error: result.error });
  }
  return res.json({ ok: true, receipt: result.receipt });
});

app.get("/api/billing/faqs", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  return res.json({ faqs: getPublicFaqs() });
});

app.post("/api/billing/coupons/validate", async (req, res) => {
  const user = await requireSignedIn(req, res, { checkOrigin: true });
  if (!user) return;
  const ip = getClientIp(req);
  if (
    !checkRateLimit(`coupon:u:${user.uid}`, 12) ||
    !checkRateLimit(`coupon:ip:${ip}`, 30)
  ) {
    return res.status(429).json({ error: "تعداد بررسی کد تخفیف بیش از حد مجاز است. چند لحظه صبر کنید." });
  }
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const productId = String(req.body.productId || "") as ProductId;
  const couponCode = String(req.body.code || "").slice(0, 40);
  const product = getProductById(productId, false);
  if (!product) {
    return res.status(400).json({ error: "بسته اعتباری انتخاب‌شده معتبر نیست." });
  }
  const result = validateCouponForProduct(couponCode, product);
  if (!result.valid) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post("/api/licenses/redeem", async (req, res) => {
  const user = await requireSignedIn(req, res, { requireVerifiedEmail: true, checkOrigin: true });
  if (!user) return;
  const ip = getClientIp(req);
  const uidLockKey = `u:${user.uid}`;
  const ipLockKey = `ip:${ip}`;
  const lockSec = Math.max(checkLicenseLockout(uidLockKey), checkLicenseLockout(ipLockKey));
  if (lockSec > 0) {
    return res.status(429).json({
      error: `به دلیل تلاش‌های ناموفق مکرر، امکان بررسی کد تا ${Math.ceil(lockSec / 60)} دقیقه دیگر مسدود است.`,
    });
  }
  if (
    !checkRateLimit(`license:u:${user.uid}`, LICENSE_RATE_MAX_PER_MIN) ||
    !checkRateLimit(`license:ip:${ip}`, LICENSE_RATE_MAX_PER_MIN * 2)
  ) {
    return res.status(429).json({ error: "تعداد تلاش بیش از حد مجاز است. یک دقیقه صبر کنید." });
  }
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const rawCode = String(req.body.code || "").slice(0, 64);
  const result = redeemLicense(rawCode, user.uid, user.email);
  if (!result.ok) {
    recordLicenseFailure(uidLockKey, maskEmail(user.email || user.uid));
    recordLicenseFailure(ipLockKey, `ip:${ip}`);
    return res.status(400).json({ error: result.error });
  }
  clearLicenseFailures(uidLockKey);
  clearLicenseFailures(ipLockKey);
  const zp = getZarinpalConfig();
  return res.json({
    ok: true,
    product: result.product,
    quota: {
      ...result.snapshot,
      zarinpalConfigured: zp.configured,
      zarinpalSandbox: zp.sandbox,
      isAdmin: isAdminUser(user),
    },
  });
});

app.get("/api/payments/history", async (req, res) => {
  const user = await requireSignedIn(req, res);
  if (!user) return;
  return res.json({ payments: getUserPaymentsList(user.uid) });
});

app.post("/api/payments/zarinpal/request", async (req, res) => {
  const user = await requireSignedIn(req, res, { requireVerifiedEmail: true, checkOrigin: true });
  if (!user) return;

  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const productId = String(req.body.productId || "") as ProductId;
  const rawCouponCode = typeof req.body.couponCode === "string" ? req.body.couponCode.trim().slice(0, 40) : "";
  const product = getProductById(productId, false);
  if (!product) {
    return res.status(400).json({ error: "بسته اعتباری انتخاب‌شده معتبر نیست." });
  }

  // Server-authoritative coupon validation (never trust client-supplied prices)
  let finalAmountToman = product.amountToman;
  let discountToman = 0;
  let appliedCouponCode: string | null = null;
  if (rawCouponCode) {
    const check = validateCouponForProduct(rawCouponCode, product);
    if (!check.valid) {
      return res.status(400).json({ error: check.error || "کد تخفیف معتبر نیست." });
    }
    finalAmountToman = check.finalAmountToman;
    discountToman = check.discountToman;
    appliedCouponCode = check.couponCode || null;
  }

  if (!Number.isSafeInteger(finalAmountToman) || finalAmountToman < MIN_ZARINPAL_TOMAN) {
    return res.status(400).json({ error: "مبلغ نهایی پرداخت نامعتبر است." });
  }

  const zp = getZarinpalConfig();
  if (!zp.configured) {
    return res.status(503).json({
      configured: false,
      error: "درگاه زرین‌پال هنوز پیکربندی نشده است. کد مرچنت را در Settings > Secrets با نام ZARINPAL_MERCHANT_ID ثبت کنید.",
    });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(`pay:u:${user.uid}`, 5) || !checkRateLimit(`pay:ip:${ip}`, 12)) {
    return res.status(429).json({ error: "لطفاً چند لحظه صبر کنید و دوباره اقدام به پرداخت کنید." });
  }

  try {
    const callbackUrl = `${resolvePublicAppUrl(req)}/api/payments/zarinpal/callback`;
    const amountRial = finalAmountToman * 10; // Zarinpal v4 defaults to Rials
    if (!Number.isSafeInteger(amountRial) || amountRial <= 0) {
      return res.status(400).json({ error: "مبلغ پرداخت نامعتبر است." });
    }
    const description = `خرید ${product.title}${appliedCouponCode ? ` (کد ${appliedCouponCode})` : ""} — آوا فلو (${user.uid.slice(0, 8)})`;

    const zpRes = await fetch(`${zp.baseApi}/request.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        merchant_id: zp.merchantId,
        amount: amountRial,
        callback_url: callbackUrl,
        description,
        metadata: user.email ? { email: user.email } : undefined,
      }),
    });

    const data = (await zpRes.json().catch(() => ({}))) as {
      data?: { code?: number; authority?: string; message?: string };
      errors?: { message?: string };
    };

    const authority = String(data?.data?.authority || "").trim();
    if (data?.data?.code !== 100 || !AUTHORITY_REGEX.test(authority)) {
      console.error("Zarinpal request rejected:", data?.data?.code, data?.errors?.message || data?.data?.message || "");
      return res.status(502).json({ error: "اتصال به درگاه زرین‌پال ناموفق بود. لطفاً چند لحظه دیگر تلاش کنید." });
    }

    createPaymentRecord({
      authority,
      uid: user.uid,
      email: user.email,
      productId: product.id,
      productTitle: product.title,
      minutesAmount: product.minutesAmount,
      secondsAmount: product.secondsAmount,
      originalAmountToman: product.amountToman,
      discountToman,
      couponCode: appliedCouponCode,
      amountToman: finalAmountToman,
      sandbox: zp.sandbox,
    });

    return res.json({
      ok: true,
      authority,
      finalAmountToman,
      discountToman,
      couponCode: appliedCouponCode,
      paymentUrl: `${zp.startPayBase}/${encodeURIComponent(authority)}`,
      sandbox: zp.sandbox,
    });
  } catch (err) {
    console.error("Zarinpal request error:", err instanceof Error ? err.message : "unknown");
    return res.status(502).json({ error: "خطا در برقراری ارتباط با زرین‌پال. لطفاً مجدداً تلاش کنید." });
  }
});

app.get("/api/payments/zarinpal/callback", async (req, res) => {
  const ip = getClientIp(req);
  const appUrl = resolvePublicAppUrl(req);
  if (!checkRateLimit(`paycb:ip:${ip}`, PAY_CALLBACK_RATE_MAX_PER_MIN)) {
    return res.redirect(`${appUrl}/?payment=failed&reason=rate_limited`);
  }

  const authority = String(req.query.Authority || "").trim();
  const statusParam = String(req.query.Status || "").trim().toUpperCase();

  if (!AUTHORITY_REGEX.test(authority)) {
    return res.redirect(`${appUrl}/?payment=failed&reason=invalid_authority`);
  }

  const claimed = claimPaymentForVerification(authority);
  if (claimed.state === "not_found") {
    return res.redirect(`${appUrl}/?payment=failed&reason=not_found`);
  }
  if (claimed.state === "already_paid") {
    return res.redirect(`${appUrl}/?payment=success&ref=${encodeURIComponent(claimed.record.refId || "")}`);
  }
  if (claimed.state === "in_progress") {
    return res.redirect(`${appUrl}/?payment=failed&reason=verification_in_progress`);
  }
  if (claimed.state === "expired") {
    return res.redirect(`${appUrl}/?payment=failed&reason=expired`);
  }
  if (claimed.state === "failed") {
    return res.redirect(`${appUrl}/?payment=failed&reason=already_failed`);
  }

  const record = claimed.record;

  if (statusParam !== "OK") {
    markPaymentFailed(authority, "canceled_by_user");
    return res.redirect(`${appUrl}/?payment=canceled`);
  }

  const zp = getZarinpalConfig();
  if (!zp.configured) {
    markPaymentFailed(authority, "gateway_unconfigured");
    return res.redirect(`${appUrl}/?payment=failed&reason=gateway_unconfigured`);
  }

  try {
    const verifyRes = await fetch(`${zp.baseApi}/verify.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        merchant_id: zp.merchantId,
        amount: record.amountToman * 10,
        authority,
      }),
    });

    const data = (await verifyRes.json().catch(() => ({}))) as {
      data?: { code?: number; ref_id?: number | string };
    };

    if (data?.data?.code === 100 || data?.data?.code === 101) {
      const refId = String(data.data.ref_id || "").trim().slice(0, 64);
      const paid = markPaymentPaid(authority, refId, record.amountToman);
      if (!paid) {
        return res.redirect(`${appUrl}/?payment=failed&reason=integrity_check_failed`);
      }
      return res.redirect(`${appUrl}/?payment=success&ref=${encodeURIComponent(refId)}`);
    }

    markPaymentFailed(authority, "verify_rejected");
    return res.redirect(`${appUrl}/?payment=failed&reason=verify_rejected`);
  } catch (err) {
    console.error("Zarinpal verify error:", err instanceof Error ? err.message : "unknown");
    // Release lock so genuine user retry can verify against Zarinpal
    releasePaymentVerification(authority);
    return res.redirect(`${appUrl}/?payment=failed&reason=network`);
  }
});

// ===== ADMIN DASHBOARD ENDPOINTS (strictly verified admin email + same-origin mutations) =====
app.get("/api/admin/overview", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json(getAdminOverview());
});

app.get("/api/admin/users", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ users: getAdminUsersList() });
});

app.post("/api/admin/users/update", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const uid = String(req.body.uid || "").trim();
  const action = String(req.body.action || "");
  const allowedActions = ["add_minutes", "remove_minutes", "set_minutes"];
  if (!uid || !allowedActions.includes(action)) {
    return res.status(400).json({ error: "عملیات درخواستی معتبر نیست." });
  }
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 50_000) {
    return res.status(400).json({ error: "مقدار زمان باید بین ۰ تا ۵۰,۰۰۰ دقیقه باشد." });
  }
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim().slice(0, 240) : "";
  const updated = adminUpdateUser({
    uid,
    action: action as "add_minutes" | "remove_minutes" | "set_minutes",
    amount: Math.floor(amount),
    reason,
    actor: admin.email || admin.uid,
  });
  if (!updated) {
    return res.status(404).json({ error: "کاربر موردنظر پیدا نشد." });
  }
  return res.json({ ok: true, user: updated.user, grant: updated.grant });
});

app.get("/api/admin/grants", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ grants: getAdminCreditGrants() });
});

app.post("/api/admin/grants/revoke", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const grantId = String(req.body.id || "").trim();
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim().slice(0, 200) : "";
  const result = revokeCreditGrant(grantId, admin.email || admin.uid, reason);
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, grant: result.grant, user: result.user });
});

app.get("/api/admin/faqs", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ faqs: getAdminFaqs() });
});

app.post("/api/admin/faqs/upsert", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const saved = upsertFaq(req.body, admin.email || admin.uid);
  if (!saved) {
    return res.status(400).json({ error: "متن سوال و پاسخ نباید خالی باشد." });
  }
  return res.json({ ok: true, faq: saved, faqs: getAdminFaqs() });
});

app.post("/api/admin/faqs/delete", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const id = String(req.body.id || "").trim();
  if (!deleteFaq(id, admin.email || admin.uid)) {
    return res.status(404).json({ error: "سوال موردنظر پیدا نشد." });
  }
  return res.json({ ok: true, faqs: getAdminFaqs() });
});

app.get("/api/admin/products", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ products: getAllProducts(true) });
});

app.post("/api/admin/products/upsert", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const saved = upsertProduct(req.body, admin.email || admin.uid);
  if (!saved) {
    return res.status(400).json({ error: "اطلاعات بسته زمانی معتبر نیست (شناسه انگلیسی، حداقل مبلغ ۱,۰۰۰ تومان و حداقل ۱ دقیقه)." });
  }
  return res.json({ ok: true, product: saved, products: getAllProducts(true) });
});

app.post("/api/admin/products/delete", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const id = String(req.body.id || "");
  if (!deleteProduct(id, admin.email || admin.uid)) {
    return res.status(400).json({ error: "امکان حذف این بسته وجود ندارد (حداقل یک بسته باید باقی بماند)." });
  }
  return res.json({ ok: true, products: getAllProducts(true) });
});

app.get("/api/admin/coupons", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ coupons: getAdminCouponsList() });
});

app.post("/api/admin/coupons/create", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const result = createCoupon({
    code: String(req.body.code || ""),
    kind: req.body.kind === "fixed" ? "fixed" : "percent",
    value: Number(req.body.value || 0),
    maxUses: req.body.maxUses === "" || req.body.maxUses === undefined || req.body.maxUses === null ? null : Number(req.body.maxUses),
    expiresAt: typeof req.body.expiresAt === "string" && req.body.expiresAt.trim() ? req.body.expiresAt.trim() : null,
    productId: typeof req.body.productId === "string" && req.body.productId.trim() ? req.body.productId.trim() : null,
    note: typeof req.body.note === "string" ? req.body.note : "",
    createdBy: admin.email || admin.uid,
  });
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, coupon: result.coupon, coupons: getAdminCouponsList() });
});

app.post("/api/admin/coupons/toggle", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const updated = toggleCouponActive(String(req.body.code || ""), Boolean(req.body.active), admin.email || admin.uid);
  if (!updated) {
    return res.status(404).json({ error: "کد تخفیف پیدا نشد." });
  }
  return res.json({ ok: true, coupon: updated });
});

app.post("/api/admin/coupons/delete", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
  }
  const ok = deleteCoupon(String(req.body.code || ""), admin.email || admin.uid);
  if (!ok) {
    return res.status(404).json({ error: "کد تخفیف پیدا نشد." });
  }
  return res.json({ ok: true });
});

app.get("/api/admin/licenses", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ licenses: getAdminLicensesList() });
});

app.post("/api/admin/licenses/create", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const productId = String(req.body.productId || "") as ProductId;
  if (!getProductById(productId, true)) {
    return res.status(400).json({ error: "نوع بسته معتبر نیست." });
  }
  const count = Number(req.body.count || 1);
  const note = String(req.body.note || "");
  const created = createLicenses({
    productId,
    count,
    note,
    createdBy: admin.email || admin.uid,
  });
  return res.json({ ok: true, licenses: created });
});

app.post("/api/admin/licenses/revoke", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const code = String(req.body.code || "");
  const ok = revokeLicense(code, admin.email || admin.uid);
  if (!ok) {
    return res.status(400).json({ error: "کد پیدا نشد یا قبلاً استفاده شده است." });
  }
  return res.json({ ok: true });
});

app.get("/api/admin/payments", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ payments: getAdminPaymentsList() });
});

app.get("/api/admin/receipts", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  res.setHeader("Cache-Control", "no-store");
  return res.json({
    receipts: getAdminReceipts(),
    bankTransferConfig: getBankTransferConfig(),
  });
});

app.post("/api/admin/bank-config", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "درخواست نامعتبر است." });
  }
  const result = updateBankTransferConfig(
    {
      enabled: typeof req.body.enabled === "boolean" ? req.body.enabled : undefined,
      bankName: typeof req.body.bankName === "string" ? req.body.bankName : undefined,
      accountHolder: typeof req.body.accountHolder === "string" ? req.body.accountHolder : undefined,
      cardNumber: typeof req.body.cardNumber === "string" ? req.body.cardNumber : undefined,
      iban: typeof req.body.iban === "string" ? req.body.iban : undefined,
      instructions: typeof req.body.instructions === "string" ? req.body.instructions : undefined,
    },
    admin.email || admin.uid,
  );
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, config: result.config });
});

app.get("/api/admin/receipts/:id/image", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const img = readReceiptImageForAdmin(String(req.params.id || ""));
  if (!img) {
    return res.status(404).json({ error: "تصویر رسید پیدا نشد." });
  }
  res.setHeader("Content-Type", img.mime);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `inline; filename="receipt.${img.ext}"`);
  return res.send(img.buffer);
});

app.post("/api/admin/receipts/:id/approve", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  const adminNote =
    isPlainObject(req.body) && typeof req.body.adminNote === "string" ? req.body.adminNote : "";
  const result = approvePaymentReceipt(
    String(req.params.id || ""),
    admin.email || admin.uid,
    adminNote,
  );
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, receipt: result.receipt, user: result.user });
});

app.post("/api/admin/receipts/:id/reject", async (req, res) => {
  const admin = await requireAdmin(req, res, true);
  if (!admin) return;
  const adminNote =
    isPlainObject(req.body) && typeof req.body.adminNote === "string" ? req.body.adminNote : "";
  const result = rejectPaymentReceipt(
    String(req.params.id || ""),
    admin.email || admin.uid,
    adminNote,
  );
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, receipt: result.receipt });
});

app.get("/api/admin/audit", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({ events: getAdminAuditList() });
});

const IGNORED_EXPORT_NAMES = new Set([
  "node_modules",
  ".git",
  ".aistudio",
  "src",
  "server",
  "dist",
  "server.mjs",
  "server.js",
  "package.json",
  "package-lock.json",
  "bun.lock",
  "tsconfig.json",
  "vite.config.ts",
  "metadata.json",
]);

function collectStaticFiles(dir: string, prefix = ""): ZipEntry[] {
  const entries: ZipEntry[] = [];
  if (!fs.existsSync(dir)) return entries;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_EXPORT_NAMES.has(dirent.name) || dirent.name.startsWith(".env")) {
      continue;
    }
    const fullPath = path.join(dir, dirent.name);
    const relName = prefix ? `${prefix}/${dirent.name}` : dirent.name;
    if (dirent.isDirectory()) {
      entries.push(...collectStaticFiles(fullPath, relName));
    } else if (dirent.isFile()) {
      if (
        dirent.name.endsWith(".map") ||
        dirent.name.endsWith(".ts") ||
        dirent.name.endsWith(".tsx")
      ) {
        continue;
      }
      entries.push({
        name: `renderer/${relName}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }
  return entries;
}

let pendingClientBuild: Promise<string> | null = null;
let cachedZip: { mtimeMs: number; buffer: Buffer } | null = null;

function findBuiltDistDir(): string | null {
  const candidates = [
    path.join(__dirname, "dist"),
    path.resolve(process.cwd(), "dist"),
  ];
  if (path.basename(__dirname) === "dist") {
    candidates.unshift(__dirname);
  }
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "index.html")) &&
      fs.existsSync(path.join(dir, "assets"))
    ) {
      return dir;
    }
  }
  return null;
}

async function ensureBuiltDistDir(): Promise<string> {
  const existing = findBuiltDistDir();
  if (existing) return existing;

  if (!pendingClientBuild) {
    pendingClientBuild = (async () => {
      const { build } = await import("vite");
      await build({
        root: process.cwd(),
        logLevel: "error",
      });
      const built = findBuiltDistDir();
      if (!built) {
        throw new Error("خروجی بیلد رابط کاربری (dist/index.html) ساخته نشد.");
      }
      return built;
    })().finally(() => {
      pendingClientBuild = null;
    });
  }
  return pendingClientBuild;
}

app.get("/api/export/windows-package", async (_req, res) => {
  try {
    const distDir = await ensureBuiltDistDir();
    const indexStat = fs.statSync(path.join(distDir, "index.html"));

    let zipBuf: Buffer;
    if (cachedZip && cachedZip.mtimeMs === indexStat.mtimeMs) {
      zipBuf = cachedZip.buffer;
    } else {
      const rendererEntries = collectStaticFiles(distDir);
      const electronEntries = getElectronPackageFiles();
      zipBuf = createZipBuffer([...electronEntries, ...rendererEntries]);
      cachedZip = { mtimeMs: indexStat.mtimeMs, buffer: zipBuf };
    }

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="AvaFlow-Windows-Desktop.zip"');
    res.setHeader("Content-Length", String(zipBuf.length));
    res.setHeader("Cache-Control", "no-store");
    return res.send(zipBuf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "خطا در ساخت پکیج دسکتاپ ویندوز.";
    console.error("[export/windows-package] error:", msg);
    return res.status(500).json({ error: msg });
  }
});

app.post("/api/export/text", (req, res) => {
  try {
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    if (content.length > 5 * 1024 * 1024) {
      return res.status(413).json({ error: "حجم فایل خروجی بیشتر از حد مجاز (۵ مگابایت) است." });
    }
    const rawName = typeof req.body?.filename === "string" ? req.body.filename : "ava-output.txt";
    const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 100) || "ava-output.txt";
    const rawMime = typeof req.body?.mime === "string" ? req.body.mime : "text/plain;charset=utf-8";
    const allowedMimes = [
      "text/plain;charset=utf-8",
      "text/markdown;charset=utf-8",
      "text/vtt;charset=utf-8",
      "application/json",
      "application/json;charset=utf-8",
    ];
    const safeMime = allowedMimes.includes(rawMime.toLowerCase()) ? rawMime : "text/plain;charset=utf-8";
    const needsBom = safeMime.startsWith("text/");
    const payload = Buffer.from((needsBom ? "\uFEFF" : "") + content, "utf8");
    res.setHeader("Content-Type", safeMime);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("Content-Length", String(payload.length));
    res.setHeader("Cache-Control", "no-store");
    return res.send(payload);
  } catch {
    return res.status(500).json({ error: "خطا در آماده‌سازی فایل خروجی." });
  }
});

function extractInteractionUsage(
  interaction: unknown,
  fallbackPromptTokens: number,
  fallbackOutputText: string,
): { promptTokens: number; completionTokens: number; totalTokens: number; estimated: boolean } {
  const obj = interaction as {
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_tokens?: number;
      input_tokens?: number;
      output_tokens?: number;
    };
  };
  const u = obj?.usage;
  if (u) {
    const p = Number(u.total_input_tokens ?? u.input_tokens ?? 0);
    const c = Number(u.total_output_tokens ?? u.output_tokens ?? 0);
    const total = Number(u.total_tokens ?? p + c);
    if (total > 0 || p > 0 || c > 0) {
      return {
        promptTokens: Math.max(0, Math.round(p)),
        completionTokens: Math.max(0, Math.round(c)),
        totalTokens: Math.max(0, Math.round(total || p + c)),
        estimated: false,
      };
    }
  }
  const hasPersian = /[\u0600-\u06FF]/.test(fallbackOutputText);
  const comp = fallbackOutputText.trim()
    ? Math.max(1, Math.ceil(fallbackOutputText.trim().length / (hasPersian ? 2.6 : 4)))
    : 0;
  return {
    promptTokens: Math.max(0, Math.round(fallbackPromptTokens)),
    completionTokens: comp,
    totalTokens: Math.max(0, Math.round(fallbackPromptTokens)) + comp,
    estimated: true,
  };
}

function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip) return true;
  if (ip.startsWith("::ffff:")) {
    return isBlockedIpAddress(ip.slice(7));
  }
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true; // multicast & reserved
    return false;
  }
  if (family === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true; // fe80::/10
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // unique local
    if (ip.startsWith("ff")) return true; // multicast
    return false;
  }
  return true;
}

async function isBlockedPrivateHost(rawUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    if (parsed.username || parsed.password) return true;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "::" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost") ||
      host === "metadata.google.internal"
    ) {
      return true;
    }
    if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
    if (net.isIP(host)) {
      return isBlockedIpAddress(host);
    }
    // Defend against DNS rebinding / internal DNS records
    const resolved = await dns.lookup(host, { all: true, verbatim: true });
    if (!resolved || resolved.length === 0) return true;
    for (const entry of resolved) {
      if (isBlockedIpAddress(entry.address)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function readResponseWithLimit(upstream: Response, maxBytes: number): Promise<Buffer | null> {
  const contentLen = Number(upstream.headers.get("content-length") || 0);
  if (contentLen > maxBytes) return null;
  if (!upstream.body) return Buffer.alloc(0);
  const reader = upstream.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

function stripBase64Prefix(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (/^data:/i.test(trimmed)) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx !== -1) {
      return trimmed.slice(commaIdx + 1).replace(/\s+/g, "");
    }
  }
  return trimmed.replace(/\s+/g, "");
}

function cleanTranscriptText(raw: string): string {
  let out = String(raw || "");
  if (!out) return "";
  const asrIdx = out.toLowerCase().lastIndexOf("<asr_text>");
  if (asrIdx !== -1) {
    out = out.slice(asrIdx + "<asr_text>".length);
  }
  return out
    .replace(/<\/?asr_text>/gi, "")
    .replace(/<\|[^|]*\|>/g, "")
    .replace(/^\s*(?:detected\s+)?language\s*[:=]?\s*[A-Za-z_-]+\s*(?:<[^>]+>)?\s*[:\-]?\s*/i, "")
    .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER|NOISE)\]/gi, "")
    .replace(/\((?:music|silence|applause|laughter|noise)\)/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const STRIPPED_PROXY_HEADERS = new Set([
  "host",
  "content-length",
  "connection",
  "cookie",
  "proxy-authorization",
  "transfer-encoding",
  "x-forwarded-for",
  "x-real-ip",
  "forwarded",
  "origin",
  "referer",
]);

app.post("/api/proxy/request", async (req, res) => {
  try {
    const authed = await requireCloudAuth(req, res, {
      maxPerMin: PROXY_RATE_MAX_PER_MIN,
      scope: "proxy",
    });
    if (!authed) return;

    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
    }

    const {
      url,
      method = "POST",
      headers = {},
      bodyType = "none",
      body,
      bodyBase64,
      audioField = "file",
      fileName = "ava-audio.webm",
      mimeType = "audio/webm",
      contentType,
      fields = {},
    } = req.body;

    if (!url || typeof url !== "string" || (await isBlockedPrivateHost(url))) {
      appendAuditEvent({
        kind: "ssrf_blocked",
        severity: "warn",
        actor: maskEmail(authed.email || authed.uid),
        summary: `مسدودسازی آدرس غیرمجاز در پروکسی`,
      });
      return res.status(400).json({ error: "آدرس مقصد نامعتبر یا محدود شده است." });
    }

    const safeMethod = ["GET", "POST", "HEAD"].includes(String(method).toUpperCase())
      ? String(method).toUpperCase()
      : "POST";

    const outHeaders: Record<string, string> = {};
    if (isPlainObject(headers)) {
      for (const [k, v] of Object.entries(headers)) {
        const cleanKey = k.replace(/[\r\n:]/g, "").trim();
        const lk = cleanKey.toLowerCase();
        if (!cleanKey || STRIPPED_PROXY_HEADERS.has(lk)) continue;
        if (v !== undefined && v !== null) {
          outHeaders[cleanKey] = String(v).replace(/[\r\n]/g, "").slice(0, 2048);
        }
      }
    }
    const lowerKeys = new Set(Object.keys(outHeaders).map((k) => k.toLowerCase()));
    if (!lowerKeys.has("user-agent")) outHeaders["User-Agent"] = "AvaFlow/3.2.0";
    if (!lowerKeys.has("accept")) outHeaders["Accept"] = "application/json, */*";

    let fetchBody: BodyInit | undefined;
    if (safeMethod !== "GET" && safeMethod !== "HEAD") {
      if (bodyType === "json") {
        outHeaders["Content-Type"] = outHeaders["Content-Type"] || "application/json";
        fetchBody = JSON.stringify(body ?? {});
      } else if (bodyType === "binary-base64" && typeof bodyBase64 === "string") {
        const cleanCt = String(contentType || mimeType || "application/octet-stream").split(";")[0].trim();
        const raw = Buffer.from(stripBase64Prefix(bodyBase64), "base64");
        if (raw.length > MAX_AUDIO_BYTES) {
          return res.status(413).json({ error: "حجم داده ارسالی نباید بیشتر از ۲۰ مگابایت باشد." });
        }
        outHeaders["Content-Type"] = cleanCt || "application/octet-stream";
        fetchBody = raw;
      } else if (bodyType === "multipart" && typeof bodyBase64 === "string") {
        delete outHeaders["Content-Type"];
        delete outHeaders["content-type"];
        const form = new FormData();
        const raw = Buffer.from(stripBase64Prefix(bodyBase64), "base64");
        if (raw.length > MAX_AUDIO_BYTES) {
          return res.status(413).json({ error: "حجم فایل ارسالی نباید بیشتر از ۲۰ مگابایت باشد." });
        }
        const cleanMime = String(mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
        const safeFileName = String(fileName || "ava-audio.webm").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "ava-audio.webm";
        const blob = new Blob([raw], { type: cleanMime });
        form.append(String(audioField || "file").replace(/[\r\n"]/g, "").slice(0, 40), blob, safeFileName);
        if (isPlainObject(fields)) {
          for (const [fk, fv] of Object.entries(fields)) {
            if (fv !== undefined && fv !== null) {
              form.append(fk.slice(0, 60), String(fv).slice(0, 2000));
            }
          }
        }
        fetchBody = form;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    let upstream: Response;
    try {
      upstream = await fetch(url, {
        method: safeMethod,
        headers: outHeaders,
        body: fetchBody,
        redirect: "error",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const upstreamCt = (upstream.headers.get("content-type") || "application/octet-stream").toLowerCase();
    if (
      upstreamCt.includes("text/html") ||
      upstreamCt.includes("image/svg+xml") ||
      upstreamCt.includes("application/xhtml+xml")
    ) {
      return res.status(502).json({ error: "پاسخ دریافتی از سرور مقصد قالب مجاز (JSON/صوت) نیست." });
    }

    const buf = await readResponseWithLimit(upstream, MAX_PROXY_RESPONSE_BYTES);
    if (!buf) {
      return res.status(502).json({ error: "حجم پاسخ سرور مقصد بیش از حد مجاز است." });
    }
    res.status(upstream.status);
    res.setHeader("Content-Type", upstreamCt);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    return res.send(buf);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return res.status(504).json({ error: "زمان انتظار برای پاسخ سرور مقصد به پایان رسید." });
    }
    return res.status(502).json({ error: "خطا در ارتباط پروکسی با سرور مقصد." });
  }
});

app.post("/api/transcribe", async (req, res) => {
  const startedAt = Date.now();
  let reservation: QuotaReservation | null = null;
  let slotUid: string | null = null;
  try {
    const authed = await requireCloudAuth(req, res, {
      maxPerMin: AI_RATE_MAX_PER_MIN,
      scope: "stt",
    });
    if (!authed) return;

    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
    }

    const {
      audioBase64,
      mimeType,
      language = "auto",
      format = "plain",
      autoPunctuate = true,
      glossary = "",
      diarize = false,
      stripFillers = false,
    } = req.body;

    if (!audioBase64 || typeof audioBase64 !== "string") {
      return res.status(400).json({ error: "داده صوتی دریافت نشد." });
    }
    if (!mimeType || typeof mimeType !== "string") {
      return res.status(400).json({ error: "نوع فایل صوتی مشخص نیست." });
    }

    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_MIME_PREFIXES.includes(baseMime)) {
      return res.status(400).json({ error: `فقط فایل صوتی مجاز است. فرمت پشتیبانی نمی‌شود: ${baseMime}` });
    }

    const normalizedMime = normalizeMimeType(baseMime);
    const cleanedBase64 = stripBase64Prefix(audioBase64);

    if (cleanedBase64.length < 100) {
      return res.status(400).json({ error: "فایل صوتی خیلی کوتاه یا خالی است." });
    }

    const decodedBuf = Buffer.from(cleanedBase64, "base64");
    if (decodedBuf.length > MAX_AUDIO_BYTES) {
      return res.status(413).json({ error: "حجم فایل صوتی نباید بیشتر از ۲۰ مگابایت باشد." });
    }
    if (isDisallowedNonAudioBuffer(decodedBuf)) {
      return res.status(400).json({ error: "محتوای فایل ارسالی صوت معتبر نیست (تصویر یا سند شناسایی شد)." });
    }

    if (!tryAcquireAiSlot(authed.uid)) {
      return res.status(429).json({
        error: "درخواست قبلی شما هنوز در حال پردازش است. لطفاً چند لحظه صبر کنید.",
        code: "CONCURRENCY_LIMIT",
      });
    }
    slotUid = authed.uid;

    const chargeSeconds = estimateAudioDurationSeconds(
      decodedBuf,
      normalizedMime,
      req.body.durationSec,
    );
    const reserved = reserveCloudUnit(authed.uid, authed.email, "stt", chargeSeconds);
    if (!reserved.allowed) {
      const remSec = reserved.snapshot.secondsBalance;
      const needMin = Math.ceil(reserved.neededSeconds / 60);
      const remText = remSec >= 60 ? `${Math.floor(remSec / 60)} دقیقه و ${remSec % 60} ثانیه` : `${remSec} ثانیه`;
      return res.status(429).json({
        error: `زمان ابری حساب شما کافی نیست (موجودی: ${remText}، نیاز برای این فایل: حدود ${needMin} دقیقه). از بخش «طرح و ارتقا» یک بسته دائمی تهیه کنید.`,
        code: "QUOTA_EXCEEDED",
      });
    }
    reservation = reserved.reservation;

    const safeLang = language === "en-US" ? "en-US" : language === "fa-IR" ? "fa-IR" : "auto";
    const instructions: string[] = [
      "Transcribe accurately. Return ONLY the transcript text with no tags, headers, labels, or commentary.",
      safeLang === "en-US"
        ? "Language: English."
        : safeLang === "fa-IR"
          ? "Primary language: Persian (Farsi). Keep spoken English words/brands/tech terms in Latin script (e.g., API, GitHub, React)."
          : "Auto-detect Persian or English. For mixed speech, write Persian in Persian script, keep English terms/brands/tech words in Latin script (e.g., API, GitHub, React), and write ALL spoken numbers as digits (e.g., 123, 2026, 15%).",
      "Always format spoken numbers, dates, percentages, and prices as numeric digits rather than spelling them out.",
    ];
    if (autoPunctuate) {
      instructions.push("Include proper natural punctuation and paragraph breaks.");
    } else {
      instructions.push("Keep punctuation minimal and raw.");
    }
    if (stripFillers) {
      instructions.push("Remove filler words, stutters, and vocal hesitations (like um, uh, ام، آها، چیزه).");
    }
    if (diarize) {
      instructions.push("If multiple speakers exist, label them cleanly (e.g., گوینده ۱: / Speaker 1:).");
    }
    if (format === "srt") {
      instructions.push("Format the output strictly as valid SRT subtitles with sequential numbers and HH:MM:SS,mmm --> HH:MM:SS,mmm timestamps.");
    } else if (format === "vtt") {
      instructions.push("Format the output strictly as valid WebVTT subtitles starting with WEBVTT.");
    } else if (format === "timestamps") {
      instructions.push("Prefix each sentence or segment with [MM:SS] timestamps.");
    }
    if (typeof glossary === "string" && glossary.trim().length > 0) {
      instructions.push(`Pay special attention to spelling these custom terms accurately: ${glossary.trim().slice(0, 600)}.`);
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: cleanedBase64,
          mime_type: normalizedMime,
        },
        {
          type: "text",
          text: instructions.join(" "),
        },
      ],
      store: false,
    });

    const text = cleanTranscriptText(interaction.output_text || "");
    const latencyMs = Date.now() - startedAt;
    const estAudioTokens = Math.max(15, Math.round((cleanedBase64.length * 0.75) / 600));
    const usage = extractInteractionUsage(interaction, estAudioTokens, text);
    reservation = null; // committed on success

    return res.json({
      text,
      latencyMs,
      engine: "cloud-default",
      model: "gemini-3.5-transcribe",
      chargedSeconds: chargeSeconds,
      usage,
    });
  } catch (err) {
    if (reservation) refundCloudUnit(reservation);
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  } finally {
    if (slotUid) releaseAiSlot(slotUid);
  }
});

app.post("/api/transform", async (req, res) => {
  let reservation: QuotaReservation | null = null;
  let slotUid: string | null = null;
  try {
    const authed = await requireCloudAuth(req, res, {
      maxPerMin: AI_RATE_MAX_PER_MIN,
      scope: "transform",
    });
    if (!authed) return;

    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
    }

    const { text, task, targetLang = "English" } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "متنی برای پردازش وجود ندارد." });
    }

    const allowedTasks = ["cleanup", "punctuation", "formal", "bullets", "summarize", "translate"];
    const safeTask = typeof task === "string" && allowedTasks.includes(task) ? task : "cleanup";
    const safeLang = String(targetLang || "English").replace(/[^A-Za-z\u0600-\u06FF\s-]/g, "").trim().slice(0, 40) || "English";

    if (!tryAcquireAiSlot(authed.uid)) {
      return res.status(429).json({
        error: "درخواست قبلی شما هنوز در حال پردازش است. لطفاً چند لحظه صبر کنید.",
        code: "CONCURRENCY_LIMIT",
      });
    }
    slotUid = authed.uid;

    const chargeSeconds = estimateTransformChargeSeconds(text);
    const reserved = reserveCloudUnit(authed.uid, authed.email, "transform", chargeSeconds);
    if (!reserved.allowed) {
      return res.status(429).json({
        error: `زمان ابری حساب شما کافی نیست (نیاز: ${reserved.neededSeconds} ثانیه). از بخش «طرح و ارتقا» یک بسته دائمی تهیه کنید.`,
        code: "QUOTA_EXCEEDED",
      });
    }
    reservation = reserved.reservation;

    const preserveRule =
      "Preserve English technical terms/brands in Latin script and keep numbers as digits. Output ONLY the final text with no intro or markdown fences.";
    const promptMap: Record<string, string> = {
      cleanup: `Remove filler words, stutters, false starts, and repetitions while keeping exact meaning and natural tone. ${preserveRule}`,
      punctuation: `Fix punctuation, spacing, Persian half-spaces (نیم‌فاصله), and paragraph breaks without changing wording. ${preserveRule}`,
      formal: `Rewrite clearly in a polite, formal, polished register keeping the same language and all facts. ${preserveRule}`,
      bullets: `Extract key points into concise, well-structured bullet items in the same language. ${preserveRule}`,
      summarize: `Write a crisp 2 to 4 sentence summary capturing the essential facts and decisions in the same language. ${preserveRule}`,
      translate: `Translate accurately and naturally into ${safeLang}, preserving technical terms and numbers. Output only the translation.`,
    };

    const instruction = promptMap[safeTask] || promptMap.cleanup;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: instruction,
      input: text.slice(0, 20000),
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

    const outText = (interaction.output_text || "").trim();
    const usage = extractInteractionUsage(
      interaction,
      Math.max(5, Math.ceil(text.length / 3)),
      outText,
    );
    reservation = null; // committed on success

    return res.json({
      text: outText,
      task: safeTask,
      chargedSeconds: chargeSeconds,
      usage,
    });
  } catch (err) {
    if (reservation) refundCloudUnit(reservation);
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  } finally {
    if (slotUid) releaseAiSlot(slotUid);
  }
});

app.post("/api/tts", async (req, res) => {
  let reservation: QuotaReservation | null = null;
  let slotUid: string | null = null;
  try {
    const authed = await requireCloudAuth(req, res, {
      maxPerMin: AI_RATE_MAX_PER_MIN,
      scope: "tts",
    });
    if (!authed) return;

    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: "ساختار درخواست نامعتبر است." });
    }

    const { text, voice = "Kore", language = "fa-IR" } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "متنی برای خواندن صوتی وجود ندارد." });
    }

    const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
    const chosenVoice = typeof voice === "string" && allowedVoices.includes(voice) ? voice : "Kore";
    const allowedLanguages = ["fa-IR", "en-US", "ar-SA", "tr-TR", "de-DE", "fr-FR"];
    const chosenLang =
      typeof language === "string" && allowedLanguages.includes(language) ? language : "fa-IR";

    if (!tryAcquireAiSlot(authed.uid)) {
      return res.status(429).json({
        error: "درخواست قبلی شما هنوز در حال پردازش است. لطفاً چند لحظه صبر کنید.",
        code: "CONCURRENCY_LIMIT",
      });
    }
    slotUid = authed.uid;

    const chargeSeconds = estimateTtsChargeSeconds(text);
    const reserved = reserveCloudUnit(authed.uid, authed.email, "tts", chargeSeconds);
    if (!reserved.allowed) {
      return res.status(429).json({
        error: `زمان ابری حساب شما کافی نیست (نیاز: ${reserved.neededSeconds} ثانیه). از بخش «طرح و ارتقا» یک بسته دائمی تهیه کنید.`,
        code: "QUOTA_EXCEEDED",
      });
    }
    reservation = reserved.reservation;

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: text.trim().slice(0, 3000),
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: chosenLang,
            voice: chosenVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      refundCloudUnit(reservation);
      reservation = null;
      return res.status(502).json({ error: "خروجی صوتی تولید نشد." });
    }

    const usage = extractInteractionUsage(
      interaction,
      Math.max(5, Math.ceil(text.trim().length / 3)),
      "",
    );
    reservation = null; // committed on success

    return res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      chargedSeconds: chargeSeconds,
      usage,
    });
  } catch (err) {
    if (reservation) refundCloudUnit(reservation);
    const payload = getApiErrorPayload(err);
    return res.status(payload.status).json({ error: payload.message });
  } finally {
    if (slotUid) releaseAiSlot(slotUid);
  }
});

const COMPRESSIBLE_MIME_MAP: Record<string, string> = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function sendStaticOptimized(
  req: express.Request,
  res: express.Response,
  filePath: string,
  immutable: boolean,
): void {
  const ext = path.extname(filePath).toLowerCase();
  const mime = COMPRESSIBLE_MIME_MAP[ext];
  res.setHeader(
    "Cache-Control",
    immutable ? "public, max-age=31536000, immutable" : "no-cache",
  );
  if (!mime) {
    res.sendFile(filePath);
    return;
  }
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  const supportsGzip = acceptEncoding.includes("gzip");
  res.setHeader("Content-Type", mime);
  res.setHeader("Vary", "Accept-Encoding");
  if (!supportsGzip || req.method === "HEAD") {
    res.sendFile(filePath);
    return;
  }
  res.setHeader("Content-Encoding", "gzip");
  const stream = fs.createReadStream(filePath);
  const gzip = zlib.createGzip({ level: 6 });
  stream.on("error", () => {
    if (!res.headersSent) res.status(404).end();
    else res.end();
  });
  gzip.on("error", () => {
    if (!res.headersSent) res.status(500).end();
    else res.end();
  });
  stream.pipe(gzip).pipe(res);
}

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    const distPrefix = distPath + path.sep;
    app.use((req, res, next) => {
      if ((req.method !== "GET" && req.method !== "HEAD") || req.path.startsWith("/api/")) {
        return next();
      }
      let decodedPath = "/";
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        return res.status(400).end();
      }
      if (decodedPath === "/" || decodedPath === "") {
        return next();
      }
      const lowerPath = decodedPath.toLowerCase();
      if (
        lowerPath === "/server.mjs" ||
        lowerPath === "/server.js" ||
        lowerPath.endsWith(".map") ||
        lowerPath.split("/").some((seg) => seg.startsWith("."))
      ) {
        return res.status(404).end();
      }
      const candidate = path.resolve(distPath, `.${decodedPath}`);
      if (!candidate.startsWith(distPrefix)) {
        return res.status(403).end();
      }
      try {
        const stat = fs.statSync(candidate);
        if (stat.isFile()) {
          const isHashedAsset = decodedPath.startsWith("/assets/");
          return sendStaticOptimized(req, res, candidate, isHashedAsset);
        }
      } catch {
        // fall through to SPA fallback
      }
      return next();
    });
    app.use(express.static(distPath, { index: false, etag: true, maxAge: "7d" }));
    app.get("*", (req, res) => {
      sendStaticOptimized(req, res, path.join(distPath, "index.html"), false);
    });
  }

  const flushAndExit = (signal?: NodeJS.Signals) => {
    try {
      flushPendingPersist();
    } finally {
      if (signal) process.exit(0);
    }
  };
  process.once("SIGTERM", () => flushAndExit("SIGTERM"));
  process.once("SIGINT", () => flushAndExit("SIGINT"));
  process.once("beforeExit", () => flushAndExit());

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Ava Island server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
