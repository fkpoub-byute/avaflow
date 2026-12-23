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

export interface AvaFlowDesktopBridge {
  isDesktop: true;
  setIgnoreMouseEvents: (ignore: boolean) => void;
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
  ) => Promise<{ ok: boolean; error?: string; savedPath?: string }>;
  startTtsModelDownload?: (
    ttsModelId: string,
    mirrorMode?: "hf" | "mirror" | "custom",
    customUrl?: string,
  ) => Promise<{ ok: boolean; error?: string; savedPath?: string }>;
  downloadLocalPack: (
    modelId: string,
    mirrorMode?: "hf" | "mirror" | "custom",
    customUrl?: string,
  ) => Promise<{ ok: boolean; error?: string; steps?: string[] }>;
  installWhisperEngine: () => Promise<{ ok: boolean; error?: string; bin?: string }>;
  deleteModelFile: (filePath: string) => Promise<{ ok: boolean; freedMB?: number; error?: string }>;
  deletePartialFiles?: () => Promise<{ ok: boolean; count?: number; freedMB?: number; error?: string }>;
  deleteAllLocalModels?: () => Promise<{ ok: boolean; count?: number; freedMB?: number; error?: string }>;
  deleteAllLocalPacks: () => Promise<{ ok: boolean; freedMB?: number; error?: string }>;
  cancelDownload: () => Promise<void>;
  onDownloadProgress: (cb: (status: DesktopDownloadStatus) => void) => () => void;
  onToggleRecord: (cb: () => void) => () => void;
  getStartAtLogin?: () => Promise<boolean>;
  setStartAtLogin: (enabled: boolean) => Promise<{ ok: boolean; enabled?: boolean; error?: string } | void>;
  typeTextIntoActiveApp?: (
    text: string,
    options?: { restoreClipboard?: boolean; trailingSpace?: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  getRulesConfig?: () => Promise<{
    excludedApps: string[];
    autoHideFullscreen: boolean;
    manualPaused: boolean;
    hiddenByApp: string;
  }>;
  setRulesConfig?: (cfg: {
    excludedApps?: string[];
    autoHideFullscreen?: boolean;
    manualPaused?: boolean;
  }) => Promise<{ ok: boolean; hiddenByApp?: string; error?: string }>;
  listRunningApps?: () => Promise<string[]>;
  onRulesStatus?: (
    cb: (status: { hiddenByApp: string; manualPaused: boolean }) => void,
  ) => () => void;
  quitApp: () => void;
}

declare global {
  interface Window {
    avaflowDesktop?: AvaFlowDesktopBridge;
  }
}

export {};
