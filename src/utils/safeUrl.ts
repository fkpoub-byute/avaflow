const ZARINPAL_ALLOWED_HOSTS = new Set([
  "payment.zarinpal.com",
  "www.zarinpal.com",
  "sandbox.zarinpal.com",
]);

export function safeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function safeZarinpalCheckoutUrl(raw: string | null | undefined): string | null {
  const safe = safeHttpsUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (!ZARINPAL_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (!parsed.pathname.startsWith("/pg/StartPay/")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
