import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import {
  auth,
  db,
  getAuthIdToken,
  googleProvider,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  sanitizeDocId,
} from "../firebase";
import type { AppearanceConfig } from "../types/app";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  plan: "free" | "pro";
  dailyCloudLimit: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastActiveAt?: Timestamp | null;
}

export interface ServerQuotaInfo {
  billingMode: "time";
  secondsBalance: number;
  totalSecondsUsed: number;
  totalRequests: number;
  usageByKind: {
    stt: number;
    transform: number;
    tts: number;
  };
  usageSecondsByKind: {
    stt: number;
    transform: number;
    tts: number;
  };
  totalSpentToman: number;
  zarinpalConfigured: boolean;
  zarinpalSandbox: boolean;
  isAdmin: boolean;
}

export interface CloudUsageLogItem {
  id: string;
  kind: "stt" | "transform" | "tts";
  model: string;
  durationSec: number;
  totalTokens: number;
  dayKey: string;
  createdAtMs: number;
}

export interface CloudAppearanceSlice {
  themeId: string;
  eyeStyle: string;
  ledColor: string;
  capsuleMaterial: string;
  desktopTheme: "dark" | "light";
  scale: "compact" | "standard" | "large";
  position: "top-center" | "top-right" | "top-left" | "bottom-center";
}

export interface CloudSnippetRecord {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
}

export interface CloudVocabRecord {
  id: string;
  from: string;
  to: string;
  enabled: boolean;
}

export type CloudSyncStatus = "idle" | "syncing" | "synced" | "error";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isSigningIn: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  serverQuota: ServerQuotaInfo | null;
  usageLogs: CloudUsageLogItem[];
  authError: string | null;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  updateDisplayName: (nextName: string) => Promise<boolean>;
  refreshQuota: () => Promise<void>;
  redeemLicenseCode: (
    code: string,
  ) => Promise<{ ok: true; productTitle: string } | { ok: false; error: string }>;
  loadUsageLogs: () => Promise<void>;
  recordCloudUsage: (entry: {
    kind: "stt" | "transform" | "tts";
    model: string;
    durationSec?: number;
    totalTokens?: number;
  }) => Promise<void>;
  pullAppearanceFromCloud: () => Promise<Partial<AppearanceConfig> | null>;
  syncAppearanceToCloud: (appearance: AppearanceConfig) => void;
  loadCloudSnippets: () => Promise<CloudSnippetRecord[] | null>;
  upsertCloudSnippet: (item: CloudSnippetRecord) => Promise<void>;
  removeCloudSnippet: (id: string) => Promise<void>;
  loadCloudVocab: () => Promise<CloudVocabRecord[] | null>;
  upsertCloudVocab: (item: CloudVocabRecord) => Promise<void>;
  removeCloudVocab: (id: string) => Promise<void>;
  migrateLocalDataToCloud: () => Promise<{ snippets: number; vocab: number }>;
  deleteAccountCloudData: () => Promise<boolean>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const FREE_DAILY_LIMIT = 25;

function utcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function clampStr(value: string, maxLen: number, fallback = ""): string {
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned || fallback;
}

function safeHttpsPhoto(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim().slice(0, 500);
  return /^https:\/\/.+/.test(trimmed) ? trimmed : "";
}

