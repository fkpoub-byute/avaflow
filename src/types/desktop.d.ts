export interface DesktopSystemInfo {
  cpuCores: number;
  ramGB: number;
  ramFreeGB: number;
  vramMB: number;
  diskFreeGB: number;
  gpu: string;
  hasCuda: boolean;
  isIntegratedGpu: boolean;
  installDir: string;
  modelsDir: string;
  binDir: string;
  whisperBin: string;
  piperBin?: string;
  ffmpegBin: string;
  hasFfmpeg: boolean;
  hardwareScore: number;
  scoreBreakdown: string[];
  recommendedId: string;
  recommendedTtsId?: string;
  activeModelPath?: string;
  activeModelName?: string;
  reason: string;
}

export interface DesktopDownloadStatus {
  active: boolean;
  stepLabel?: string;
  fileName: string;
  percent: number;
  downloadedMB: number;
  totalMB: number;
  speedMBs: number;
  resumed?: boolean;
  sha256?: string;
  done: boolean;
  error: string;
  savedPath: string;
}

export interface DesktopLocalFile {
  name: string;
  path: string;
  sizeMB: number;
  isPartial?: boolean;
  expectedMB?: number;
  kind?: "stt" | "tts" | "bin" | "partial";
}

export interface DesktopDisplayInfo {
  id: string;
  label: string;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface DesktopUpdaterStatus {
  state: "idle" | "checking" | "available" | "not-available" | "downloading" | "downloaded" | "error";
  currentVersion: string;
  latestVersion?: string;
  percent?: number;
  releaseNotes?: string;
  releaseUrl?: string;
  message?: string;
}

export interface DesktopDiagnostics {
  appName: string;
  appVersion: string;
  platform: string;
  osRelease: string;
  arch: string;
  electronVersion: string;
  cpuModel: string;
  cpuCores: number;
  ramTotalGB: number;
  ramFreeGB: number;
  displayCount: number;
  primaryScaleFactor: number;
  autoStart: boolean;
  safeStorageAvailable: boolean;
  lastError: string;
  recentEvents: string[];
}

export interface DesktopMediaStatus {
  playing: boolean;
  title?: string;
  artist?: string;
  app?: string;
}

export interface DesktopNetworkStatus {
  vpnConnected: boolean;
  vpnAdapter?: string;
}

export interface AvaFlowDesktopBridge {
  isDesktop: true;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  setWindowMode?: (cfg: {
    mode: "idle" | "hover" | "recording" | "processing" | "quick-result" | "expanded" | "tucked" | "onboarding";
    position?: string;
    topXPercent?: number;
    scale?: number;
    hasToast?: boolean;
  }) => void;
  setPinned?: (pinned: boolean) => void;
  setFocusable?: (focusable: boolean) => void;
  setGazeEnabled?: (enabled: boolean) => void;
  setLiveWatchConfig?: (cfg: { detectMusic?: boolean; detectNetworkVpn?: boolean }) => void;
  onCursorGaze?: (cb: (gaze: { x: number; y: number }) => void) => () => void;
  onCursorOutside?: (cb: (outside: boolean) => void) => () => void;
  onTopEdgeHover?: (cb: () => void) => () => void;
  onShowIsland?: (cb: () => void) => () => void;
  copyText?: (text: string) => Promise<{ ok: boolean; error?: string }>;
  openMicSettings: () => Promise<void>;
  getSystemInfo: () => Promise<DesktopSystemInfo>;
  getInstallDir: () => Promise<string>;
  pickInstallDir: () => Promise<string | null>;
  setInstallDir: (dir: string) => Promise<{ ok: boolean; installDir?: string; error?: string }>;
  openInstallDir: () => Promise<void>;
  scanModels: () => Promise<DesktopLocalFile[]>;
  scanTtsModels?: () => Promise<DesktopLocalFile[]>;
  scanPartialFiles?: () => Promise<DesktopLocalFile[]>;
  pickModelFile: () => Promise<string | null>;
  setActiveModel?: (
    filePath: string,
  ) => Promise<{ ok: boolean; modelPath?: string; modelName?: string; error?: string }>;
  pickWhisperBin: () => Promise<string | null>;
  startModelDownload: (
    modelId: string,
    mirrorMode?: "hf" | "mirror" | "custom",
    customUrl?: string,
    bandwidthKBps?: number,
    expectedSha256?: string,
  ) => Promise<{ ok: boolean; error?: string; savedPath?: string; sha256?: string; resumed?: boolean }>;
  startTtsModelDownload?: (
    ttsModelId: string,
    mirrorMode?: "hf" | "mirror" | "custom",
    customUrl?: string,
    bandwidthKBps?: number,
  ) => Promise<{ ok: boolean; error?: string; savedPath?: string; sha256?: string }>;
  downloadLocalPack: (
    modelId: string,
    mirrorMode?: "hf" | "mirror" | "custom",
    customUrl?: string,
    bandwidthKBps?: number,
  ) => Promise<{ ok: boolean; error?: string; steps?: string[] }>;
  installWhisperEngine: () => Promise<{ ok: boolean; error?: string; bin?: string }>;
  deleteModelFile: (filePath: string) => Promise<{ ok: boolean; freedMB?: number; error?: string }>;
  deletePartialFiles?: () => Promise<{ ok: boolean; count?: number; freedMB?: number; error?: string }>;
  deleteAllLocalModels?: () => Promise<{ ok: boolean; count?: number; freedMB?: number; error?: string }>;
  deleteAllLocalPacks: () => Promise<{ ok: boolean; freedMB?: number; error?: string }>;
  cancelDownload: () => Promise<void>;
  setBandwidthLimit?: (kbps: number) => Promise<{ ok: boolean; kbps: number }>;
  verifyFileSha256?: (filePath: string) => Promise<{ ok: boolean; sha256?: string; error?: string }>;
  onDownloadProgress: (cb: (status: DesktopDownloadStatus) => void) => () => void;
  onToggleRecord: (cb: () => void) => () => void;
  getStartAtLogin?: () => Promise<boolean>;
  setStartAtLogin: (enabled: boolean) => Promise<{ ok: boolean; enabled?: boolean; error?: string } | void>;
  typeTextIntoActiveApp?: (
    text: string,
    options?: {
      restoreClipboard?: boolean;
      trailingSpace?: boolean;
      mode?: "auto" | "paste" | "unicode";
      liveStream?: boolean;
      skipFocusWait?: boolean;
    },
  ) => Promise<{
    ok: boolean;
    method?: string;
    targetTitle?: string;
    targetProcess?: string;
    sentCount?: number;
    uipiBlocked?: boolean;
    error?: string;
  }>;
  rememberForegroundWindow?: () => Promise<void>;
  getRulesConfig?: () => Promise<{
    excludedApps: string[];
    autoHideFullscreen: boolean;
    manualPaused: boolean;
    hiddenByApp: string;
    hiddenByFullscreen?: boolean;
  }>;
  setRulesConfig?: (cfg: {
    excludedApps?: string[];
    autoHideFullscreen?: boolean;
    manualPaused?: boolean;
  }) => Promise<{ ok: boolean; hiddenByApp?: string; hiddenByFullscreen?: boolean; error?: string }>;
  listRunningApps?: () => Promise<string[]>;
  onRulesStatus?: (
    cb: (status: { hiddenByApp: string; hiddenByFullscreen?: boolean; manualPaused: boolean }) => void,
  ) => () => void;
  // OS-level encrypted API key storage (Windows DPAPI via Electron safeStorage)
  getSecurityStatus?: () => Promise<{ available: boolean; encrypted: boolean; backend: string }>;
  loadSecrets?: () => Promise<{ customBearerToken: string; ttsToken: string }>;
  saveSecrets?: (secrets: { customBearerToken?: string; ttsToken?: string }) => Promise<{ ok: boolean; encrypted?: boolean; error?: string }>;
  clearSecrets?: () => Promise<{ ok: boolean }>;
  // GitHub Auto-Updater
  checkForUpdates?: () => Promise<DesktopUpdaterStatus>;
  downloadUpdate?: (opts?: { autoInstall?: boolean }) => Promise<{ ok: boolean; error?: string }>;
  installUpdate?: () => Promise<void>;
  setAutoUpdate?: (enabled: boolean) => Promise<{ ok: boolean; enabled: boolean }>;
  onUpdaterStatus?: (cb: (status: DesktopUpdaterStatus) => void) => () => void;
  // Multi-monitor & DPI management
  listDisplays?: () => Promise<DesktopDisplayInfo[]>;
  setTargetDisplay?: (displayId: string) => Promise<{ ok: boolean; displayId: string }>;
  // Customizable global hotkey
  getHotkey?: () => Promise<{ accelerator: string; label: string }>;
  setHotkey?: (accelerator: string) => Promise<{ ok: boolean; accelerator?: string; label?: string; error?: string }>;
  // Scrubbed diagnostics for support emails
  getDiagnostics?: () => Promise<DesktopDiagnostics>;
  logClientEvent?: (level: "info" | "warn" | "error", message: string) => void;
  // Live ambient system status (media playback & VPN adapter detection)
  getMediaStatus?: () => Promise<DesktopMediaStatus>;
  onMediaStatus?: (cb: (status: DesktopMediaStatus) => void) => () => void;
  getNetworkStatus?: () => Promise<DesktopNetworkStatus>;
  onNetworkStatus?: (cb: (status: DesktopNetworkStatus) => void) => () => void;
  quitApp: () => void;
}

declare global {
  interface Window {
    avaflowDesktop?: AvaFlowDesktopBridge;
  }
}

export {};
