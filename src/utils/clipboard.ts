/**
 * Cross-platform clipboard helper that works reliably in:
 * 1) Electron desktop overlay (via native clipboard IPC — even when unfocused)
 * 2) Modern browsers (Async Clipboard API)
 * 3) Fallback hidden textarea + execCommand("copy") for unfocused/HTTP contexts
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? "");
  if (!value) return false;

  // 1. Native Electron clipboard (always works even when window is not focused)
  if (typeof window !== "undefined" && window.avaflowDesktop?.copyText) {
    try {
      const res = await window.avaflowDesktop.copyText(value);
      if (res?.ok) return true;
    } catch {
      // fall through to browser methods
    }
  }

  // 2. Async Clipboard API
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // fall through to textarea fallback (e.g., unfocused document / iframe)
    }
  }

  // 3. Synchronous DOM fallback
  if (typeof document !== "undefined") {
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "true");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, value.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) return true;
    } catch {
      return false;
    }
  }

  return false;
}