function pickAppearanceSlice(a: AppearanceConfig): CloudAppearanceSlice {
  const validDesktop = a.desktopTheme === "light" ? "light" : "dark";
  const validScale =
    a.scale === "compact" || a.scale === "large" ? a.scale : "standard";
  const validPos =
    a.position === "top-right" ||
    a.position === "top-left" ||
    a.position === "bottom-center"
      ? a.position
      : "top-center";

  return {
    themeId: clampStr(a.themeId || "obsidian", 40, "obsidian"),
    eyeStyle: clampStr(a.eyeStyle === "pixel" ? "pixel" : a.eyeStyle === "clock" ? "clock" : "dots", 24, "dots"),
    ledColor: clampStr(a.ledColor || "ice", 24, "ice"),
    capsuleMaterial: clampStr(a.capsuleMaterial || "glass", 24, "glass"),
    desktopTheme: validDesktop,
    scale: validScale,
    position: validPos,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [serverQuota, setServerQuota] = useState<ServerQuotaInfo | null>(null);
  const [usageLogs, setUsageLogs] = useState<CloudUsageLogItem[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const appearanceTimerRef = useRef<number | null>(null);
  const lastAppearanceJsonRef = useRef<string>("");
  const appearanceDocExistsRef = useRef<{ uid: string; exists: boolean } | null>(null);
  const pendingAppearanceRef = useRef<{ uid: string; slice: CloudAppearanceSlice; serialized: string } | null>(null);
  const profileReadyRef = useRef<string | null>(null);
  const profilePromiseRef = useRef<Promise<UserProfile | null> | null>(null);

  const ensureUserProfile = useCallback(async (u: User): Promise<UserProfile> => {
    const refPath = `users/${u.uid}`;
    const ref = doc(db, "users", u.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        await updateDoc(ref, {
          updatedAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
        });
        profileReadyRef.current = u.uid;
        return { ...data, uid: u.uid };
      }

      const fresh: UserProfile = {
        uid: u.uid,
        displayName: clampStr(u.displayName || u.email?.split("@")[0] || "کاربر آوا فلو", 100, "کاربر آوا فلو"),
        email: clampStr(u.email || "", 200),
        photoURL: safeHttpsPhoto(u.photoURL),
        plan: "free",
        dailyCloudLimit: FREE_DAILY_LIMIT,
      };
      await setDoc(ref, {
        ...fresh,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      profileReadyRef.current = u.uid;
      return fresh;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, refPath);
    }
  }, []);

  const refreshQuota = useCallback(async () => {
    const token = await getAuthIdToken();
    if (!token) {
      setServerQuota(null);
      return;
    }
    try {
      const res = await fetch("/api/account/quota", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<ServerQuotaInfo>;
      if (typeof data.secondsBalance === "number") {
        setServerQuota({
          billingMode: "time",
          secondsBalance: Math.max(0, Math.floor(data.secondsBalance || 0)),
          totalSecondsUsed: Math.max(0, Math.floor(data.totalSecondsUsed || 0)),
          totalRequests: Math.max(0, Math.floor(data.totalRequests || 0)),
          usageByKind: {
            stt: Math.max(0, Math.floor(data.usageByKind?.stt || 0)),
            transform: Math.max(0, Math.floor(data.usageByKind?.transform || 0)),
            tts: Math.max(0, Math.floor(data.usageByKind?.tts || 0)),
          },
          usageSecondsByKind: {
            stt: Math.max(0, Math.floor(data.usageSecondsByKind?.stt || 0)),
            transform: Math.max(0, Math.floor(data.usageSecondsByKind?.transform || 0)),
            tts: Math.max(0, Math.floor(data.usageSecondsByKind?.tts || 0)),
          },
          totalSpentToman: Math.max(0, Math.floor(data.totalSpentToman || 0)),
          zarinpalConfigured: Boolean(data.zarinpalConfigured),
          zarinpalSandbox: Boolean(data.zarinpalSandbox ?? true),
          isAdmin: Boolean(data.isAdmin),
        });
      }
    } catch {
      // network errors leave previous quota intact
    }
  }, []);

  const redeemLicenseCode = useCallback(
    async (
      code: string,
    ): Promise<{ ok: true; productTitle: string } | { ok: false; error: string }> => {
      const token = await getAuthIdToken();
      if (!token) {
        return { ok: false, error: "ابتدا وارد حساب کاربری خود شوید." };
      }
      try {
        const res = await fetch("/api/licenses/redeem", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          product?: { title?: string };
          quota?: ServerQuotaInfo;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || "فعال‌سازی کد انجام نشد." };
        }
        if (data.quota) {
          setServerQuota(data.quota);
        } else {
          void refreshQuota();
        }
        return { ok: true, productTitle: data.product?.title || "بسته انتخابی" };
      } catch {
        return { ok: false, error: "خطا در ارتباط با سرور. دوباره تلاش کنید." };
      }
    },
    [refreshQuota],
  );

  const loadUsageLogs = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setUsageLogs([]);
      return;
    }
    const path = `users/${uid}/usageLogs`;
    try {
      const q = query(
        collection(db, "users", uid, "usageLogs"),
        where("ownerId", "==", uid),
        orderBy("createdAt", "desc"),
        limit(25),
      );
      const snap = await getDocs(q);
      const items: CloudUsageLogItem[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const ts = raw.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          kind: raw.kind === "transform" || raw.kind === "tts" ? raw.kind : "stt",
          model: String(raw.model || "cloud-default"),
          durationSec: Number(raw.durationSec || 0),
          totalTokens: Number(raw.totalTokens || 0),
          dayKey: String(raw.dayKey || ""),
          createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      setUsageLogs(items);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        profileReadyRef.current = null;
        profilePromiseRef.current = null;
        setProfile(null);
        setServerQuota(null);
        setUsageLogs([]);
        setSyncStatus("idle");
        lastAppearanceJsonRef.current = "";
        appearanceDocExistsRef.current = null;
        pendingAppearanceRef.current = null;
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      setSyncStatus("syncing");
      const p = ensureUserProfile(nextUser)
        .then((ensured) => {
          profileReadyRef.current = nextUser.uid;
          setProfile(ensured);
          setLastSyncedAt(Date.now());
          setSyncStatus("synced");
          void refreshQuota();
          void loadUsageLogs().catch(() => {});
          return ensured;
        })
        .catch((err) => {
          profileReadyRef.current = null;
          setSyncStatus("error");
          setAuthError(
            err instanceof Error && err.message.includes("Quota exceeded")
              ? "سهمیه روزانه دیتابیس موقتاً پر شده است."
              : "خطا در همگام‌سازی پروفایل کاربری.",
          );
          return null;
        });
      profilePromiseRef.current = p;
      await p;
    });
    return () => {
      unsub();
      if (appearanceTimerRef.current !== null) {
        window.clearTimeout(appearanceTimerRef.current);
      }
    };
  }, [ensureUserProfile, loadUsageLogs, refreshQuota]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setAuthError(null);
      } else if (code === "auth/popup-blocked") {
        setAuthError("مرورگر پنجره ورود Google را مسدود کرد. لطفاً اجازه بازشدن پاپ‌آپ بدهید.");
      } else {
        setAuthError("ورود با حساب گوگل انجام نشد. لطفاً دوباره تلاش کنید.");
      }
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (appearanceTimerRef.current !== null) {
      window.clearTimeout(appearanceTimerRef.current);
      appearanceTimerRef.current = null;
    }
    await signOut(auth);
  }, []);

  const updateDisplayName = useCallback(async (nextName: string): Promise<boolean> => {
    const u = auth.currentUser;
    const clean = nextName.trim().slice(0, 100);
    if (!u || !clean) return false;
    const refPath = `users/${u.uid}`;
    try {
      setSyncStatus("syncing");
      await updateDoc(doc(db, "users", u.uid), {
        displayName: clean,
        updatedAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      await updateProfile(u, { displayName: clean }).catch(() => {});
      setProfile((prev) => (prev ? { ...prev, displayName: clean } : prev));
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
      return true;
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.UPDATE, refPath);
    }
  }, []);

  const recordCloudUsage = useCallback(
    async (entry: {
      kind: "stt" | "transform" | "tts";
      model: string;
      durationSec?: number;
      totalTokens?: number;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const logId = sanitizeDocId(`log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
      const refPath = `users/${uid}/usageLogs/${logId}`;
      const durationSec = Math.max(0, Math.min(7200, Number(entry.durationSec || 0)));
      const totalTokens = Math.max(0, Math.min(500000, Math.round(Number(entry.totalTokens || 0))));
      const payload = {
        ownerId: uid,
        kind: entry.kind,
        model: clampStr(entry.model || "cloud-default", 80, "cloud-default"),
        durationSec,
        totalTokens,
        dayKey: utcDayKey(),
        createdAt: serverTimestamp(),
      };
      try {
        if (profileReadyRef.current !== uid && profilePromiseRef.current) {
          await profilePromiseRef.current;
        }
        if (profileReadyRef.current !== uid) return;
        await setDoc(doc(db, "users", uid, "usageLogs", logId), payload);
        setUsageLogs((prev) => [
          {
            id: logId,
            kind: entry.kind,
            model: payload.model,
            durationSec,
            totalTokens,
            dayKey: payload.dayKey,
            createdAtMs: Date.now(),
          },
          ...prev,
        ].slice(0, 25));
        void refreshQuota();
      } catch (error) {
        console.error("Failed to record cloud usage:", error);
      }
    },
    [refreshQuota],
  );

  const flushAppearanceWrite = useCallback(
    async (activeUid: string, slice: CloudAppearanceSlice, serialized: string) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        pendingAppearanceRef.current = { uid: activeUid, slice, serialized };
        setSyncStatus("idle");
        return;
      }
      if (profileReadyRef.current !== activeUid && profilePromiseRef.current) {
        await profilePromiseRef.current;
      }
      if (profileReadyRef.current !== activeUid) return;
      const refPath = `users/${activeUid}/settings/appearance`;
      const ref = doc(db, "users", activeUid, "settings", "appearance");
      try {
        setSyncStatus("syncing");
        const known =
          appearanceDocExistsRef.current?.uid === activeUid
            ? appearanceDocExistsRef.current.exists
            : undefined;
        if (known === true) {
          try {
            await updateDoc(ref, {
              ...slice,
              updatedAt: serverTimestamp(),
            });
          } catch (updErr) {
            const code = String((updErr as { code?: string })?.code || "");
            if (code === "not-found") {
              await setDoc(ref, {
                ownerId: activeUid,
                ...slice,
                updatedAt: serverTimestamp(),
              });
              appearanceDocExistsRef.current = { uid: activeUid, exists: true };
            } else {
              throw updErr;
            }
          }
        } else if (known === false) {
          await setDoc(ref, {
            ownerId: activeUid,
            ...slice,
            updatedAt: serverTimestamp(),
          });
          appearanceDocExistsRef.current = { uid: activeUid, exists: true };
        } else {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            appearanceDocExistsRef.current = { uid: activeUid, exists: true };
            await updateDoc(ref, {
              ...slice,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: activeUid,
              ...slice,
              updatedAt: serverTimestamp(),
            });
            appearanceDocExistsRef.current = { uid: activeUid, exists: true };
          }
        }
        pendingAppearanceRef.current = null;
        lastAppearanceJsonRef.current = serialized;
        setLastSyncedAt(Date.now());
        setSyncStatus("synced");
      } catch (error) {
        if (isOfflineFirestoreError(error)) {
          pendingAppearanceRef.current = { uid: activeUid, slice, serialized };
          setSyncStatus("idle");
          return;
        }
        setSyncStatus("error");
        console.error("Sync appearance failed:", refPath, error);
      }
    },
    [],
  );

  // Retry any deferred appearance sync when browser reconnects
  useEffect(() => {
    const onOnline = () => {
      const pending = pendingAppearanceRef.current;
      if (pending && auth.currentUser?.uid === pending.uid) {
        void flushAppearanceWrite(pending.uid, pending.slice, pending.serialized);
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushAppearanceWrite]);

  const pullAppearanceFromCloud = useCallback(async (): Promise<Partial<AppearanceConfig> | null> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return null;
    if (typeof navigator !== "undefined" && !navigator.onLine) return null;
    if (profileReadyRef.current !== uid && profilePromiseRef.current) {
      await profilePromiseRef.current;
    }
    if (profileReadyRef.current !== uid) return null;
    try {
      const snap = await getDoc(doc(db, "users", uid, "settings", "appearance"));
      appearanceDocExistsRef.current = { uid, exists: snap.exists() };
      if (!snap.exists()) return null;
      const raw = snap.data() as CloudAppearanceSlice;
      const slice: CloudAppearanceSlice = {
        themeId: raw.themeId,
        eyeStyle: raw.eyeStyle,
        ledColor: raw.ledColor,
        capsuleMaterial: raw.capsuleMaterial,
        desktopTheme: raw.desktopTheme,
        scale: raw.scale,
        position: raw.position,
      };
      lastAppearanceJsonRef.current = JSON.stringify(slice);
      return slice as Partial<AppearanceConfig>;
    } catch (error) {
      if (!isOfflineFirestoreError(error)) {
        console.error("Pull appearance skipped:", error);
      }
      return null;
    }
  }, []);

  const syncAppearanceToCloud = useCallback(
    (appearance: AppearanceConfig) => {
      const uid = auth.currentUser?.uid;
      if (!uid || profileReadyRef.current !== uid) return;
      const slice = pickAppearanceSlice(appearance);
      const serialized = JSON.stringify(slice);
      if (serialized === lastAppearanceJsonRef.current) return;

      if (appearanceTimerRef.current !== null) {
        window.clearTimeout(appearanceTimerRef.current);
      }
      appearanceTimerRef.current = window.setTimeout(() => {
        const activeUid = auth.currentUser?.uid;
        if (!activeUid) return;
        void flushAppearanceWrite(activeUid, slice, serialized);
      }, 1500);
    },
    [flushAppearanceWrite],
  );

  const loadCloudSnippets = useCallback(async (): Promise<CloudSnippetRecord[] | null> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return null;
    const refPath = `users/${uid}/snippets`;
    try {
      const q = query(
        collection(db, "users", uid, "snippets"),
        where("ownerId", "==", uid),
        limit(100),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: String(raw.title || ""),
          body: String(raw.body || ""),
          pinned: Boolean(raw.pinned),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, refPath);
    }
  }, []);

  const upsertCloudSnippet = useCallback(async (item: CloudSnippetRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docId = sanitizeDocId(item.id, "snip");
    const ref = doc(db, "users", uid, "snippets", docId);
    const refPath = `users/${uid}/snippets/${docId}`;
    const title = clampStr(item.title, 120, "عبارت");
    const body = clampStr(item.body, 4000, "-");
    try {
      setSyncStatus("syncing");
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          title,
          body,
          pinned: Boolean(item.pinned),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          title,
          body,
          pinned: Boolean(item.pinned),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.WRITE, refPath);
    }
  }, []);

  const removeCloudSnippet = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docId = sanitizeDocId(id, "snip");
    const refPath = `users/${uid}/snippets/${docId}`;
    try {
      await deleteDoc(doc(db, "users", uid, "snippets", docId));
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.DELETE, refPath);
    }
  }, []);

  const loadCloudVocab = useCallback(async (): Promise<CloudVocabRecord[] | null> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return null;
    const refPath = `users/${uid}/vocab`;
    try {
      const q = query(
        collection(db, "users", uid, "vocab"),
        where("ownerId", "==", uid),
        limit(150),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          from: String(raw.from || ""),
          to: String(raw.to || ""),
          enabled: Boolean(raw.enabled),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, refPath);
    }
  }, []);

  const upsertCloudVocab = useCallback(async (item: CloudVocabRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docId = sanitizeDocId(item.id, "voc");
    const ref = doc(db, "users", uid, "vocab", docId);
    const refPath = `users/${uid}/vocab/${docId}`;
    const from = clampStr(item.from, 120, "");
    const to = clampStr(item.to, 120, "");
    if (!from || !to) return;
    try {
      setSyncStatus("syncing");
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          from,
          to,
          enabled: Boolean(item.enabled),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          from,
          to,
          enabled: Boolean(item.enabled),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.WRITE, refPath);
    }
  }, []);

  const removeCloudVocab = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docId = sanitizeDocId(id, "voc");
    const refPath = `users/${uid}/vocab/${docId}`;
    try {
      await deleteDoc(doc(db, "users", uid, "vocab", docId));
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.DELETE, refPath);
    }
  }, []);

  const migrateLocalDataToCloud = useCallback(async (): Promise<{
    snippets: number;
    vocab: number;
  }> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return { snippets: 0, vocab: 0 };
    let migratedSnippets = 0;
    let migratedVocab = 0;
    try {
      setSyncStatus("syncing");
      const batch = writeBatch(db);

      const rawSnippets = window.localStorage.getItem("ava_snippets_v1");
      if (rawSnippets) {
        const parsed = JSON.parse(rawSnippets);
        if (Array.isArray(parsed)) {
          for (const item of parsed.slice(0, 40)) {
            if (!item || typeof item.title !== "string" || typeof item.body !== "string") continue;
            const title = clampStr(item.title, 120);
            const body = clampStr(item.body, 4000);
            if (!title || !body) continue;
            const docId = sanitizeDocId(String(item.id || `snip-${migratedSnippets}`), "snip");
            batch.set(doc(db, "users", uid, "snippets", docId), {
              ownerId: uid,
              title,
              body,
              pinned: Boolean(item.pinned),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            migratedSnippets++;
          }
        }
      }

      const rawVocab = window.localStorage.getItem("ava_vocab_v1");
      if (rawVocab) {
        const parsed = JSON.parse(rawVocab);
        if (Array.isArray(parsed)) {
          for (const item of parsed.slice(0, 60)) {
            if (!item || typeof item.from !== "string" || typeof item.to !== "string") continue;
            const from = clampStr(item.from, 120);
            const to = clampStr(item.to, 120);
            if (!from || !to) continue;
            const docId = sanitizeDocId(String(item.id || `voc-${migratedVocab}`), "voc");
            batch.set(doc(db, "users", uid, "vocab", docId), {
              ownerId: uid,
              from,
              to,
              enabled: Boolean(item.enabled ?? true),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            migratedVocab++;
          }
        }
      }

      if (migratedSnippets > 0 || migratedVocab > 0) {
        await batch.commit();
      }
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");
      return { snippets: migratedSnippets, vocab: migratedVocab };
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  const deleteAccountCloudData = useCallback(async (): Promise<boolean> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return false;
    try {
      setSyncStatus("syncing");
      const subcollections = ["snippets", "vocab", "usageLogs", "settings"] as const;
      for (const sub of subcollections) {
        const q = query(
          collection(db, "users", uid, sub),
          where("ownerId", "==", uid),
          limit(100),
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(doc(db, "users", uid));
      await signOut(auth);
      return true;
    } catch (error) {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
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
      recordCloudUsage,
      pullAppearanceFromCloud,
      syncAppearanceToCloud,
      loadCloudSnippets,
      upsertCloudSnippet,
      removeCloudSnippet,
      loadCloudVocab,
      upsertCloudVocab,
      removeCloudVocab,
      migrateLocalDataToCloud,
      deleteAccountCloudData,
      getIdToken: getAuthIdToken,
    }),
    [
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
      recordCloudUsage,
      pullAppearanceFromCloud,
      syncAppearanceToCloud,
      loadCloudSnippets,
      upsertCloudSnippet,
      removeCloudSnippet,
      loadCloudVocab,
      upsertCloudVocab,
      removeCloudVocab,
      migrateLocalDataToCloud,
      deleteAccountCloudData,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
