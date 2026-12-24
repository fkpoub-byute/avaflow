import type { AppearanceConfig, EngineConfig, HardwareProfile } from "../types/app";
import type { DesktopDiagnostics } from "../types/desktop";
import { getActiveEngineBadge } from "./customProvider";

export const APP_VERSION = "2.2.0";
export const SUPPORT_EMAIL = "ali.1600.ashrafi@gmail.com";
export const GITHUB_REPO_URL = "https://github.com/fkpoub-byute/avaflow";

/**
 * Strips any potential API key, bearer token, or transcript-like payload before
 * building a shareable diagnostic report.
 */
function scrubText(raw: string): string {
  return String(raw || "")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/sk-[A-Za-z0-9\-_]{10,}/g, "sk-[REDACTED]")
    .replace(/gsk_[A-Za-z0-9\-_]{10,}/g, "gsk_[REDACTED]")
    .replace(/AIza[A-Za-z0-9\-_]{15,}/g, "AIza[REDACTED]")
    .slice(0, 600);
}

export async function buildDiagnosticReportText(params: {
  engineConfig: EngineConfig;
  appearance: AppearanceConfig;
  hardware: HardwareProfile;
  lastError: string | null;
  userNote?: string;
}): Promise<string> {
  const { engineConfig, appearance, hardware, lastError, userNote } = params;
  const badge = getActiveEngineBadge(engineConfig);
  const bridge = typeof window !== "undefined" ? window.avaflowDesktop : undefined;

  let desktopInfo: DesktopDiagnostics | null = null;
  if (bridge?.getDiagnostics) {
    try {
      desktopInfo = await bridge.getDiagnostics();
    } catch {
      desktopInfo = null;
    }
  }

  let endpointHost = "-";
  try {
    if (engineConfig.customEndpoint) {
      endpointHost = new URL(engineConfig.customEndpoint).hostname;
    }
  } catch {
    endpointHost = "invalid-url";
  }

  const lines: string[] = [
    `=== Ava Flow (آوا فلو) Diagnostic Report ===`,
    `App Version: ${desktopInfo?.appVersion || APP_VERSION}`,
    `Runtime: ${bridge?.isDesktop ? "Windows Desktop (Electron)" : "Web Preview"}`,
    `Date (ISO): ${new Date().toISOString()}`,
    `OS: ${desktopInfo ? `${desktopInfo.platform} ${desktopInfo.osRelease} (${desktopInfo.arch})` : hardware.platform}`,
    `Electron: ${desktopInfo?.electronVersion || "N/A"}`,
    `CPU: ${desktopInfo?.cpuModel || "Browser"} (${desktopInfo?.cpuCores || hardware.cpuCores} cores)`,
    `RAM: ${desktopInfo ? `${desktopInfo.ramFreeGB}GB free / ${desktopInfo.ramTotalGB}GB total` : `${hardware.ramGB ?? "?"}GB`}`,
    `GPU: ${hardware.gpuRenderer}`,
    `Displays: ${desktopInfo ? `${desktopInfo.displayCount} (Primary DPI ${Math.round(desktopInfo.primaryScaleFactor * 100)}%)` : `${window.screen?.width || 0}x${window.screen?.height || 0} @ ${Math.round((window.devicePixelRatio || 1) * 100)}%`}`,
    `Auto-Start: ${desktopInfo ? (desktopInfo.autoStart ? "On" : "Off") : "N/A"}`,
    `OS SafeStorage Encryption: ${desktopInfo ? (desktopInfo.safeStorageAvailable ? "Available" : "Unavailable") : "Web"}`,
    `Active Engine: ${badge.shortLabel} (${engineConfig.activeEngine})`,
    `Language: ${engineConfig.language}`,
    `Custom Endpoint Host: ${endpointHost} (Keys & tokens excluded)`,
    `Local Model ID: ${engineConfig.localModelId || "-"}`,
    `Theme: ${appearance.themeId} (Auto Jalali: ${appearance.autoCalendarTheme ? "On" : "Off"})`,
    `Hotkey: ${appearance.hotkeyAccelerator || appearance.hotkeyLabel}`,
    `Auto-Type Enabled: ${appearance.autoTypeEnabled !== false ? "On" : "Off"}`,
    `Auto Fullscreen Hide: ${appearance.autoHideFullscreen ? "On" : "Off"}`,
    `Excluded Apps Count: ${(appearance.excludedApps || []).length}`,
    `Last Error: ${scrubText(lastError || desktopInfo?.lastError || "None")}`,
  ];

  if (userNote && userNote.trim()) {
    lines.push(`User Note: ${scrubText(userNote.trim())}`);
  }

  if (desktopInfo?.recentEvents && desktopInfo.recentEvents.length > 0) {
    lines.push(`--- Recent Events (No audio/transcripts) ---`);
    for (const ev of desktopInfo.recentEvents.slice(-12)) {
      lines.push(scrubText(ev));
    }
  }

  lines.push(`=== Privacy Notice: No audio, transcripts, or API keys are included. ===`);
  return lines.join("\n");
}

export function buildSupportMailtoUrl(reportBody: string, subject = "گزارش مشکل فنی — Ava Flow"): string {
  const safeBody = reportBody.slice(0, 1700);
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(safeBody)}`;
}
