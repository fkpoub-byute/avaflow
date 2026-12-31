import nodeFs from "node:fs";
import nodePath from "node:path";
import type { ZipEntry } from "./zip.js";

const PACKAGE_JSON = JSON.stringify(
  {
    name: "avaflow-desktop",
    productName: "AvaFlow",
    version: "3.2.0",
    description: "Ava Flow (آوا فلو) Dynamic Island Speech-to-Text for Windows",
    main: "electron/main.cjs",
    scripts: {
      start: "electron .",
      "build:exe": "electron-builder --win nsis",
      "build:portable": "electron-builder --win portable",
    },
    dependencies: {
      "electron-updater": "^6.3.9",
    },
    devDependencies: {
      electron: "^34.0.0",
      "electron-builder": "^25.1.8",
    },
    build: {
      appId: "app.avaflow.desktop",
      productName: "AvaFlow",
      copyright: "Ava Flow",
      publish: [
        {
          provider: "github",
          owner: "fkpoub-byute",
          repo: "avaflow",
        },
      ],
      directories: {
        output: "dist-exe",
      },
      files: ["electron/**/*", "renderer/**/*", "package.json"],
      win: {
        icon: "build/icon.ico",
        signingHashAlgorithms: ["sha256"],
        signAndEditExecutable: true,
        target: [
          {
            target: "nsis",
            arch: ["x64"],
          },
        ],
        artifactName: "AvaFlow-Setup.exe",
      },
      nsis: {
        oneClick: true,
        perMachine: false,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: "Ava Flow",
        installerIcon: "build/icon.ico",
        uninstallerIcon: "build/icon.ico",
        installerHeaderIcon: "build/icon.ico",
        runAfterFinish: true,
        deleteAppDataOnUninstall: false,
      },
    },
  },
  null,
  2,
);

const PRELOAD_CJS = `const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("avaflowDesktop", {
  isDesktop: true,
  setIgnoreMouseEvents: () => {},
  setWindowMode: (cfg) => ipcRenderer.send("overlay:set-window-mode", cfg || {}),
  setPinned: (pinned) => ipcRenderer.send("overlay:set-pinned", Boolean(pinned)),
  setFocusable: () => {},
  setGazeEnabled: (enabled) => ipcRenderer.send("overlay:set-gaze-enabled", Boolean(enabled)),
  setLiveWatchConfig: (cfg) => ipcRenderer.send("live:set-config", cfg || {}),
  onCursorGaze: (cb) => {
    const listener = (_event, gaze) => cb(gaze);
    ipcRenderer.on("overlay:cursor-gaze", listener);
    return () => ipcRenderer.removeListener("overlay:cursor-gaze", listener);
  },
  onCursorOutside: (cb) => {
    const listener = (_event, outside) => cb(Boolean(outside));
    ipcRenderer.on("overlay:cursor-outside", listener);
    return () => ipcRenderer.removeListener("overlay:cursor-outside", listener);
  },
  onTopEdgeHover: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("overlay:top-edge-hover", listener);
    return () => ipcRenderer.removeListener("overlay:top-edge-hover", listener);
  },
  onShowIsland: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("overlay:show-island", listener);
    return () => ipcRenderer.removeListener("overlay:show-island", listener);
  },
  copyText: (text) => ipcRenderer.invoke("system:copy-text", String(text ?? "")),
  openMicSettings: () => ipcRenderer.invoke("system:open-mic-settings"),
  getSystemInfo: () => ipcRenderer.invoke("system:info"),
  getInstallDir: () => ipcRenderer.invoke("models:get-install-dir"),
  pickInstallDir: () => ipcRenderer.invoke("models:pick-install-dir"),
  setInstallDir: (dir) => ipcRenderer.invoke("models:set-install-dir", String(dir || "")),
  openInstallDir: () => ipcRenderer.invoke("models:open-install-dir"),
  scanModels: () => ipcRenderer.invoke("models:scan"),
  scanTtsModels: () => ipcRenderer.invoke("models:scan-tts"),
  scanPartialFiles: () => ipcRenderer.invoke("models:scan-partial"),
  pickModelFile: () => ipcRenderer.invoke("models:pick-file"),
  setActiveModel: (filePath) => ipcRenderer.invoke("models:set-active-model", String(filePath || "")),
  pickWhisperBin: () => ipcRenderer.invoke("models:pick-bin"),
  startModelDownload: (modelId, mirrorMode, customUrl, bandwidthKBps, expectedSha256) =>
    ipcRenderer.invoke("models:download", {
      modelId: String(modelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
      bandwidthKBps: Number(bandwidthKBps || 0),
      expectedSha256: String(expectedSha256 || ""),
    }),
  startTtsModelDownload: (ttsModelId, mirrorMode, customUrl, bandwidthKBps) =>
    ipcRenderer.invoke("models:download-tts", {
      ttsModelId: String(ttsModelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
      bandwidthKBps: Number(bandwidthKBps || 0),
    }),
  downloadLocalPack: (modelId, mirrorMode, customUrl, bandwidthKBps) =>
    ipcRenderer.invoke("models:download-pack", {
      modelId: String(modelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
      bandwidthKBps: Number(bandwidthKBps || 0),
    }),
  installWhisperEngine: () => ipcRenderer.invoke("whisper:install"),
  deleteModelFile: (filePath) => ipcRenderer.invoke("models:delete-file", String(filePath || "")),
  deletePartialFiles: () => ipcRenderer.invoke("models:delete-partial"),
  deleteAllLocalModels: () => ipcRenderer.invoke("models:delete-all-models"),
  deleteAllLocalPacks: () => ipcRenderer.invoke("models:delete-all-packs"),
  cancelDownload: () => ipcRenderer.invoke("models:cancel-download"),
  setBandwidthLimit: (kbps) => ipcRenderer.invoke("download:set-bandwidth", Number(kbps || 0)),
  verifyFileSha256: (filePath) => ipcRenderer.invoke("models:verify-sha256", String(filePath || "")),
  onDownloadProgress: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("download:progress", listener);
    return () => ipcRenderer.removeListener("download:progress", listener);
  },
  onToggleRecord: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("hotkey:toggle-record", listener);
    return () => ipcRenderer.removeListener("hotkey:toggle-record", listener);
  },
  getStartAtLogin: () => ipcRenderer.invoke("app:get-autostart"),
  setStartAtLogin: (enabled) => ipcRenderer.invoke("app:set-autostart", Boolean(enabled)),
  typeTextIntoActiveApp: (text, options) =>
    ipcRenderer.invoke("system:type-text", {
      text: String(text || ""),
      restoreClipboard: options?.restoreClipboard !== false,
      trailingSpace: Boolean(options?.trailingSpace),
    }),
  rememberForegroundWindow: () => ipcRenderer.invoke("system:remember-foreground"),
  getRulesConfig: () => ipcRenderer.invoke("rules:get-config"),
  setRulesConfig: (cfg) => ipcRenderer.invoke("rules:set-config", cfg || {}),
  listRunningApps: () => ipcRenderer.invoke("rules:list-running-apps"),
  onRulesStatus: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("rules:status", listener);
    return () => ipcRenderer.removeListener("rules:status", listener);
  },
  getSecurityStatus: () => ipcRenderer.invoke("security:status"),
  loadSecrets: () => ipcRenderer.invoke("security:load-secrets"),
  saveSecrets: (secrets) => ipcRenderer.invoke("security:save-secrets", secrets || {}),
  clearSecrets: () => ipcRenderer.invoke("security:clear-secrets"),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  downloadUpdate: (opts) => ipcRenderer.invoke("updater:download", opts || {}),
  installUpdate: () => ipcRenderer.invoke("updater:install"),
  setAutoUpdate: (enabled) => ipcRenderer.invoke("updater:set-auto", Boolean(enabled)),
  onUpdaterStatus: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("updater:status", listener);
    return () => ipcRenderer.removeListener("updater:status", listener);
  },
  listDisplays: () => ipcRenderer.invoke("display:list"),
  setTargetDisplay: (displayId) => ipcRenderer.invoke("display:set-target", String(displayId || "primary")),
  getHotkey: () => ipcRenderer.invoke("hotkey:get"),
  setHotkey: (accelerator) => ipcRenderer.invoke("hotkey:set", String(accelerator || "")),
  getDiagnostics: () => ipcRenderer.invoke("diagnostics:get"),
  logClientEvent: (level, message) =>
    ipcRenderer.send("diagnostics:log", { level: String(level || "info"), message: String(message || "") }),
  getMediaStatus: () => ipcRenderer.invoke("media:get-status"),
  onMediaStatus: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("media:status", listener);
    return () => ipcRenderer.removeListener("media:status", listener);
  },
  getNetworkStatus: () => ipcRenderer.invoke("network:get-status"),
  onNetworkStatus: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("network:status", listener);
    return () => ipcRenderer.removeListener("network:status", listener);
  },
  quitApp: () => ipcRenderer.send("app:quit"),
});
`;

const MAIN_CJS = `const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  dialog,
  screen,
  session,
  shell,
  clipboard,
  nativeImage,
  safeStorage,
} = require("electron");
const http = require("http");
const https = require("https");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile, execFileSync, spawn } = require("child_process");

const APP_VERSION = "3.2.0";
const GITHUB_OWNER = "fkpoub-byute";
const GITHUB_REPO = "avaflow";
const GITHUB_FALLBACK_REPO = "avaflow-releases";
const GITHUB_RELEASES_API = \`https://api.github.com/repos/\${GITHUB_OWNER}/\${GITHUB_REPO}/releases/latest\`;
const GITHUB_FALLBACK_RELEASES_API = \`https://api.github.com/repos/\${GITHUB_OWNER}/\${GITHUB_FALLBACK_REPO}/releases/latest\`;
const GITHUB_REPO_URL = \`https://github.com/\${GITHUB_OWNER}/\${GITHUB_REPO}\`;
const GITHUB_FALLBACK_REPO_URL = \`https://github.com/\${GITHUB_OWNER}/\${GITHUB_FALLBACK_REPO}\`;

const LOCAL_PORT = 47821;
const RENDERER_DIR = path.join(__dirname, "..", "renderer");
const CONFIG_DIR = path.join(app.getPath("userData"), "AvaFlow");
const SETTINGS_PATH = path.join(CONFIG_DIR, "desktop-settings.json");
const SECRETS_PATH = path.join(CONFIG_DIR, "secrets.enc");

const diagnosticEvents = [];
let lastDiagnosticError = "";

function scrubSensitive(text) {
  return String(text || "")
    .replace(/Bearer\\s+[A-Za-z0-9._\\-+/=]+/gi, "Bearer [REDACTED]")
    .replace(/\\b(?:sk|gsk|pk|rk)[-_][A-Za-z0-9_\\-]{8,}/g, "[REDACTED_KEY]")
    .replace(/\\bAIza[0-9A-Za-z_\\-]{16,}/g, "[REDACTED_KEY]")
    .slice(0, 260);
}

function logEvent(level, message) {
  const safe = scrubSensitive(message);
  const ts = new Date().toISOString().slice(11, 19);
  diagnosticEvents.push(\`[\${ts}] [\${String(level || "info").toUpperCase()}] \${safe}\`);
  if (diagnosticEvents.length > 30) diagnosticEvents.shift();
  if (level === "error") lastDiagnosticError = safe;
}

// Lightweight Chromium runtime switches for minimal RAM & background CPU
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("disable-component-update");
app.commandLine.appendSwitch("disable-default-apps");

fs.mkdirSync(CONFIG_DIR, { recursive: true });

let settingsCache = null;

function readSettings() {
  if (settingsCache) return settingsCache;
  try {
    settingsCache = JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
  } catch {
    settingsCache = {
      installDir: CONFIG_DIR,
      whisperBin: "",
      ffmpegBin: "",
      modelPath: "",
      targetDisplayId: "primary",
      hotkeyAccelerator: "CommandOrControl+Space",
      autoUpdateEnabled: true,
      autoHideFullscreen: true,
      maxBandwidthKBps: 0,
    };
  }
  return settingsCache;
}

function writeSettings(patch) {
  const next = { ...readSettings(), ...patch };
  settingsCache = next;
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

// ===== OS-level encrypted API key storage (Windows DPAPI via Electron safeStorage) =====
function getSecurityStatus() {
  let available = false;
  try {
    available = Boolean(safeStorage && safeStorage.isEncryptionAvailable());
  } catch {
    available = false;
  }
  return {
    available,
    encrypted: available && fs.existsSync(SECRETS_PATH),
    backend: process.platform === "win32" ? "Windows DPAPI (safeStorage)" : "Electron safeStorage",
  };
}

function loadSecrets() {
  try {
    if (!fs.existsSync(SECRETS_PATH)) return { customBearerToken: "", ttsToken: "" };
    const raw = fs.readFileSync(SECRETS_PATH);
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      const dec = safeStorage.decryptString(raw);
      const parsed = JSON.parse(dec || "{}");
      return {
        customBearerToken: String(parsed.customBearerToken || ""),
        ttsToken: String(parsed.ttsToken || ""),
      };
    }
    return { customBearerToken: "", ttsToken: "" };
  } catch (err) {
    logEvent("warn", "Failed to decrypt secrets: " + String(err?.message || err));
    return { customBearerToken: "", ttsToken: "" };
  }
}

function saveSecrets(incoming) {
  try {
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) {
      return { ok: false, encrypted: false, error: "رمزنگاری سیستم‌عامل در دسترس نیست." };
    }
    const current = loadSecrets();
    const next = {
      customBearerToken:
        typeof incoming?.customBearerToken === "string"
          ? incoming.customBearerToken
          : current.customBearerToken,
      ttsToken: typeof incoming?.ttsToken === "string" ? incoming.ttsToken : current.ttsToken,
    };
    const encrypted = safeStorage.encryptString(JSON.stringify(next));
    fs.writeFileSync(SECRETS_PATH, encrypted);
    return { ok: true, encrypted: true };
  } catch (err) {
    logEvent("error", "saveSecrets error: " + String(err?.message || err));
    return { ok: false, encrypted: false, error: String(err?.message || err) };
  }
}

function clearSecrets() {
  try {
    if (fs.existsSync(SECRETS_PATH)) fs.unlinkSync(SECRETS_PATH);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function getDirs() {
  const s = readSettings();
  const installDir = s.installDir && typeof s.installDir === "string" ? s.installDir : CONFIG_DIR;
  const modelsDir = path.join(installDir, "models");
  const ttsModelsDir = path.join(installDir, "tts-models");
  const binDir = path.join(installDir, "bin");
  try {
    fs.mkdirSync(modelsDir, { recursive: true });
    fs.mkdirSync(ttsModelsDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
  } catch {
    fs.mkdirSync(path.join(CONFIG_DIR, "models"), { recursive: true });
    fs.mkdirSync(path.join(CONFIG_DIR, "tts-models"), { recursive: true });
    fs.mkdirSync(path.join(CONFIG_DIR, "bin"), { recursive: true });
    return {
      installDir: CONFIG_DIR,
      modelsDir: path.join(CONFIG_DIR, "models"),
      ttsModelsDir: path.join(CONFIG_DIR, "tts-models"),
      binDir: path.join(CONFIG_DIR, "bin"),
    };
  }
  return { installDir, modelsDir, ttsModelsDir, binDir };
}

const MODEL_DOWNLOADS = {
  "whisper-tiny": {
    fileName: "ggml-tiny.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    sizeMB: 75,
  },
  "whisper-base": {
    fileName: "ggml-base.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    sizeMB: 142,
  },
  "whisper-small": {
    fileName: "ggml-small.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    sizeMB: 466,
  },
  "whisper-medium": {
    fileName: "ggml-medium.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    sizeMB: 1500,
  },
  "whisper-large-v3-turbo": {
    fileName: "ggml-large-v3-turbo.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    sizeMB: 1620,
  },
  "whisper-large-v3-fa": {
    fileName: "ggml-large-v3.bin",
    hf: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    mirror: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    sizeMB: 3100,
  },
};

const TTS_MODEL_DOWNLOADS = {
  "piper-fa-amir": {
    fileName: "fa_IR-amir-medium.onnx",
    hf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    mirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    configFileName: "fa_IR-amir-medium.onnx.json",
    configHf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
    configMirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
  },
  "piper-fa-ganji": {
    fileName: "fa_IR-ganji-medium.onnx",
    hf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx",
    mirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx",
    configFileName: "fa_IR-ganji-medium.onnx.json",
    configHf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx.json",
    configMirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx.json",
  },
  "piper-fa-gyro": {
    fileName: "fa_IR-gyro-medium.onnx",
    hf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    mirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    configFileName: "fa_IR-gyro-medium.onnx.json",
    configHf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
    configMirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
  },
  "piper-en-lessac": {
    fileName: "en_US-lessac-medium.onnx",
    hf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    mirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    configFileName: "en_US-lessac-medium.onnx.json",
    configHf: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    configMirror: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
  },
  "mms-tts-fas": {
    fileName: "mms-tts-fas.safetensors",
    hf: "https://huggingface.co/facebook/mms-tts-fas/resolve/main/model.safetensors",
    mirror: "https://hf-mirror.com/facebook/mms-tts-fas/resolve/main/model.safetensors",
    configFileName: "mms-tts-fas-config.json",
    configHf: "https://huggingface.co/facebook/mms-tts-fas/resolve/main/config.json",
    configMirror: "https://hf-mirror.com/facebook/mms-tts-fas/resolve/main/config.json",
  },
  "kokoro-82m": {
    fileName: "kokoro-v1_0.pth",
    hf: "https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/kokoro-v1_0.pth",
    mirror: "https://hf-mirror.com/hexgrad/Kokoro-82M/resolve/main/kokoro-v1_0.pth",
    configFileName: "kokoro-config.json",
    configHf: "https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/config.json",
    configMirror: "https://hf-mirror.com/hexgrad/Kokoro-82M/resolve/main/config.json",
  },
  "coqui-xtts-v2": {
    fileName: "xtts_v2_model.pth",
    hf: "https://huggingface.co/coqui/XTTS-v2/resolve/main/model.pth",
    mirror: "https://hf-mirror.com/coqui/XTTS-v2/resolve/main/model.pth",
    configFileName: "xtts_v2_config.json",
    configHf: "https://huggingface.co/coqui/XTTS-v2/resolve/main/config.json",
    configMirror: "https://hf-mirror.com/coqui/XTTS-v2/resolve/main/config.json",
  },
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
};

let mainWindow = null;
let tray = null;
let localServer = null;
let activeDownloadReq = null;
let downloadCancelled = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send("hotkey:toggle-record");
    }
  });
}

function findInDirRecursive(dir, targetName, depth = 0) {
  if (depth > 3 || !fs.existsSync(dir)) return "";
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isFile() && ent.name.toLowerCase() === targetName.toLowerCase()) {
        return full;
      }
      if (ent.isDirectory()) {
        const found = findInDirRecursive(full, targetName, depth + 1);
        if (found) return found;
      }
    }
  } catch {
    return "";
  }
  return "";
}

function findWhisperBin() {
  const saved = readSettings().whisperBin;
  if (saved && fs.existsSync(saved)) return saved;
  const { binDir, installDir } = getDirs();
  return (
    findInDirRecursive(binDir, "whisper-cli.exe") ||
    findInDirRecursive(binDir, "main.exe") ||
    findInDirRecursive(installDir, "whisper-cli.exe") ||
    findInDirRecursive(installDir, "main.exe") ||
    ""
  );
}

function checkCommandExists(cmd) {
  return new Promise((resolve) => {
    execFile(process.platform === "win32" ? "where" : "which", [cmd], (err, stdout) => {
      if (err) return resolve("");
      const firstLine = String(stdout || "").trim().split(/\\r?\\n/)[0];
      resolve(firstLine || cmd);
    });
  });
}

async function findFfmpegBin() {
  const saved = readSettings().ffmpegBin;
  if (saved && fs.existsSync(saved)) return saved;
  const { binDir } = getDirs();
  const local = findInDirRecursive(binDir, "ffmpeg.exe");
  if (local) return local;
  return await checkCommandExists("ffmpeg");
}

const EXPECTED_MODEL_SIZES_MB = {
  "ggml-tiny.bin": 75,
  "ggml-base.bin": 142,
  "ggml-small.bin": 466,
  "ggml-medium.bin": 1500,
  "ggml-large-v3-turbo.bin": 1620,
  "ggml-large-v3.bin": 3100,
  "fa_IR-amir-medium.onnx": 63,
  "fa_IR-ganji-medium.onnx": 63,
  "fa_IR-gyro-medium.onnx": 63,
  "en_US-lessac-medium.onnx": 63,
  "mms-tts-fas.safetensors": 145,
  "kokoro-v1_0.pth": 330,
  "xtts_v2_model.pth": 1870,
};

function isPartialFileName(fileName) {
  return /\\.(part|tmp|partial|crdownload|download)$/i.test(String(fileName || ""));
}

function getExpectedMBForFile(fileName) {
  const lower = String(fileName || "").toLowerCase();
  for (const [k, v] of Object.entries(EXPECTED_MODEL_SIZES_MB)) {
    if (lower === k.toLowerCase()) return v;
  }
  return 0;
}

function checkIsTruncatedModel(fileName, sizeBytes) {
  if (isPartialFileName(fileName)) return true;
  const sizeMB = sizeBytes / (1024 * 1024);
  const expected = getExpectedMBForFile(fileName);
  if (expected > 0 && sizeMB < expected * 0.45) return true;
  if (/\\.(bin|gguf|onnx|pth|safetensors)$/i.test(fileName) && sizeMB < 0.5) return true;
  return false;
}

function scanLocalModels() {
  const results = [];
  const seen = new Set();
  const { modelsDir, installDir } = getDirs();
  const addFile = (fullPath) => {
    if (!fullPath || seen.has(fullPath) || !fs.existsSync(fullPath)) return;
    try {
      const st = fs.statSync(fullPath);
      if (!st.isFile()) return;
      seen.add(fullPath);
      const name = path.basename(fullPath);
      const expectedMB = getExpectedMBForFile(name);
      const isPartial = checkIsTruncatedModel(name, st.size);
      results.push({
        name,
        path: fullPath,
        sizeMB: Math.round((st.size / (1024 * 1024)) * 10) / 10,
        expectedMB,
        isPartial,
        kind: isPartial ? "partial" : "stt",
      });
    } catch {
      // ignore
    }
  };
  for (const dir of [modelsDir, installDir]) {
    try {
      for (const file of fs.readdirSync(dir)) {
        if (/\\.(bin|gguf|onnx)$/i.test(file)) {
          addFile(path.join(dir, file));
        }
      }
    } catch {
      // ignore
    }
  }
  const savedModel = readSettings().modelPath;
  if (savedModel) addFile(savedModel);
  return results;
}

function scanLocalTtsModels() {
  const results = [];
  const { ttsModelsDir } = getDirs();
  try {
    for (const file of fs.readdirSync(ttsModelsDir)) {
      if (/\\.(onnx|pth|safetensors|bin)$/i.test(file)) {
        const fullPath = path.join(ttsModelsDir, file);
        const st = fs.statSync(fullPath);
        if (st.isFile()) {
          const expectedMB = getExpectedMBForFile(file);
          const isPartial = checkIsTruncatedModel(file, st.size);
          results.push({
            name: file,
            path: fullPath,
            sizeMB: Math.round((st.size / (1024 * 1024)) * 10) / 10,
            expectedMB,
            isPartial,
            kind: isPartial ? "partial" : "tts",
          });
        }
      }
    }
  } catch {
    // ignore
  }
  return results;
}

function scanPartialFiles() {
  const results = [];
  const seen = new Set();
  const { modelsDir, ttsModelsDir, binDir } = getDirs();
  const scanFolder = (dir) => {
    if (!fs.existsSync(dir)) return;
    try {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!ent.isFile()) continue;
        const fullPath = path.join(dir, ent.name);
        if (seen.has(fullPath)) continue;
        const st = fs.statSync(fullPath);
        const truncated = checkIsTruncatedModel(ent.name, st.size);
        const leftoverZip = dir === binDir && /\\.(zip|part|tmp|partial)$/i.test(ent.name);
        if (truncated || leftoverZip) {
          seen.add(fullPath);
          results.push({
            name: ent.name,
            path: fullPath,
            sizeMB: Math.round((st.size / (1024 * 1024)) * 100) / 100,
            expectedMB: getExpectedMBForFile(ent.name),
            isPartial: true,
            kind: "partial",
          });
        }
      }
    } catch {
      // ignore
    }
  };
  scanFolder(modelsDir);
  scanFolder(ttsModelsDir);
  scanFolder(binDir);
  return results;
}

function hasModelFileExtension(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return /\\.(bin|gguf|onnx|pth|safetensors|pt|zip)$/i.test(u.pathname);
  } catch {
    return /\\.(bin|gguf|onnx|pth|safetensors|pt|zip)(\\?.*)?$/i.test(String(rawUrl || ""));
  }
}

function resolveCustomFileUrl(customUrl, fileName) {
  const clean = String(customUrl || "").trim();
  if (!clean) return "";
  if (hasModelFileExtension(clean)) return clean;
  return clean.replace(/\\/+$/, "") + "/" + fileName;
}

function resolveTtsModelUrl(ttsModelId, mirrorMode, customUrl) {
  const spec = TTS_MODEL_DOWNLOADS[ttsModelId];
  if (!spec) return null;
  const cleanCustom = String(customUrl || "").trim();
  if (mirrorMode === "custom" && cleanCustom && /^https?:\\/\\//i.test(cleanCustom)) {
    const isDirect = hasModelFileExtension(cleanCustom);
    const baseDir = cleanCustom.replace(/\\/+$/, "");
    return {
      url: isDirect ? cleanCustom : baseDir + "/" + spec.fileName,
      fallbackUrl: "",
      fileName: spec.fileName,
      configUrl: !isDirect && spec.configFileName ? baseDir + "/" + spec.configFileName : "",
      configFallbackUrl: "",
      configFileName: !isDirect ? spec.configFileName || "" : "",
    };
  }
  if (mirrorMode === "mirror") {
    return {
      url: spec.mirror,
      fallbackUrl: spec.hf,
      fileName: spec.fileName,
      configUrl: spec.configMirror || "",
      configFallbackUrl: spec.configHf || "",
      configFileName: spec.configFileName || "",
    };
  }
  return {
    url: spec.hf,
    fallbackUrl: spec.mirror,
    fileName: spec.fileName,
    configUrl: spec.configHf || "",
    configFallbackUrl: spec.configMirror || "",
    configFileName: spec.configFileName || "",
  };
}

function getDirSizeBytes(dir) {
  let total = 0;
  if (!fs.existsSync(dir)) return 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    try {
      if (ent.isDirectory()) total += getDirSizeBytes(full);
      else if (ent.isFile()) total += fs.statSync(full).size;
    } catch {
      // ignore
    }
  }
  return total;
}

function getDiskFreeGB(targetDir) {
  try {
    if (typeof fs.statfsSync === "function") {
      const st = fs.statfsSync(targetDir);
      return Math.round(((st.bavail * st.bsize) / (1024 * 1024 * 1024)) * 10) / 10;
    }
  } catch {
    // ignore
  }
  return 0;
}

function getAccurateGpuInfo() {
  return new Promise((resolve) => {
    if (process.platform !== "win32") {
      return resolve({ gpu: "Standard Graphics", vramMB: 0, hasCuda: false });
    }
    // First try nvidia-smi for exact dedicated VRAM
    execFile(
      "nvidia-smi",
      ["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
      { timeout: 3000 },
      (nvErr, nvOut) => {
        if (!nvErr && nvOut && nvOut.trim()) {
          const first = nvOut.trim().split(/\\r?\\n/)[0];
          const [namePart, vramPart] = first.split(",");
          const vramMB = parseInt((vramPart || "").trim(), 10) || 0;
          return resolve({
            gpu: (namePart || "NVIDIA GPU").trim(),
            vramMB,
            hasCuda: true,
          });
        }
        // Fallback to WMI VideoController
        execFile(
          "powershell",
          [
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress",
          ],
          { timeout: 4500 },
          (err, stdout) => {
            if (err || !stdout) {
              return resolve({ gpu: "Windows GPU", vramMB: 0, hasCuda: false });
            }
            try {
              const raw = JSON.parse(stdout.trim());
              const list = Array.isArray(raw) ? raw : [raw];
              let best = list[0] || {};
              let bestVram = 0;
              for (const g of list) {
                const ramBytes = Number(g.AdapterRAM || 0);
                const mb = ramBytes > 0 ? Math.round(ramBytes / (1024 * 1024)) : 0;
                if (mb > bestVram || /rtx|gtx|rx /i.test(String(g.Name || ""))) {
                  best = g;
                  bestVram = Math.max(bestVram, mb);
                }
              }
              const gpuName = String(best.Name || "Windows GPU").trim();
              const hasCuda = /nvidia|geforce|rtx|gtx|quadro/i.test(gpuName);
              resolve({ gpu: gpuName, vramMB: bestVram, hasCuda });
            } catch {
              resolve({ gpu: "Windows GPU", vramMB: 0, hasCuda: false });
            }
          },
        );
      },
    );
  });
}

function isIntegratedGpu(gpuName) {
  const g = String(gpuName || "").toLowerCase();
  if (/rtx|gtx|quadro|tesla|rx\\s*(5[567]\\d{2}|6\\d{3}|7\\d{3}|9\\d{3})|arc\\s*a\\d/.test(g)) return false;
  return /intel.*(uhd|hd graphics|iris|xe)|radeon\\(tm\\)\\s*graphics|vega\\s*[3678]|microsoft basic/.test(g);
}

async function getSystemInfo() {
  const { installDir, modelsDir, binDir } = getDirs();
  const cpuCores = os.cpus().length || 4;
  const ramGB = Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10;
  const ramFreeGB = Math.round((os.freemem() / (1024 * 1024 * 1024)) * 10) / 10;
  const diskFreeGB = getDiskFreeGB(installDir);
  const { gpu, vramMB, hasCuda } = await getAccurateGpuInfo();
  const integrated = isIntegratedGpu(gpu);
  const whisperBin = findWhisperBin();
  const ffmpegBin = await findFfmpegBin();

  let score = 0;
  const breakdown = [];
  if (cpuCores >= 16) { score += 25; breakdown.push("CPU قوی: +25"); }
  else if (cpuCores >= 12) { score += 20; breakdown.push("CPU خوب: +20"); }
  else if (cpuCores >= 8) { score += 14; breakdown.push("CPU متعادل: +14"); }
  else if (cpuCores >= 6) { score += 10; breakdown.push("CPU معمولی: +10"); }
  else { score += 5; breakdown.push("CPU سبک: +5"); }

  if (ramGB >= 24) { score += 30; breakdown.push("رم بالا (" + ramGB + "GB): +30"); }
  else if (ramGB >= 16) { score += 24; breakdown.push("رم خوب (" + ramGB + "GB): +24"); }
  else if (ramGB >= 12) { score += 18; breakdown.push("رم متوسط (" + ramGB + "GB): +18"); }
  else if (ramGB >= 8) { score += 12; breakdown.push("رم استاندارد (" + ramGB + "GB): +12"); }
  else { score += 5; breakdown.push("رم محدود (" + ramGB + "GB): +5"); }

  const vramGB = vramMB / 1024;
  if (vramGB >= 9.5) { score += 45; breakdown.push("VRAM حرفه‌ای (" + vramGB.toFixed(1) + "GB): +45"); }
  else if (vramGB >= 5.5) { score += 35; breakdown.push("VRAM قوی (" + vramGB.toFixed(1) + "GB): +35"); }
  else if (vramGB >= 3.5 || (hasCuda && !integrated)) { score += 22; breakdown.push("GPU مجزا (" + vramGB.toFixed(1) + "GB): +22"); }
  else { score += 4; breakdown.push("گرافیک داخلی / CPU محور: +4"); }

  if (ramFreeGB < 3) { score = Math.max(0, score - 12); breakdown.push("رم آزاد کم: -12"); }

  let recommendedId = "whisper-base";
  let reason = "امتیاز " + score + "/100: مدل Base برای اجرای سریع و بدون فشار پیشنهاد می‌شود.";
  if (score >= 82 && (vramGB >= 9.5 || ramGB >= 24)) {
    recommendedId = "whisper-large-v3-fa";
    reason = "امتیاز " + score + "/100: سخت‌افزار ایستگاه کاری؛ مدل Large v3 کامل روان اجرا می‌شود.";
  } else if (score >= 66 && (!integrated || ramGB >= 16)) {
    recommendedId = "whisper-large-v3-turbo";
    reason = "امتیاز " + score + "/100: بهترین تعادل سرعت و دقت فارسی روی سیستم شما Large v3 Turbo است.";
  } else if (score >= 48 && ramGB >= 12) {
    recommendedId = "whisper-medium";
    reason = "امتیاز " + score + "/100: مدل Medium دقت فارسی بسیار عالی بدون کندی سیستم می‌دهد.";
  } else if (score >= 30 && ramGB >= 6) {
    recommendedId = "whisper-small";
    reason = "امتیاز " + score + "/100: به‌دلیل گرافیک داخلی یا رم متوسط، مدل Small بهینه‌ترین گزینه است.";
  } else if (ramGB < 4) {
    recommendedId = "whisper-tiny";
    reason = "امتیاز " + score + "/100: رم سیستم محدود است؛ مدل Tiny سریع‌ترین اجرا را دارد.";
  }

  const savedModel = readSettings().modelPath;
  const scannedModels = scanLocalModels();
  const activeModelPath =
    savedModel && fs.existsSync(savedModel)
      ? savedModel
      : scannedModels.find((m) => !m.isPartial)?.path || scannedModels[0]?.path || "";

  return {
    cpuCores,
    ramGB,
    ramFreeGB,
    vramMB,
    diskFreeGB,
    gpu,
    hasCuda,
    isIntegratedGpu: integrated,
    installDir,
    modelsDir,
    binDir,
    whisperBin,
    ffmpegBin,
    hasFfmpeg: Boolean(ffmpegBin),
    hardwareScore: score,
    scoreBreakdown: breakdown,
    recommendedId,
    activeModelPath,
    activeModelName: activeModelPath ? path.basename(activeModelPath) : "",
    reason,
  };
}

function sendDownloadStatus(status) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("download:progress", status);
  }
}

let globalBandwidthKBps = 0;

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

function downloadWithRedirects(
  url,
  destPath,
  fileName,
  stepLabel = "",
  maxRedirects = 10,
  options = {},
) {
  return new Promise((resolve, reject) => {
    downloadCancelled = false;
    const tempPath = destPath + ".part";
    const bandwidthKBps = Math.max(0, Number(options.bandwidthKBps ?? globalBandwidthKBps) || 0);
    const expectedSha256 = String(options.expectedSha256 || "").trim().toLowerCase();
    let startedAt = Date.now();
    let sessionBytes = 0;
    let existingBytes = 0;
    try {
      if (fs.existsSync(tempPath)) {
        const st = fs.statSync(tempPath);
        if (st.isFile() && st.size > 0) existingBytes = st.size;
      }
    } catch {
      existingBytes = 0;
    }

    const cleanupPart = () => {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    };

    const doRequest = (currentUrl, redirectsLeft, allowResume = true) => {
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch {
        return reject(new Error("لینک دانلود معتبر نیست: " + currentUrl));
      }
      const client = parsed.protocol === "https:" ? https : http;
      const headers = {
        "User-Agent": "AvaFlow-Desktop/" + APP_VERSION,
        Accept: "*/*",
      };
      const resumeOffset = allowResume && existingBytes > 0 ? existingBytes : 0;
      if (resumeOffset > 0) {
        headers.Range = "bytes=" + resumeOffset + "-";
      }
      const req = client.get(
        currentUrl,
        { headers, timeout: 30000 },
        (res) => {
          const code = res.statusCode || 0;
          if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
            if (redirectsLeft <= 0) return reject(new Error("تعداد ریدایرکت‌ها بیش از حد مجاز است."));
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            res.resume();
            return doRequest(nextUrl, redirectsLeft - 1, allowResume);
          }
          if (code === 416 && resumeOffset > 0) {
            res.resume();
            cleanupPart();
            existingBytes = 0;
            return doRequest(currentUrl, redirectsLeft, false);
          }
          if (code < 200 || code >= 300) {
            res.resume();
            if (code >= 400 && code < 500) cleanupPart();
            return reject(new Error("خطای دانلود با کد HTTP " + code + " (" + fileName + ")"));
          }

          const isResumed = code === 206 && resumeOffset > 0;
          if (!isResumed) {
            cleanupPart();
            existingBytes = 0;
          }
          const contentLen = parseInt(res.headers["content-length"] || "0", 10);
          let total = isResumed ? existingBytes + contentLen : contentLen;
          const contentRange = String(res.headers["content-range"] || "");
          if (contentRange) {
            const m = contentRange.match(/\\/(\\d+)$/);
            if (m && m[1]) total = parseInt(m[1], 10);
          }

          const out = fs.createWriteStream(tempPath, { flags: isResumed ? "a" : "w" });
          startedAt = Date.now();
          sessionBytes = 0;
          let downloaded = isResumed ? existingBytes : 0;
          let lastEmit = 0;
          let throttleTimer = null;

          res.on("data", (chunk) => {
            if (downloadCancelled) {
              if (throttleTimer) clearTimeout(throttleTimer);
              req.destroy();
              out.close();
              return reject(new Error("CANCELLED"));
            }
            sessionBytes += chunk.length;
            downloaded += chunk.length;

            if (bandwidthKBps > 0) {
              const targetMs = (sessionBytes / (bandwidthKBps * 1024)) * 1000;
              const elapsedMs = Date.now() - startedAt;
              if (targetMs > elapsedMs + 25) {
                res.pause();
                throttleTimer = setTimeout(() => {
                  throttleTimer = null;
                  if (!downloadCancelled && !res.destroyed) res.resume();
                }, Math.min(450, targetMs - elapsedMs));
              }
            }

            const now = Date.now();
            if (now - lastEmit > 180) {
              lastEmit = now;
              const elapsedSec = Math.max(0.1, (now - startedAt) / 1000);
              const speedMBs = Math.round((sessionBytes / (1024 * 1024) / elapsedSec) * 10) / 10;
              sendDownloadStatus({
                active: true,
                stepLabel,
                fileName,
                percent: total > 0 ? Math.min(99, Math.round((downloaded / total) * 100)) : 0,
                downloadedMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                totalMB: Math.round((total / (1024 * 1024)) * 10) / 10,
                speedMBs,
                resumed: isResumed,
                done: false,
                error: "",
                savedPath: "",
              });
            }
          });

          res.on("error", (err) => {
            if (throttleTimer) clearTimeout(throttleTimer);
            out.close();
            // Keep .part file so user can resume on next attempt
            reject(err);
          });

          res.pipe(out);
          out.on("finish", () => {
            if (throttleTimer) clearTimeout(throttleTimer);
            out.close(async () => {
              if (downloadCancelled) return;
              try {
                if (fs.existsSync(destPath)) {
                  try { fs.unlinkSync(destPath); } catch {}
                }
                fs.renameSync(tempPath, destPath);
                let sha256 = "";
                try {
                  sha256 = await computeFileSha256(destPath);
                } catch {
                  sha256 = "";
                }
                if (expectedSha256 && (!sha256 || sha256.toLowerCase() !== expectedSha256)) {
                  try { fs.unlinkSync(destPath); } catch {}
                  return reject(new Error("عدم تطابق امضای SHA-256 فایل دانلودشده. لطفاً دوباره دانلود کنید."));
                }
                sendDownloadStatus({
                  active: false,
                  stepLabel,
                  fileName,
                  percent: 100,
                  downloadedMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                  totalMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                  speedMBs: 0,
                  resumed: isResumed,
                  sha256,
                  done: true,
                  error: "",
                  savedPath: destPath,
                });
                resolve({ savedPath: destPath, sha256, resumed: isResumed });
              } catch (e) {
                reject(e);
              }
            });
          });
          out.on("error", (err) => {
            if (throttleTimer) clearTimeout(throttleTimer);
            reject(err);
          });
        },
      );
      req.on("timeout", () => {
        req.destroy(new Error("اتصال دانلود زمان‌بندی (Timeout) شد."));
      });
      req.on("error", (err) => {
        // Keep .part on network drops to support HTTP Range resume
        reject(err);
      });
      activeDownloadReq = req;
    };

    doRequest(url, maxRedirects, true);
  });
}

async function downloadWithFallback(
  primaryUrl,
  fallbackUrl,
  destPath,
  fileName,
  stepLabel,
  options = {},
) {
  try {
    return await downloadWithRedirects(primaryUrl, destPath, fileName, stepLabel, 10, options);
  } catch (err) {
    if (err?.message === "CANCELLED" || !fallbackUrl || fallbackUrl === primaryUrl) {
      throw err;
    }
    logEvent("warn", "Mirror fallback for " + fileName + ": " + String(err?.message || err));
    return await downloadWithRedirects(
      fallbackUrl,
      destPath,
      fileName,
      stepLabel + " (تلاش از آینه جایگزین)",
      10,
      options,
    );
  }
}

function fetchJsonText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          "User-Agent": "AvaFlow-Desktop/" + APP_VERSION,
          Accept: "application/vnd.github+json",
        },
        timeout: 12000,
      },
      (res) => {
        const code = res.statusCode || 0;
        if (code < 200 || code >= 300) {
          res.resume();
          return reject(new Error("HTTP " + code));
        }
        let body = "";
        res.on("data", (chunk) => { body += chunk.toString(); });
        res.on("end", () => {
          try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Timeout")));
    req.on("error", reject);
  });
}

async function resolveWhisperReleaseUrl() {
  // Stable tags on ggml-org/whisper.cpp often ship with zero assets;
  // pre-release build tags (e.g. b5907) contain whisper-bin-x64.zip.
  const verifiedFallback = "https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip";
  try {
    const releases = await fetchJsonText("https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=20");
    if (Array.isArray(releases)) {
      for (const rel of releases) {
        if (rel.draft) continue;
        const assets = Array.isArray(rel.assets) ? rel.assets : [];
        const match = assets.find((a) => a.name === "whisper-bin-x64.zip" && a.browser_download_url);
        if (match) return match.browser_download_url;
      }
    }
  } catch {
    // Fall back to verified release URL
  }
  return verifiedFallback;
}

function extractZipPowerShell(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    const safeZip = zipPath.replace(/'/g, "''");
    const safeDest = destDir.replace(/'/g, "''");
    execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", \`Expand-Archive -LiteralPath '\${safeZip}' -DestinationPath '\${safeDest}' -Force\`],
      { timeout: 120000, windowsHide: true },
      (err, _out, stderr) => (err ? reject(new Error("خطا در استخراج فایل فشرده: " + String(stderr || err.message).slice(-160))) : resolve()),
    );
  });
}

async function installWhisperEngine(stepLabel = "نصب موتور whisper-cli.exe") {
  const { binDir } = getDirs();
  const zipPath = path.join(binDir, "whisper-bin-x64.zip");
  const url = await resolveWhisperReleaseUrl();
  await downloadWithRedirects(url, zipPath, "whisper-bin-x64.zip", stepLabel);
  await extractZipPowerShell(zipPath, binDir);
  try { fs.unlinkSync(zipPath); } catch {}
  const bin = findInDirRecursive(binDir, "whisper-cli.exe") || findInDirRecursive(binDir, "main.exe");
  if (!bin) {
    throw new Error("فایل whisper-cli.exe بعد از استخراج یافت نشد. لطفاً دستی انتخاب کنید یا پوشه مقصد را بررسی کنید.");
  }
  writeSettings({ whisperBin: bin });
  return bin;
}

async function installFfmpegIfMissing(stepLabel = "نصب پیش‌نیاز ffmpeg") {
  const existing = await findFfmpegBin();
  if (existing) return existing;
  const { binDir } = getDirs();
  const zipPath = path.join(binDir, "ffmpeg-essentials.zip");
  const url = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
  await downloadWithRedirects(url, zipPath, "ffmpeg-release-essentials.zip", stepLabel);
  await extractZipPowerShell(zipPath, binDir);
  try { fs.unlinkSync(zipPath); } catch {}
  const found = findInDirRecursive(binDir, "ffmpeg.exe");
  if (found) writeSettings({ ffmpegBin: found });
  return found;
}

function resolveModelUrl(modelId, mirrorMode, customUrl) {
  const info = MODEL_DOWNLOADS[modelId];
  if (!info) return null;
  if (mirrorMode === "custom" && customUrl && /^https?:\\/\\//i.test(customUrl.trim())) {
    return {
      fileName: info.fileName,
      url: resolveCustomFileUrl(customUrl, info.fileName),
      fallbackUrl: "",
    };
  }
  return {
    fileName: info.fileName,
    url: mirrorMode === "mirror" ? info.mirror : info.hf,
    fallbackUrl: mirrorMode === "mirror" ? info.hf : info.mirror,
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 45 * 1024 * 1024) {
        req.destroy();
        return reject(new Error("Payload too large"));
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function stripBase64Prefix(raw) {
  const trimmed = String(raw || "").trim();
  if (trimmed.toLowerCase().startsWith("data:")) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx !== -1) {
      return trimmed.slice(commaIdx + 1).replace(/\\s+/g, "");
    }
  }
  return trimmed.replace(/\\s+/g, "");
}

function isPathInsideDir(targetPath, baseDir) {
  try {
    const resolvedTarget = path.resolve(String(targetPath || ""));
    const resolvedBase = path.resolve(String(baseDir || ""));
    return resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep);
  } catch {
    return false;
  }
}

async function handleNodeProxy(req, res) {
  try {
    const body = await readJsonBody(req);
    const targetUrl = String(body.url || "").trim();
    let parsedUrl;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return sendJson(res, 400, { error: "آدرس Endpoint معتبر نیست." });
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return sendJson(res, 400, { error: "فقط آدرس‌های http و https مجاز هستند." });
    }
    const method = ["GET", "POST", "HEAD"].includes(String(body.method || "POST").toUpperCase())
      ? String(body.method || "POST").toUpperCase()
      : "POST";
    const headers = {};
    if (body.headers && typeof body.headers === "object") {
      for (const [k, v] of Object.entries(body.headers)) {
        const cleanKey = String(k || "").replace(/[\\r\\n:]/g, "").trim();
        if (!cleanKey || ["host", "content-length", "connection", "cookie"].includes(cleanKey.toLowerCase())) continue;
        if (v !== undefined && v !== null) headers[cleanKey] = String(v).replace(/[\\r\\n]/g, "");
      }
    }
    const lowerKeys = new Set(Object.keys(headers).map((k) => k.toLowerCase()));
    if (!lowerKeys.has("user-agent")) headers["User-Agent"] = "AvaFlow/" + APP_VERSION;
    if (!lowerKeys.has("accept")) headers["Accept"] = "application/json, */*";

    let fetchBody;
    if (method !== "GET" && method !== "HEAD") {
      if (body.bodyType === "json") {
        headers["Content-Type"] = headers["Content-Type"] || "application/json";
        fetchBody = JSON.stringify(body.body || {});
      } else if (body.bodyType === "binary-base64" && body.bodyBase64) {
        const cleanCt = String(body.contentType || body.mimeType || "application/octet-stream").split(";")[0].trim();
        headers["Content-Type"] = cleanCt || "application/octet-stream";
        fetchBody = Buffer.from(stripBase64Prefix(body.bodyBase64), "base64");
      } else if (body.bodyType === "multipart" && body.bodyBase64) {
        delete headers["Content-Type"];
        delete headers["content-type"];
        const form = new FormData();
        const raw = Buffer.from(stripBase64Prefix(body.bodyBase64), "base64");
        const cleanMime = String(body.mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
        const safeFileName = String(body.fileName || "ava-audio.webm").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "ava-audio.webm";
        form.append(
          String(body.audioField || "file").replace(/[\\r\\n"]/g, ""),
          new Blob([raw], { type: cleanMime }),
          safeFileName,
        );
        if (body.fields && typeof body.fields === "object") {
          for (const [fk, fv] of Object.entries(body.fields)) {
            if (fv !== undefined && fv !== null) form.append(fk, String(fv));
          }
        }
        fetchBody = form;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    let upstream;
    try {
      upstream = await fetch(targetUrl, {
        method,
        headers,
        body: fetchBody,
        redirect: "error",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    const ct = upstream.headers.get("content-type") || "application/octet-stream";
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      "Content-Type": ct,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(buf);
  } catch (err) {
    if (err && err.name === "AbortError") {
      return sendJson(res, 504, { error: "زمان انتظار برای پاسخ سرور مقصد به پایان رسید." });
    }
    return sendJson(res, 502, { error: String(err?.message || err) });
  }
}

async function runLocalWhisperTranscription(body) {
  const whisperBin = findWhisperBin();
  if (!whisperBin) {
    throw new Error("موتور لوکال whisper-cli.exe نصب نشده است. از تب «مدل لوکال» روی نصب پکیج کلیک کنید.");
  }
  const models = scanLocalModels();
  const savedModel = readSettings().modelPath;
  const preferred = models.find((m) => !m.isPartial)?.path || models[0]?.path;
  const modelPath = savedModel && fs.existsSync(savedModel) ? savedModel : preferred;
  if (!modelPath) {
    throw new Error("هیچ مدل لوکال (.bin) انتخاب یا دانلود نشده است.");
  }
  const ffmpegBin = await findFfmpegBin();
  if (!ffmpegBin) {
    throw new Error("پیش‌نیاز ffmpeg پیدا نشد. از تب «مدل لوکال» پکیج کامل را نصب کنید.");
  }

  const startedAt = Date.now();
  const tmpId = "ava_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const rawMime = String(body.mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
  const inputExt = rawMime.includes("wav") ? ".wav" : rawMime.includes("mp3") || rawMime.includes("mpeg") ? ".mp3" : rawMime.includes("ogg") ? ".ogg" : rawMime.includes("mp4") || rawMime.includes("m4a") ? ".m4a" : ".webm";
  const inputPath = path.join(os.tmpdir(), tmpId + inputExt);
  const wavPath = path.join(os.tmpdir(), tmpId + "_16k.wav");
  const outPrefix = path.join(os.tmpdir(), tmpId + "_out");

  try {
    const cleanedBase64 = stripBase64Prefix(body.audioBase64);
    const inputBuf = Buffer.from(cleanedBase64, "base64");
    fs.writeFileSync(inputPath, inputBuf);

    // Fast path: skip ffmpeg if input is already 16kHz mono 16-bit PCM WAV
    let targetWav = wavPath;
    const isPcm16kMonoWav =
      inputExt === ".wav" &&
      inputBuf.length > 44 &&
      inputBuf.toString("ascii", 0, 4) === "RIFF" &&
      inputBuf.toString("ascii", 8, 12) === "WAVE" &&
      inputBuf.readUInt16LE(20) === 1 &&
      inputBuf.readUInt16LE(22) === 1 &&
      inputBuf.readUInt32LE(24) === 16000 &&
      inputBuf.readUInt16LE(34) === 16;

    if (isPcm16kMonoWav) {
      targetWav = inputPath;
    } else {
      await new Promise((resolve, reject) => {
        execFile(
          ffmpegBin,
          [
            "-y",
            "-loglevel", "error",
            "-i", inputPath,
            "-vn",
            "-af", "highpass=f=80,lowpass=f=7600",
            "-ar", "16000",
            "-ac", "1",
            "-c:a", "pcm_s16le",
            wavPath,
          ],
          { timeout: 60000, windowsHide: true },
          (err) => (err ? reject(new Error("خطا در تبدیل فایل صوتی توسط ffmpeg")) : resolve()),
        );
      });
    }

    const cpuCount = (os.cpus() || []).length || 4;
    const optimalThreads = Math.max(2, Math.min(cpuCount - 1, 16));
    const args = [
      "-m", modelPath,
      "-f", targetWav,
      "-t", String(optimalThreads),
      "-bs", "1",
      "-bo", "1",
      "-tp", "0.0",
      "-nf",
      "-mc", "0",
      "-otxt",
      "-of", outPrefix,
      "-nt",
    ];

    const rawLang = String(body.language || "auto").toLowerCase();
    const langCode = rawLang.startsWith("en") ? "en" : rawLang.startsWith("fa") ? "fa" : "auto";
    args.push("-l", langCode);

    // Help Whisper keep English technical terms in Latin script and numbers as digits
    if (langCode === "auto") {
      args.push("--prompt", "متن فارسی با کلمات تخصصی انگلیسی مثل API, GitHub, React و اعداد 123 و 2026.");
    } else if (langCode === "fa") {
      args.push("--prompt", "متن فارسی روان با املای درست، اصطلاحات انگلیسی مثل API و اعداد 123.");
    }

    await new Promise((resolve, reject) => {
      const child = spawn(whisperBin, args, { windowsHide: true });
      let stderr = "";
      child.stderr.on("data", (d) => (stderr += d.toString()));
      child.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error("خطای اجرای whisper-cli: " + stderr.slice(-180)));
      });
      child.on("error", reject);
    });

    const txtPath = outPrefix + ".txt";
    let rawText = fs.existsSync(txtPath) ? fs.readFileSync(txtPath, "utf8") : "";
    const asrPos = rawText.toLowerCase().lastIndexOf("<asr_text>");
    if (asrPos !== -1) rawText = rawText.slice(asrPos + "<asr_text>".length);
    const text = rawText
      .replace(/<\\/?asr_text>/gi, "")
      .replace(/<\\|[^|]*\\|>/g, "")
      .replace(/^\\s*(?:detected\\s+)?language\\s*[:=]?\\s*[A-Za-z_-]+\\s*(?:<[^>]+>)?\\s*[:\\-]?\\s*/i, "")
      .replace(/\\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER|NOISE)\\]/gi, "")
      .replace(/[ \\t]{2,}/g, " ")
      .trim();
    return {
      text,
      latencyMs: Date.now() - startedAt,
      engine: "local-server",
      model: path.basename(modelPath),
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimated: false },
    };
  } finally {
    for (const p of [inputPath, wavPath, outPrefix + ".txt"]) {
      try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
    }
  }
}

const staticAssetCache = new Map();

function startLocalHttpServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const expectedHost = \`127.0.0.1:\${LOCAL_PORT}\`;
        const reqHost = String(req.headers.host || "").toLowerCase();
        if (reqHost && reqHost !== expectedHost) {
          res.writeHead(403, { "X-Content-Type-Options": "nosniff" });
          return res.end("Forbidden");
        }
        const origin = String(req.headers.origin || "");
        if (req.method === "POST" && origin && origin !== \`http://\${expectedHost}\`) {
          res.writeHead(403, { "X-Content-Type-Options": "nosniff" });
          return res.end("Forbidden");
        }

        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; object-src 'none'");

        const urlObj = new URL(req.url || "/", \`http://127.0.0.1:\${LOCAL_PORT}\`);
        const reqPath = decodeURIComponent(urlObj.pathname);

        if (reqPath === "/api/health") {
          return sendJson(res, 200, {
            ok: true,
            desktop: true,
            cloudAvailable: false,
            localWhisperReady: Boolean(findWhisperBin()),
            localModelsCount: scanLocalModels().length,
          });
        }

        if (reqPath === "/api/proxy/request" && req.method === "POST") {
          return await handleNodeProxy(req, res);
        }

        if (reqPath === "/api/transcribe" && req.method === "POST") {
          const body = await readJsonBody(req);
          try {
            const result = await runLocalWhisperTranscription(body);
            return sendJson(res, 200, result);
          } catch (err) {
            return sendJson(res, 503, {
              error: err?.message || "موتور لوکال آماده نیست. از تب «موتور و API» یک سرویس دلخواه یا از تب «مدل لوکال» پکیج آفلاین را نصب کنید.",
            });
          }
        }

        if (reqPath === "/api/transform" || reqPath === "/api/tts") {
          return sendJson(res, 503, {
            error: "برای تبدیل متن به صوت در نسخه دسکتاپ، در تب «موتور و API» بخش TTS را روی مرورگر (رایگان) یا API شخصی بگذارید.",
          });
        }

        let safeRelative = reqPath === "/" ? "index.html" : reqPath.replace(/^\\/+/, "");
        const rendererRoot = path.resolve(RENDERER_DIR);
        const resolvedPath = path.resolve(rendererRoot, safeRelative);
        if (resolvedPath !== rendererRoot && !resolvedPath.startsWith(rendererRoot + path.sep)) {
          res.writeHead(403);
          return res.end("Forbidden");
        }
        const cachedExact = staticAssetCache.get(resolvedPath);
        if (cachedExact) {
          const ext = path.extname(resolvedPath).toLowerCase();
          const isImmutable = safeRelative.startsWith("assets/") && ext !== ".html";
          res.writeHead(200, {
            "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
            "Cache-Control": isImmutable ? "public, max-age=31536000, immutable" : "no-cache",
            "X-Content-Type-Options": "nosniff",
          });
          return res.end(cachedExact);
        }
        let fileToServe = resolvedPath;
        if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
          fileToServe = path.join(rendererRoot, "index.html");
        }
        const ext = path.extname(fileToServe).toLowerCase();
        const isImmutable = safeRelative.startsWith("assets/") && ext !== ".html";
        const headers = {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": isImmutable ? "public, max-age=31536000, immutable" : "no-cache",
          "X-Content-Type-Options": "nosniff",
        };
        if (staticAssetCache.has(fileToServe)) {
          res.writeHead(200, headers);
          return res.end(staticAssetCache.get(fileToServe));
        }
        fs.readFile(fileToServe, (readErr, buf) => {
          if (readErr) {
            res.writeHead(404);
            return res.end("Not found");
          }
          if (buf.length < 2 * 1024 * 1024) {
            staticAssetCache.set(fileToServe, buf);
          }
          res.writeHead(200, headers);
          res.end(buf);
        });
      } catch (err) {
        logEvent("error", "Local HTTP error: " + String(err?.message || err));
        res.writeHead(500);
        res.end("Internal Error");
      }
    });
    server.on("error", reject);
    server.listen(LOCAL_PORT, "127.0.0.1", () => {
      localServer = server;
      resolve(server);
    });
  });
}

function createTrayIcon() {
  try {
    const trayPath = path.join(__dirname, "tray.png");
    if (fs.existsSync(trayPath)) {
      const img = nativeImage.createFromPath(trayPath);
      if (img && !img.isEmpty()) return img.resize({ width: 16, height: 16 });
    }
    const iconPngPath = path.join(__dirname, "..", "build", "icon.png");
    if (fs.existsSync(iconPngPath)) {
      const img = nativeImage.createFromPath(iconPngPath);
      if (img && !img.isEmpty()) return img.resize({ width: 16, height: 16 });
    }
  } catch {
    // fallback to embedded icon
  }
  const base64Png =
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABOSURBVDhPYxgFo2AUjAIIYGRk/M9AMgYDBnQ2SBu6OAMDAwMzMyMDmQYwMjL+Z2BgwOICskg1gJGREa8BmAYwwQ2gGgYDbmOAAQYA8KQLN1kI13EAAAAASUVORK5CYII=";
  return nativeImage.createFromDataURL("data:image/png;base64," + base64Png);
}

function getTargetDisplay() {
  const displays = screen.getAllDisplays();
  const s = readSettings();
  const pref = String(s.targetDisplayId || "primary");
  if (pref === "cursor") {
    try {
      return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    } catch {
      return screen.getPrimaryDisplay();
    }
  }
  if (pref !== "primary") {
    const matched = displays.find((d) => String(d.id) === pref);
    if (matched) return matched;
  }
  return screen.getPrimaryDisplay();
}

function listDisplaysInfo() {
  const primaryId = String(screen.getPrimaryDisplay().id);
  return screen.getAllDisplays().map((d, idx) => ({
    id: String(d.id),
    label: d.label || ("نمایشگر " + (idx + 1)),
    width: d.bounds.width,
    height: d.bounds.height,
    scaleFactor: d.scaleFactor || 1,
    isPrimary: String(d.id) === primaryId,
  }));
}

function computeTightBounds(cfg) {
  const wa = getTargetDisplay().workArea;
  const mode = String(cfg?.mode || "idle");
  const pos = String(cfg?.position || "top-center");
  const scale = Math.max(0.85, Math.min(1.25, Number(cfg?.scale || 1)));
  const hasToast = Boolean(cfg?.hasToast);
  const topPct =
    typeof cfg?.topXPercent === "number"
      ? Math.max(6, Math.min(94, cfg.topXPercent))
      : pos === "top-left"
        ? 12
        : pos === "top-right"
          ? 88
          : 50;

  let w = Math.round(284 * scale);
  let h = Math.round(98 * scale);

  if (mode === "onboarding") {
    w = Math.min(560, wa.width - 24);
    h = Math.min(640, wa.height - 32);
    return {
      x: Math.round(wa.x + (wa.width - w) / 2),
      y: Math.round(wa.y + (wa.height - h) / 2),
      width: w,
      height: h,
    };
  }
  if (mode === "expanded") {
    w = Math.min(896, wa.width - 24);
    h = Math.min(760, wa.height - 24);
  } else if (mode === "quick-result") {
    w = Math.min(556, wa.width - 24);
    h = 178;
  } else if (mode === "recording") {
    w = Math.min(510, wa.width - 24);
    h = 118;
  } else if (mode === "processing") {
    w = Math.min(468, wa.width - 24);
    h = 114;
  } else if (mode === "hover") {
    w = Math.min(498, wa.width - 24);
    h = 114;
  } else if (mode === "tucked") {
    w = 186;
    h = 34;
  }

  if (hasToast && mode !== "expanded" && mode !== "tucked") {
    h += 54;
  }

  w = Math.max(120, Math.min(w, wa.width));
  h = Math.max(28, Math.min(h, wa.height));

  let x = Math.round(wa.x + (wa.width - w) * (topPct / 100));
  if (pos === "bottom-center") {
    x = Math.round(wa.x + (wa.width - w) / 2);
  }
  x = Math.max(wa.x, Math.min(x, wa.x + wa.width - w));
  const y = pos === "bottom-center" ? Math.round(wa.y + wa.height - h - 6) : Math.round(wa.y + 4);
  return { x, y, width: w, height: h };
}

let lastWindowModeCfg = { mode: "idle", position: "top-center", topXPercent: 50, scale: 1, hasToast: false };
let syncBoundsFn = null;

function applyWindowMode(cfg) {
  if (cfg && typeof cfg === "object") {
    lastWindowModeCfg = { ...lastWindowModeCfg, ...cfg };
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const next = computeTightBounds(lastWindowModeCfg);
  const cur = mainWindow.getBounds();
  if (
    Math.abs(cur.x - next.x) > 1 ||
    Math.abs(cur.y - next.y) > 1 ||
    Math.abs(cur.width - next.width) > 1 ||
    Math.abs(cur.height - next.height) > 1
  ) {
    mainWindow.setBounds(next);
  }
}

function createOverlayWindow() {
  const icoPath = path.join(__dirname, "..", "build", "icon.ico");
  const initBounds = computeTightBounds(lastWindowModeCfg);
  mainWindow = new BrowserWindow({
    x: initBounds.x,
    y: initBounds.y,
    width: initBounds.width,
    height: initBounds.height,
    ...(fs.existsSync(icoPath) ? { icon: icoPath } : {}),
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    backgroundColor: "#00000000",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: true,
      spellcheck: false,
    },
  });

  // Always a real native clickable & touchable window — tight bounds keep the rest of Windows 100% free!
  mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  mainWindow.setIgnoreMouseEvents(false);

  const syncBounds = () => {
    applyWindowMode(lastWindowModeCfg);
  };
  syncBoundsFn = syncBounds;
  screen.on("display-metrics-changed", syncBounds);
  screen.on("display-added", syncBounds);
  screen.on("display-removed", syncBounds);

  const localOrigin = \`http://127.0.0.1:\${LOCAL_PORT}\`;
  mainWindow.loadURL(\`\${localOrigin}/?desktop=1\`);
  const isAutoStartLaunch = Array.isArray(process.argv) && process.argv.includes("--autostart");
  const revealOverlayWindow = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (isHiddenByRule()) return;
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
    mainWindow.moveTop();
  };
  mainWindow.once("ready-to-show", () => {
    if (isAutoStartLaunch) {
      // Allow Windows shell / DPI scaling to finish settling after login
      setTimeout(revealOverlayWindow, 900);
    } else {
      revealOverlayWindow();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\\/\\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!String(url || "").startsWith(localOrigin)) {
      event.preventDefault();
      if (/^https:\\/\\//i.test(url)) shell.openExternal(url);
    }
  });
  mainWindow.on("closed", () => {
    stopOverlayWatchdog();
    mainWindow = null;
  });
  startOverlayWatchdog();
}

let currentPinned = true;
let gazeEnabled = true;
let liveDetectMusic = true;
let liveDetectVpn = true;
let overlayWatchdogTimer = null;
let gazeTimer = null;
let lastTopEdgeEmitMs = 0;
let lastZOrderKickMs = 0;
let lastCursorX = -9999;
let lastCursorY = -9999;
let lastCursorOutside = false;
let lastGazeX = 99;
let lastGazeY = 99;

function stopIgnoreMouseWatchdog() {
  // No-op: click-through overlay watchdogs are replaced by tight native window bounds.
}

function stopOverlayWatchdog() {
  if (overlayWatchdogTimer) {
    clearInterval(overlayWatchdogTimer);
    overlayWatchdogTimer = null;
  }
  if (gazeTimer) {
    clearInterval(gazeTimer);
    gazeTimer = null;
  }
}

function isHiddenByRule() {
  const s = readSettings();
  return Boolean(s.manualPaused) || Boolean(currentHiddenByApp) || Boolean(currentHiddenByFullscreen);
}

function revealOverlayNow(sendShowEvent) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!sendShowEvent && isHiddenByRule()) return;
  try {
    applyWindowMode(lastWindowModeCfg);
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
    mainWindow.moveTop();
    if (sendShowEvent) {
      mainWindow.webContents.send("overlay:show-island");
    }
  } catch {
    // ignore transient window errors
  }
}

function startGazeAndHandleTimer() {
  if (gazeTimer) return;
  // Ultra-lightweight native Win32 GetCursorPos (~0.002ms, zero process spawns, zero IPC when idle!)
  gazeTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (isHiddenByRule() || !mainWindow.isVisible()) return;
    const mode = lastWindowModeCfg.mode;
    if (mode !== "tucked" && (!gazeEnabled || mode === "onboarding")) return;

    let pt;
    let b;
    try {
      pt = screen.getCursorScreenPoint();
      b = mainWindow.getBounds();
    } catch {
      return;
    }

    if (mode === "tucked") {
      const now = Date.now();
      const insideHandle =
        pt.x >= b.x - 10 &&
        pt.x <= b.x + b.width + 10 &&
        pt.y >= b.y - 6 &&
        pt.y <= b.y + b.height + 10;
      if (insideHandle && now - lastTopEdgeEmitMs > 300) {
        lastTopEdgeEmitMs = now;
        try { mainWindow.webContents.send("overlay:top-edge-hover"); } catch {}
      }
      return;
    }

    // Track whether the cursor is outside the tight window so unpinned auto-collapse NEVER misses a fast exit
    const outsideWin =
      pt.x < b.x - 14 ||
      pt.x > b.x + b.width + 14 ||
      pt.y < b.y - 10 ||
      pt.y > b.y + b.height + 14;
    if (outsideWin !== lastCursorOutside) {
      lastCursorOutside = outsideWin;
      try { mainWindow.webContents.send("overlay:cursor-outside", outsideWin); } catch {}
    }

    // Skip gaze IPC when mouse hasn't moved
    if (Math.abs(pt.x - lastCursorX) < 2 && Math.abs(pt.y - lastCursorY) < 2) return;
    lastCursorX = pt.x;
    lastCursorY = pt.y;

    let wa;
    try {
      wa = screen.getDisplayNearestPoint({ x: b.x + Math.round(b.width / 2), y: b.y + Math.round(b.height / 2) }).workArea;
    } catch {
      wa = { width: 1280, height: 720 };
    }
    const cx = b.x + b.width * 0.5;
    const cy = b.y + b.height * 0.5;
    const normX = Math.max(-1, Math.min(1, (pt.x - cx) / Math.max(wa.width * 0.28, 240)));
    const normY = Math.max(-1, Math.min(1, (pt.y - cy) / Math.max(wa.height * 0.34, 220)));

    if (Math.abs(normX - lastGazeX) > 0.015 || Math.abs(normY - lastGazeY) > 0.015) {
      lastGazeX = normX;
      lastGazeY = normY;
      try {
        mainWindow.webContents.send("overlay:cursor-gaze", {
          x: Math.round(normX * 1000) / 1000,
          y: Math.round(normY * 1000) / 1000,
        });
      } catch {}
    }
  }, 50);
}

function startOverlayWatchdog() {
  startGazeAndHandleTimer();
  if (overlayWatchdogTimer) return;
  // Calm 1.6s background housekeeping watchdog (uses cached settings — zero disk I/O!)
  overlayWatchdogTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      stopOverlayWatchdog();
      return;
    }
    const s = readSettings();
    const hiddenByRule = Boolean(s.manualPaused) || Boolean(currentHiddenByApp) || Boolean(currentHiddenByFullscreen);
    const now = Date.now();

    // 1) Track active external window so clicking Mic restores Chrome URL bar / Word / Notepad
    if (process.platform === "win32" && win32WorkerReady && !mainWindow.isFocused()) {
      rememberForegroundWindowWin32().catch(() => {});
    }

    if (isHiddenByRule()) {
      if (mainWindow.isVisible()) mainWindow.hide();
      return;
    }

    // 2) Gently maintain top-most status when not actively focused
    if (now - lastZOrderKickMs > 5000 && !mainWindow.isFocused()) {
      lastZOrderKickMs = now;
      try {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
      } catch {
        // ignore
      }
    }
  }, 1600);
}

function applyIgnoreMouse() {
  // Always keep our tight native window clickable and touchable!
  if (mainWindow && !mainWindow.isDestroyed()) {
    try { mainWindow.setIgnoreMouseEvents(false); } catch {}
  }
}

let rebuildTrayMenuFn = null;

const WIN_RUN_REG_KEY = "HKCU\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run";
const WIN_RUN_REG_VALUE = "AvaFlow";

function hasWindowsRunRegistry() {
  if (process.platform !== "win32") return false;
  try {
    execFileSync("reg.exe", ["query", WIN_RUN_REG_KEY, "/v", WIN_RUN_REG_VALUE], {
      windowsHide: true,
      stdio: "ignore",
      timeout: 4000,
    });
    return true;
  } catch {
    return false;
  }
}

function setWindowsRunRegistry(enabled) {
  if (process.platform !== "win32") return false;
  try {
    if (enabled) {
      const cmd = \`"\${process.execPath}" --autostart\`;
      execFileSync(
        "reg.exe",
        ["add", WIN_RUN_REG_KEY, "/v", WIN_RUN_REG_VALUE, "/t", "REG_SZ", "/d", cmd, "/f"],
        { windowsHide: true, stdio: "ignore", timeout: 4000 },
      );
    } else {
      try {
        execFileSync(
          "reg.exe",
          ["delete", WIN_RUN_REG_KEY, "/v", WIN_RUN_REG_VALUE, "/f"],
          { windowsHide: true, stdio: "ignore", timeout: 4000 },
        );
      } catch {
        // Value already absent
      }
    }
    return true;
  } catch {
    return false;
  }
}

function getAutoStartEnabled() {
  if (process.platform === "win32") {
    if (hasWindowsRunRegistry()) return true;
  }
  try {
    const info = app.getLoginItemSettings({ path: process.execPath, args: ["--autostart"] });
    if (typeof info?.openAtLogin === "boolean") return info.openAtLogin;
  } catch {
    // ignore
  }
  return Boolean(readSettings().startAtLogin);
}

function setAutoStartEnabled(enabled) {
  const next = Boolean(enabled);
  let loginItemOk = false;
  let registryOk = false;
  let lastErr = null;
  try {
    app.setLoginItemSettings({
      openAtLogin: next,
      path: process.execPath,
      args: ["--autostart"],
    });
    loginItemOk = true;
  } catch (err) {
    lastErr = err;
  }
  if (process.platform === "win32") {
    registryOk = setWindowsRunRegistry(next);
  }
  if (!loginItemOk && !registryOk) {
    return {
      ok: false,
      error: "خطا در تغییر تنظیمات استارت‌آپ ویندوز: " + String(lastErr?.message || lastErr || "unknown"),
    };
  }
  writeSettings({ startAtLogin: next });
  if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
  return { ok: true, enabled: next };
}

let activeHotkeyAccelerator = "CommandOrControl+Space";

function formatHotkeyLabel(accel) {
  return String(accel || "CommandOrControl+Space")
    .replace(/CommandOrControl/gi, "Ctrl")
    .replace(/Control/gi, "Ctrl")
    .replace(/AltGr/gi, "AltGr")
    .replace(/\\+/g, " + ");
}

function registerGlobalHotkey(nextAccel) {
  const clean = String(nextAccel || "").trim() || "CommandOrControl+Space";
  const prev = activeHotkeyAccelerator;
  try {
    if (prev) globalShortcut.unregister(prev);
  } catch {
    // ignore
  }
  const handler = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const s = readSettings();
    if (s.manualPaused || currentHiddenByApp || currentHiddenByFullscreen) return;
    rememberForegroundWindowWin32().catch(() => {});
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    mainWindow.webContents.send("hotkey:toggle-record");
  };
  try {
    const ok = globalShortcut.register(clean, handler);
    if (!ok) {
      if (prev) {
        try { globalShortcut.register(prev, handler); } catch {}
      }
      return {
        ok: false,
        error: "این میانبر توسط برنامه دیگری اشغال است یا معتبر نیست.",
        accelerator: prev,
        label: formatHotkeyLabel(prev),
      };
    }
    activeHotkeyAccelerator = clean;
    writeSettings({ hotkeyAccelerator: clean });
    if (tray) tray.setToolTip("Ava Flow — آوا فلو (" + formatHotkeyLabel(clean) + ")");
    if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
    return { ok: true, accelerator: clean, label: formatHotkeyLabel(clean) };
  } catch (err) {
    if (prev) {
      try { globalShortcut.register(prev, handler); } catch {}
    }
    return {
      ok: false,
      error: "فرمت میانبر معتبر نیست: " + String(err?.message || err),
      accelerator: prev,
      label: formatHotkeyLabel(prev),
    };
  }
}

function setupTray() {
  try {
    tray = new Tray(createTrayIcon());
    tray.setToolTip("Ava Flow — آوا فلو (" + formatHotkeyLabel(activeHotkeyAccelerator) + ")");
    const rebuildMenu = () => {
      const autoStartOn = getAutoStartEnabled();
      const s = readSettings();
      const manualPaused = Boolean(s.manualPaused);
      const hiddenReason = currentHiddenByApp
        ? "مخفی موقت به‌دلیل برنامه: " + currentHiddenByApp
        : currentHiddenByFullscreen
          ? "مخفی موقت به‌دلیل حالت تمام‌صفحه"
          : "";
      const menu = Menu.buildFromTemplate([
        ...(hiddenReason
          ? [
              { label: hiddenReason, enabled: false },
              { type: "separator" },
            ]
          : []),
        {
          label: "شروع / توقف ضبط (" + formatHotkeyLabel(activeHotkeyAccelerator) + ")",
          enabled: !manualPaused && !currentHiddenByApp && !currentHiddenByFullscreen,
          click: () => {
            if (mainWindow && !manualPaused && !currentHiddenByApp && !currentHiddenByFullscreen) {
              if (!mainWindow.isVisible()) mainWindow.showInactive();
              mainWindow.webContents.send("hotkey:toggle-record");
            }
          },
        },
        {
          label: "نمایش و آوردن آوا فلو به بالا",
          click: () => {
            writeSettings({ manualPaused: false });
            currentHiddenByApp = "";
            currentHiddenByFullscreen = false;
            revealOverlayNow(true);
            notifyRulesStatus();
            rebuildMenu();
          },
        },
        {
          label: "سنجاق / نمایش دائم بالای صفحه",
          type: "checkbox",
          checked: currentPinned,
          click: (item) => {
            currentPinned = Boolean(item.checked);
            if (currentPinned) {
              writeSettings({ manualPaused: false });
              revealOverlayNow(true);
            }
            rebuildMenu();
          },
        },
        {
          label: "حالت بازی / مخفی موقت (Pause)",
          type: "checkbox",
          checked: manualPaused,
          click: (item) => {
            writeSettings({ manualPaused: item.checked });
            checkRulesOnce().catch(() => {});
            notifyRulesStatus();
            rebuildMenu();
          },
        },
        {
          label: mainWindow && mainWindow.isVisible() ? "مخفی کردن آوا فلو" : "نمایش آوا فلو",
          click: () => {
            if (!mainWindow) return;
            if (mainWindow.isVisible()) mainWindow.hide();
            else {
              writeSettings({ manualPaused: false });
              revealOverlayNow(true);
            }
            rebuildMenu();
          },
        },
        { type: "separator" },
        {
          label: "باز کردن پوشه نصب مدل‌ها",
          click: () => shell.openPath(getDirs().installDir),
        },
        {
          label: "بررسی به‌روزرسانی از GitHub",
          click: () => {
            checkForUpdatesNow().catch(() => {});
          },
        },
        {
          label: "تنظیمات میکروفون ویندوز",
          click: () => shell.openExternal("ms-settings:privacy-microphone"),
        },
        {
          label: "راه‌اندازی خودکار با ویندوز",
          type: "checkbox",
          checked: autoStartOn,
          click: (item) => {
            setAutoStartEnabled(item.checked);
          },
        },
        { type: "separator" },
        { label: "خروج کامل از Ava Flow", click: () => app.quit() },
      ]);
      tray.setContextMenu(menu);
    };
    rebuildTrayMenuFn = rebuildMenu;
    rebuildMenu();
    tray.on("click", () => {
      writeSettings({ manualPaused: false });
      revealOverlayNow(true);
      rebuildMenu();
    });
  } catch (err) {
    console.warn("Tray unavailable:", err);
  }
}

function registerIpcHandlers() {
  ipcMain.on("overlay:ignore-mouse", () => {
    applyIgnoreMouse();
  });

  ipcMain.on("overlay:set-window-mode", (_event, cfg) => {
    applyWindowMode(cfg);
  });

  ipcMain.on("overlay:set-pinned", (_event, pinned) => {
    currentPinned = Boolean(pinned);
    if (currentPinned) {
      revealOverlayNow(false);
    }
    if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
  });

  ipcMain.on("overlay:set-focusable", () => {
    // No-op: window stays normally focusable for reliable Windows mouse & touch input.
  });

  ipcMain.on("overlay:set-gaze-enabled", (_event, enabled) => {
    gazeEnabled = Boolean(enabled);
    if (!gazeEnabled) {
      lastGazeX = 99;
      lastGazeY = 99;
    }
  });

  ipcMain.on("live:set-config", (_event, cfg) => {
    if (typeof cfg?.detectMusic === "boolean") liveDetectMusic = cfg.detectMusic;
    if (typeof cfg?.detectNetworkVpn === "boolean") liveDetectVpn = cfg.detectNetworkVpn;
  });

  ipcMain.handle("system:copy-text", async (_event, text) => {
    try {
      const value = String(text ?? "");
      clipboard.writeText(value);
      return { ok: clipboard.readText() === value || value.length === 0 };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("system:open-mic-settings", async () => {
    await shell.openExternal("ms-settings:privacy-microphone");
  });

  ipcMain.handle("system:info", async () => getSystemInfo());

  ipcMain.handle("models:get-install-dir", async () => getDirs().installDir);

  ipcMain.handle("models:pick-install-dir", async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "انتخاب پوشه نصب مدل‌های لوکال و پیش‌نیازها",
      properties: ["openDirectory", "createDirectory"],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const chosen = res.filePaths[0];
    writeSettings({ installDir: chosen });
    getDirs();
    return chosen;
  });

  ipcMain.handle("models:set-install-dir", async (_event, dir) => {
    try {
      const clean = String(dir || "").trim();
      if (!clean) return { ok: false, error: "مسیر خالی است." };
      fs.mkdirSync(clean, { recursive: true });
      const testFile = path.join(clean, ".avaflow-write-test");
      fs.writeFileSync(testFile, "ok", "utf8");
      fs.unlinkSync(testFile);
      writeSettings({ installDir: clean });
      getDirs();
      return { ok: true, installDir: clean };
    } catch (err) {
      return { ok: false, error: "این پوشه قابل نوشتن نیست یا مسیر نامعتبر است: " + String(err?.message || err) };
    }
  });

  ipcMain.handle("models:open-install-dir", async () => {
    await shell.openPath(getDirs().installDir);
  });

  ipcMain.handle("models:scan", async () => scanLocalModels());

  ipcMain.handle("models:scan-tts", async () => scanLocalTtsModels());

  ipcMain.handle("models:scan-partial", async () => scanPartialFiles());

  ipcMain.handle("models:pick-file", async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "انتخاب فایل مدل لوکال",
      properties: ["openFile"],
      filters: [{ name: "AI Voice Models", extensions: ["bin", "gguf", "onnx", "pth", "safetensors"] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    writeSettings({ modelPath: res.filePaths[0] });
    return res.filePaths[0];
  });

  ipcMain.handle("models:set-active-model", async (_event, filePath) => {
    try {
      const clean = path.resolve(String(filePath || "").trim());
      const ext = path.extname(clean).toLowerCase();
      const allowedExt = [".bin", ".gguf", ".onnx", ".pth", ".safetensors"];
      if (!allowedExt.includes(ext)) {
        return { ok: false, error: "پسوند فایل مدل مجاز نیست." };
      }
      if (!clean || !fs.existsSync(clean) || !fs.statSync(clean).isFile()) {
        return { ok: false, error: "فایل مدل در این مسیر یافت نشد." };
      }
      writeSettings({ modelPath: clean });
      return { ok: true, modelPath: clean, modelName: path.basename(clean) };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("models:pick-bin", async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: "انتخاب فایل اجرایی whisper-cli.exe",
      properties: ["openFile"],
      filters: [{ name: "Executable", extensions: ["exe"] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    writeSettings({ whisperBin: res.filePaths[0] });
    return res.filePaths[0];
  });

  ipcMain.handle("models:download", async (_event, payload) => {
    const modelId = typeof payload === "string" ? payload : payload?.modelId;
    const mirrorMode = typeof payload === "object" ? payload?.mirrorMode || "hf" : "hf";
    const customUrl = typeof payload === "object" ? payload?.customUrl || "" : "";
    const bandwidthKBps = typeof payload === "object" ? Number(payload?.bandwidthKBps || 0) : 0;
    const expectedSha256 = typeof payload === "object" ? String(payload?.expectedSha256 || "") : "";
    const resolved = resolveModelUrl(modelId, mirrorMode, customUrl);
    if (!resolved) return { ok: false, error: "مدل در لیست دانلود یافت نشد." };
    try {
      const destPath = path.join(getDirs().modelsDir, resolved.fileName);
      const res = await downloadWithFallback(
        resolved.url,
        resolved.fallbackUrl,
        destPath,
        resolved.fileName,
        "دانلود مدل",
        { bandwidthKBps, expectedSha256 },
      );
      writeSettings({ modelPath: destPath });
      return { ok: true, savedPath: destPath, sha256: res?.sha256 || "", resumed: Boolean(res?.resumed) };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود متوقف شد (قابل ادامه از بخش قبل)." : String(err?.message || err);
      if (err?.message !== "CANCELLED") logEvent("error", "Model download: " + msg);
      sendDownloadStatus({ active: false, fileName: resolved.fileName, percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("models:download-tts", async (_event, payload) => {
    const ttsModelId = typeof payload === "string" ? payload : payload?.ttsModelId;
    const mirrorMode = typeof payload === "object" ? payload?.mirrorMode || "hf" : "hf";
    const customUrl = typeof payload === "object" ? payload?.customUrl || "" : "";
    const bandwidthKBps = typeof payload === "object" ? Number(payload?.bandwidthKBps || 0) : 0;
    const resolved = resolveTtsModelUrl(ttsModelId, mirrorMode, customUrl);
    if (!resolved) return { ok: false, error: "مدل TTS در لیست دانلود یافت نشد." };
    try {
      const { ttsModelsDir } = getDirs();
      const destPath = path.join(ttsModelsDir, resolved.fileName);
      const res = await downloadWithFallback(
        resolved.url,
        resolved.fallbackUrl,
        destPath,
        resolved.fileName,
        "دانلود مدل متن به صوت",
        { bandwidthKBps },
      );
      if (resolved.configUrl && resolved.configFileName) {
        const cfgPath = path.join(ttsModelsDir, resolved.configFileName);
        await downloadWithFallback(
          resolved.configUrl,
          resolved.configFallbackUrl,
          cfgPath,
          resolved.configFileName,
          "دانلود فایل تنظیمات صدا",
          { bandwidthKBps },
        );
      }
      return { ok: true, savedPath: destPath, sha256: res?.sha256 || "" };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود متوقف شد (قابل ادامه)." : String(err?.message || err);
      if (err?.message !== "CANCELLED") logEvent("error", "TTS download: " + msg);
      sendDownloadStatus({ active: false, fileName: resolved.fileName, percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("models:download-pack", async (_event, payload) => {
    const modelId = payload?.modelId;
    const mirrorMode = payload?.mirrorMode || "hf";
    const customUrl = payload?.customUrl || "";
    const bandwidthKBps = Number(payload?.bandwidthKBps || 0);
    const resolved = resolveModelUrl(modelId, mirrorMode, customUrl);
    if (!resolved) return { ok: false, error: "مدل انتخابی نامعتبر است." };

    const steps = [];
    try {
      if (!findWhisperBin()) {
        await installWhisperEngine("گام ۱/۳: دانلود موتور whisper-cli.exe");
        steps.push("whisper-cli نصب شد");
      }
      if (!(await findFfmpegBin())) {
        try {
          await installFfmpegIfMissing("گام ۲/۳: دانلود پیش‌نیاز ffmpeg");
          steps.push("ffmpeg نصب شد");
        } catch (ffErr) {
          if (ffErr?.message === "CANCELLED") throw ffErr;
          steps.push("ffmpeg نصب نشد (می‌توانید بعداً اضافه کنید)");
        }
      }
      const destPath = path.join(getDirs().modelsDir, resolved.fileName);
      await downloadWithFallback(
        resolved.url,
        resolved.fallbackUrl,
        destPath,
        resolved.fileName,
        "گام ۳/۳: دانلود مدل " + resolved.fileName,
        { bandwidthKBps },
      );
      writeSettings({ modelPath: destPath });
      steps.push(resolved.fileName + " نصب شد");
      return { ok: true, steps };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود متوقف شد (قابل ادامه)." : String(err?.message || err);
      if (err?.message !== "CANCELLED") logEvent("error", "Pack download: " + msg);
      sendDownloadStatus({ active: false, fileName: resolved.fileName, percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("whisper:install", async () => {
    try {
      const bin = await installWhisperEngine("نصب موتور whisper-cli.exe");
      return { ok: true, bin };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "نصب لغو شد." : String(err?.message || err);
      sendDownloadStatus({ active: false, stepLabel: "نصب موتور whisper-cli.exe", fileName: "whisper-bin-x64.zip", percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("models:delete-file", async (_event, filePath) => {
    try {
      const clean = path.resolve(String(filePath || ""));
      const { modelsDir, ttsModelsDir } = getDirs();
      if (!isPathInsideDir(clean, modelsDir) && !isPathInsideDir(clean, ttsModelsDir)) {
        return { ok: false, error: "حذف فایل فقط داخل پوشه مدل‌های آوا فلو مجاز است." };
      }
      if (!clean || !fs.existsSync(clean)) return { ok: false, error: "فایل یافت نشد." };
      const st = fs.statSync(clean);
      if (!st.isFile()) return { ok: false, error: "مسیر انتخاب‌شده فایل نیست." };
      const freedMB = Math.round((st.size / (1024 * 1024)) * 100) / 100;
      fs.unlinkSync(clean);
      if (readSettings().modelPath === clean) writeSettings({ modelPath: "" });
      return { ok: true, freedMB };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("models:delete-partial", async () => {
    try {
      const partials = scanPartialFiles();
      let bytes = 0;
      let count = 0;
      for (const f of partials) {
        try {
          if (fs.existsSync(f.path)) {
            bytes += fs.statSync(f.path).size;
            fs.unlinkSync(f.path);
            if (readSettings().modelPath === f.path) writeSettings({ modelPath: "" });
            count += 1;
          }
        } catch {
          // ignore individual locked file
        }
      }
      return { ok: true, count, freedMB: Math.round((bytes / (1024 * 1024)) * 100) / 100 };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("models:delete-all-models", async () => {
    try {
      const { modelsDir, ttsModelsDir } = getDirs();
      const bytes = getDirSizeBytes(modelsDir) + getDirSizeBytes(ttsModelsDir);
      let count = scanLocalModels().length + scanLocalTtsModels().length;
      fs.rmSync(modelsDir, { recursive: true, force: true });
      fs.rmSync(ttsModelsDir, { recursive: true, force: true });
      fs.mkdirSync(modelsDir, { recursive: true });
      fs.mkdirSync(ttsModelsDir, { recursive: true });
      writeSettings({ modelPath: "" });
      return { ok: true, count, freedMB: Math.round((bytes / (1024 * 1024)) * 10) / 10 };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("models:delete-all-packs", async () => {
    try {
      const { modelsDir, ttsModelsDir, binDir } = getDirs();
      const bytes = getDirSizeBytes(modelsDir) + getDirSizeBytes(ttsModelsDir) + getDirSizeBytes(binDir);
      fs.rmSync(modelsDir, { recursive: true, force: true });
      fs.rmSync(ttsModelsDir, { recursive: true, force: true });
      fs.rmSync(binDir, { recursive: true, force: true });
      fs.mkdirSync(modelsDir, { recursive: true });
      fs.mkdirSync(ttsModelsDir, { recursive: true });
      fs.mkdirSync(binDir, { recursive: true });
      writeSettings({ whisperBin: "", ffmpegBin: "", modelPath: "" });
      return { ok: true, freedMB: Math.round((bytes / (1024 * 1024)) * 10) / 10 };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("models:cancel-download", async () => {
    downloadCancelled = true;
    if (activeDownloadReq) {
      try { activeDownloadReq.destroy(); } catch {}
      activeDownloadReq = null;
    }
  });

  ipcMain.handle("download:set-bandwidth", async (_event, kbps) => {
    globalBandwidthKBps = Math.max(0, Number(kbps) || 0);
    writeSettings({ maxBandwidthKBps: globalBandwidthKBps });
    return { ok: true, kbps: globalBandwidthKBps };
  });

  ipcMain.handle("models:verify-sha256", async (_event, filePath) => {
    try {
      const clean = path.resolve(String(filePath || ""));
      const { installDir } = getDirs();
      const savedModel = readSettings().modelPath ? path.resolve(String(readSettings().modelPath)) : "";
      if (!isPathInsideDir(clean, installDir) && clean !== savedModel) {
        return { ok: false, error: "بررسی فایل فقط برای مدل‌های آوا فلو مجاز است." };
      }
      if (!clean || !fs.existsSync(clean) || !fs.statSync(clean).isFile()) {
        return { ok: false, error: "فایل یافت نشد." };
      }
      const sha256 = await computeFileSha256(clean);
      return { ok: true, sha256 };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  });

  ipcMain.handle("app:get-autostart", async () => getAutoStartEnabled());

  ipcMain.handle("app:set-autostart", async (_event, enabled) => setAutoStartEnabled(enabled));

  // ===== OS-level encrypted secrets IPC =====
  ipcMain.handle("security:status", async () => getSecurityStatus());
  ipcMain.handle("security:load-secrets", async () => loadSecrets());
  ipcMain.handle("security:save-secrets", async (_event, secrets) => saveSecrets(secrets));
  ipcMain.handle("security:clear-secrets", async () => clearSecrets());

  // ===== GitHub Auto-Updater IPC =====
  ipcMain.handle("updater:check", async () => await checkForUpdatesNow());
  ipcMain.handle("updater:download", async (_event, opts) => await downloadUpdateNow(opts));
  ipcMain.handle("updater:install", async () => await installUpdateNow());
  ipcMain.handle("updater:set-auto", async (_event, enabled) => {
    const next = Boolean(enabled);
    writeSettings({ autoUpdateEnabled: next });
    return { ok: true, enabled: next };
  });

  // ===== Multi-Monitor & DPI IPC =====
  ipcMain.handle("display:list", async () => listDisplaysInfo());
  ipcMain.handle("display:set-target", async (_event, displayId) => {
    const id = String(displayId || "primary");
    writeSettings({ targetDisplayId: id });
    if (typeof syncBoundsFn === "function") syncBoundsFn();
    return { ok: true, displayId: id };
  });

  // ===== Customizable Global Hotkey IPC =====
  ipcMain.handle("hotkey:get", async () => ({
    accelerator: activeHotkeyAccelerator,
    label: formatHotkeyLabel(activeHotkeyAccelerator),
  }));
  ipcMain.handle("hotkey:set", async (_event, accelerator) => registerGlobalHotkey(accelerator));

  // ===== Scrubbed Diagnostics IPC =====
  ipcMain.handle("diagnostics:get", async () => {
    const primary = screen.getPrimaryDisplay();
    const cpus = os.cpus() || [];
    return {
      appName: "Ava Flow",
      appVersion: APP_VERSION,
      platform: process.platform,
      osRelease: os.release(),
      arch: os.arch(),
      electronVersion: process.versions.electron || "unknown",
      cpuModel: cpus[0]?.model || "unknown",
      cpuCores: cpus.length || 0,
      ramTotalGB: Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10,
      ramFreeGB: Math.round((os.freemem() / (1024 * 1024 * 1024)) * 10) / 10,
      displayCount: screen.getAllDisplays().length,
      primaryScaleFactor: primary.scaleFactor || 1,
      autoStart: getAutoStartEnabled(),
      safeStorageAvailable: getSecurityStatus().available,
      lastError: lastDiagnosticError,
      recentEvents: diagnosticEvents.slice(-20),
    };
  });

  ipcMain.on("diagnostics:log", (_event, payload) => {
    logEvent(payload?.level || "info", payload?.message || "");
  });

  // ===== Commercial-Grade Win32 Auto-Injection (Persistent Worker + 40-byte INPUT Union + AttachThreadInput + App-Aware Paste + Unicode Fallback) =====
  ipcMain.handle("system:remember-foreground", async () => {
    await rememberForegroundWindowWin32();
  });

  ipcMain.handle("system:type-text", async (_event, payload) => {
    return enqueueInject(async () => {
      try {
        const rawText = String(payload?.text || "");
        if (!rawText.trim()) return { ok: false, error: "متنی برای تایپ وجود ندارد." };
        const liveStream = Boolean(payload?.liveStream);
        const skipFocusWait = Boolean(payload?.skipFocusWait || liveStream);
        const restoreClipboard = liveStream ? false : payload?.restoreClipboard !== false;
        const requestedMode = String(payload?.mode || "auto");
        const finalText = payload?.trailingSpace ? rawText.trimEnd() + " " : rawText;

        // Ensure our transparent overlay never keeps focus (only blur if actually focused)
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
          mainWindow.blur();
        }

        if (process.platform === "win32") {
          // Ultra-fast zero-clipboard streaming path for live dictation (Word, PowerPoint, Chrome, Notepad, Telegram, VS Code)
          if (liveStream && requestedMode !== "paste" && finalText.length <= 240) {
            const fastRes = await injectTextWin32({
              targetHwnd: lastExternalHwnd,
              text: finalText,
              mode: "unicode-fast",
              fast: true,
              skipFocusWait,
            });
            if (fastRes.ok) {
              return {
                ok: true,
                method: fastRes.method || "win32-unicode-fast",
                targetTitle: fastRes.targetTitle || lastExternalTitle || "",
                targetProcess: fastRes.targetProcess || "",
                sentCount: Number(fastRes.sentCount || 0),
              };
            }
            if (fastRes.uipiBlocked) {
              try { clipboard.writeText(finalText); } catch {}
              logEvent("warn", "UIPI blocked live injection into elevated window: " + (fastRes.targetProcess || fastRes.targetTitle || ""));
              return {
                ok: false,
                uipiBlocked: true,
                targetTitle: fastRes.targetTitle || lastExternalTitle || "",
                targetProcess: fastRes.targetProcess || "",
                error: "پنجره مقصد با دسترسی Administrator باز است؛ متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید).",
              };
            }
            // Fall through to clipboard paste only if unicode-fast could not send keystrokes
          }

          // Capture previous text/image only when restoring clipboard (skipped in liveStream mode for speed)
          let prevText = "";
          let prevImage = null;
          let hadImage = false;
          if (restoreClipboard) {
            try {
              const img = clipboard.readImage();
              if (img && !img.isEmpty()) {
                prevImage = img;
                hadImage = true;
              } else {
                prevText = clipboard.readText();
              }
            } catch {
              prevText = "";
            }
          }

          let clipOk = false;
          try {
            clipboard.writeText(finalText);
            clipOk = clipboard.readText() === finalText;
          } catch {
            clipOk = false;
          }

          const useUnicode = requestedMode === "unicode" || (!clipOk && finalText.length <= 400);
          const result = await injectTextWin32({
            targetHwnd: lastExternalHwnd,
            text: finalText,
            mode: useUnicode ? "unicode" : "paste",
            fast: liveStream,
            skipFocusWait,
          });

          // Restore previous clipboard ONLY when paste succeeded and not in live stream mode
          if (restoreClipboard && clipOk && !useUnicode && result.ok) {
            setTimeout(() => {
              try {
                if (clipboard.readText() === finalText) {
                  if (hadImage && prevImage) {
                    clipboard.writeImage(prevImage);
                  } else {
                    clipboard.writeText(prevText);
                  }
                }
              } catch {
                // ignore clipboard restore race
              }
            }, 900);
          }

          if (result.uipiBlocked) {
            logEvent("warn", "UIPI blocked injection into elevated window: " + (result.targetProcess || result.targetTitle || ""));
            return {
              ok: false,
              uipiBlocked: true,
              targetTitle: result.targetTitle || lastExternalTitle || "",
              targetProcess: result.targetProcess || "",
              error: "پنجره مقصد با دسترسی Administrator باز است؛ متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید).",
            };
          }

          if (!result.ok) {
            return {
              ok: false,
              targetTitle: result.targetTitle || lastExternalTitle || "",
              targetProcess: result.targetProcess || "",
              error: result.error || "تزریق خودکار انجام نشد؛ متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید).",
            };
          }

          return {
            ok: true,
            method: result.method || "win32-sendinput",
            targetTitle: result.targetTitle || lastExternalTitle || "",
            targetProcess: result.targetProcess || "",
            sentCount: Number(result.sentCount || 0),
          };
        }

        clipboard.writeText(finalText);
        return { ok: true, method: "clipboard-only" };
      } catch (err) {
        const msg = String(err?.message || err);
        logEvent("error", "Auto-type failed: " + msg);
        return { ok: false, error: "خطا در تزریق خودکار متن: " + msg };
      }
    });
  });

  // ===== Game Mode / App Exclusion & Fullscreen Rules =====
  ipcMain.handle("rules:get-config", async () => {
    const s = readSettings();
    return {
      excludedApps: Array.isArray(s.excludedApps) ? s.excludedApps : [],
      autoHideFullscreen: s.autoHideFullscreen !== false,
      manualPaused: Boolean(s.manualPaused),
      hiddenByApp: currentHiddenByApp,
      hiddenByFullscreen: currentHiddenByFullscreen,
    };
  });

  ipcMain.handle("rules:set-config", async (_event, cfg) => {
    const prev = readSettings();
    const patch = {};
    if (Array.isArray(cfg?.excludedApps)) {
      patch.excludedApps = Array.from(
        new Set(cfg.excludedApps.map((x) => normalizeProcName(x)).filter(Boolean)),
      );
    }
    if (typeof cfg?.autoHideFullscreen === "boolean") {
      patch.autoHideFullscreen = cfg.autoHideFullscreen;
    }
    if (typeof cfg?.manualPaused === "boolean") {
      patch.manualPaused = cfg.manualPaused;
    }
    writeSettings({ ...prev, ...patch });
    startOrStopRulesWatcher();
    await checkRulesOnce();
    if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
    return { ok: true, hiddenByApp: currentHiddenByApp, hiddenByFullscreen: currentHiddenByFullscreen };
  });

  ipcMain.handle("rules:list-running-apps", async () => {
    return await listWindowedProcessNames();
  });

  ipcMain.handle("media:get-status", async () => {
    return await queryMediaStatusWin32();
  });

  ipcMain.handle("network:get-status", async () => {
    return detectVpnNetworkStatus();
  });

  ipcMain.on("app:quit", () => app.quit());
}

// ===== Persistent Ultra-Low-Latency Win32 Injector Worker (v3: unicode-fast + FIFO queue) =====
let lastExternalHwnd = 0;
let lastExternalTitle = "";
let win32Worker = null;
let win32WorkerReady = false;
let win32WorkerBuf = "";
let win32ReqSeq = 0;
const win32Pending = new Map();
let injectQueue = Promise.resolve();
let autoUpdateWatchTimer = null;

function enqueueInject(fn) {
  const next = injectQueue.then(fn, fn);
  injectQueue = next.catch(() => {});
  return next;
}

function stopWin32Worker() {
  if (win32Worker) {
    try {
      win32Worker.stdin.end();
      win32Worker.kill();
    } catch {
      // ignore
    }
    win32Worker = null;
  }
  win32WorkerReady = false;
  win32WorkerBuf = "";
  for (const [, pending] of win32Pending) {
    clearTimeout(pending.timer);
    pending.resolve({ ok: false, error: "worker stopped" });
  }
  win32Pending.clear();
}

function buildWin32WorkerScript() {
  const dllCachePath = path.join(CONFIG_DIR, "ava-injector-v4.dll").replace(/'/g, "''");
  return [
    "[Console]::InputEncoding = [System.Text.Encoding]::UTF8",
    "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
    "$ErrorActionPreference = 'Stop'",
    "$dllPath = '" + dllCachePath + "'",
    "$loaded = $false",
    "if (Test-Path -LiteralPath $dllPath) {",
    "  try { Add-Type -Path $dllPath; $null = [AvaInjector]; $loaded = $true } catch { $loaded = $false }",
    "}",
    "if (-not $loaded) {",
    "  $csSource = @'",
    "using System;",
    "using System.Text;",
    "using System.Threading;",
    "using System.Diagnostics;",
    "using System.Collections.Generic;",
    "using System.Runtime.InteropServices;",
    "public class AvaInjector {",
    "  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }",
    "  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }",
    "  [StructLayout(LayoutKind.Sequential)] public struct HARDWAREINPUT { public uint uMsg; public ushort wParamL; public ushort wParamH; }",
    "  [StructLayout(LayoutKind.Explicit)] public struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; [FieldOffset(0)] public HARDWAREINPUT hi; }",
    "  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public InputUnion U; }",
    "  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }",
    "  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }",
    "  [DllImport(\\"user32.dll\\")] public static extern IntPtr GetForegroundWindow();",
    "  [DllImport(\\"user32.dll\\")] public static extern IntPtr GetShellWindow();",
    "  [DllImport(\\"user32.dll\\")] public static extern IntPtr GetDesktopWindow();",
    "  [DllImport(\\"user32.dll\\")] public static extern IntPtr GetAncestor(IntPtr h, uint gaFlags);",
    "  [DllImport(\\"user32.dll\\")] public static extern int GetWindowLong(IntPtr h, int nIndex);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool SetProcessDPIAware();",
    "  [DllImport(\\"user32.dll\\")] public static extern bool GetWindowRect(IntPtr h, out RECT r);",
    "  [DllImport(\\"dwmapi.dll\\")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int cb);",
    "  [DllImport(\\"shell32.dll\\")] public static extern int SHQueryUserNotificationState(out int state);",
    "  [DllImport(\\"user32.dll\\")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool SetForegroundWindow(IntPtr hWnd);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool AllowSetForegroundWindow(int dwProcessId);",
    "  [DllImport(\\"user32.dll\\")] public static extern void SwitchToThisWindow(IntPtr hWnd, bool fAltTab);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool BringWindowToTop(IntPtr hWnd);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool IsWindow(IntPtr hWnd);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool IsIconic(IntPtr hWnd);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);",
    "  [DllImport(\\"user32.dll\\")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);",
    "  [DllImport(\\"user32.dll\\")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);",
    "  [DllImport(\\"user32.dll\\")] public static extern short GetAsyncKeyState(int vKey);",
    "  [DllImport(\\"kernel32.dll\\")] public static extern uint GetCurrentThreadId();",
    "  [DllImport(\\"user32.dll\\", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int max);",
    "  [DllImport(\\"user32.dll\\", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);",
    "  [DllImport(\\"user32.dll\\")] public static extern uint MapVirtualKey(uint uCode, uint uMapType);",
    "  [DllImport(\\"user32.dll\\")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);",
    "  [DllImport(\\"user32.dll\\", SetLastError=true)] public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);",
    "  [DllImport(\\"kernel32.dll\\", SetLastError=true)] public static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);",
    "  [DllImport(\\"kernel32.dll\\")] public static extern bool CloseHandle(IntPtr hObject);",
    "  [DllImport(\\"advapi32.dll\\", SetLastError=true)] public static extern bool OpenProcessToken(IntPtr ProcessHandle, uint DesiredAccess, out IntPtr TokenHandle);",
    "  [DllImport(\\"advapi32.dll\\", SetLastError=true)] public static extern bool GetTokenInformation(IntPtr TokenHandle, int TokenInformationClass, out int TokenInformation, int TokenInformationLength, out int ReturnLength);",
    "  const uint KEYEVENTF_EXTENDEDKEY = 0x0001;",
    "  const uint KEYEVENTF_KEYUP = 0x0002;",
    "  const uint KEYEVENTF_UNICODE = 0x0004;",
    "  const int SW_RESTORE = 9;",
    "  const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;",
    "  const uint TOKEN_QUERY = 0x0008;",
    "  static bool _dpiInit = false;",
    "  static bool IsShellClass(string cls) { return cls == \\"Progman\\" || cls == \\"WorkerW\\" || cls == \\"Shell_TrayWnd\\" || cls == \\"Shell_SecondaryTrayWnd\\" || cls == \\"tooltips_class32\\"; }",
    "  static bool IsSystemOverlayClass(string cls) { return IsShellClass(cls) || cls == \\"Windows.UI.Core.CoreWindow\\" || cls == \\"MultitaskingViewFrame\\" || cls == \\"ForegroundStaging\\" || cls == \\"XamlExplorerHostIslandWindow\\"; }",
    "  static string GetCls(IntPtr h) { StringBuilder sb = new StringBuilder(128); GetClassName(h, sb, 128); return sb.ToString(); }",
    "  static string GetTitle(IntPtr h) { StringBuilder sb = new StringBuilder(256); GetWindowText(h, sb, 256); return sb.ToString(); }",
    "  static string GetProcName(uint pid) { try { return Process.GetProcessById((int)pid).ProcessName; } catch { return \\"\\"; } }",
    "  static bool IsProcessElevated(uint pid) {",
    "    IntPtr hProc = IntPtr.Zero; IntPtr hTok = IntPtr.Zero;",
    "    try {",
    "      hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);",
    "      if (hProc == IntPtr.Zero) return true;",
    "      if (!OpenProcessToken(hProc, TOKEN_QUERY, out hTok)) return false;",
    "      int elev = 0; int retLen = 0;",
    "      if (!GetTokenInformation(hTok, 20, out elev, 4, out retLen)) return false;",
    "      return elev != 0;",
    "    } catch { return false; } finally { if (hTok != IntPtr.Zero) CloseHandle(hTok); if (hProc != IntPtr.Zero) CloseHandle(hProc); }",
    "  }",
    "  static INPUT VkInput(ushort vk, bool keyUp, bool extended) {",
    "    INPUT inp = new INPUT(); inp.type = 1;",
    "    inp.U.ki.wVk = vk;",
    "    inp.U.ki.wScan = (ushort)MapVirtualKey(vk, 0);",
    "    inp.U.ki.dwFlags = (extended ? KEYEVENTF_EXTENDEDKEY : 0) | (keyUp ? KEYEVENTF_KEYUP : 0);",
    "    return inp;",
    "  }",
    "  static INPUT UniInput(ushort ch, bool keyUp) {",
    "    INPUT inp = new INPUT(); inp.type = 1;",
    "    inp.U.ki.wVk = 0;",
    "    inp.U.ki.wScan = ch;",
    "    inp.U.ki.dwFlags = KEYEVENTF_UNICODE | (keyUp ? KEYEVENTF_KEYUP : 0);",
    "    return inp;",
    "  }",
    "  static uint SendOne(INPUT inp, int cbSize) {",
    "    INPUT[] arr = new INPUT[1]; arr[0] = inp;",
    "    return SendInput(1, arr, cbSize);",
    "  }",
    "  static uint SendChord(ushort[] keys, bool[] ext, int cbSize, int gapMs) {",
    "    uint total = 0;",
    "    for (int i = 0; i < keys.Length; i++) {",
    "      total += SendOne(VkInput(keys[i], false, ext[i]), cbSize);",
    "      Thread.Sleep(gapMs);",
    "    }",
    "    for (int i = keys.Length - 1; i >= 0; i--) {",
    "      total += SendOne(VkInput(keys[i], true, ext[i]), cbSize);",
    "      if (i > 0) Thread.Sleep(gapMs);",
    "    }",
    "    return total;",
    "  }",
    "  static void ReleaseMods() {",
    "    byte[] mods = new byte[] { 0x11, 0xA2, 0xA3, 0x10, 0xA0, 0xA1, 0x12, 0xA4, 0xA5, 0x5B, 0x5C };",
    "    foreach (byte m in mods) {",
    "      if ((GetAsyncKeyState(m) & 0x8000) != 0) {",
    "        uint flags = KEYEVENTF_KEYUP | ((m == 0xA3 || m == 0xA5 || m == 0x5B || m == 0x5C) ? KEYEVENTF_EXTENDEDKEY : 0);",
    "        keybd_event(m, (byte)MapVirtualKey(m, 0), flags, UIntPtr.Zero);",
    "      }",
    "    }",
    "  }",
    "  static bool ForceFocus(IntPtr target) {",
    "    if (target == IntPtr.Zero || !IsWindow(target)) return false;",
    "    if (GetForegroundWindow() == target) return true;",
    "    if (IsIconic(target)) ShowWindow(target, SW_RESTORE);",
    "    try { AllowSetForegroundWindow(-1); } catch {}",
    "    IntPtr curFg = GetForegroundWindow();",
    "    uint curPid = 0; uint tgtPid = 0;",
    "    uint myTid = GetCurrentThreadId();",
    "    uint curFgTid = curFg != IntPtr.Zero ? GetWindowThreadProcessId(curFg, out curPid) : 0;",
    "    uint tgtTid = GetWindowThreadProcessId(target, out tgtPid);",
    "    bool att1 = false; bool att2 = false;",
    "    try {",
    "      if (curFgTid != 0 && curFgTid != myTid) att1 = AttachThreadInput(myTid, curFgTid, true);",
    "      if (tgtTid != 0 && tgtTid != myTid && tgtTid != curFgTid) att2 = AttachThreadInput(myTid, tgtTid, true);",
    "      BringWindowToTop(target);",
    "      SetForegroundWindow(target);",
    "      if (GetForegroundWindow() != target) {",
    "        try { SwitchToThisWindow(target, true); } catch {}",
    "      }",
    "      for (int i = 0; i < 25; i++) {",
    "        if (GetForegroundWindow() == target) return true;",
    "        if (i == 10) { BringWindowToTop(target); SetForegroundWindow(target); }",
    "        Thread.Sleep(20);",
    "      }",
    "      return GetForegroundWindow() == target;",
    "    } finally {",
    "      if (att1) AttachThreadInput(myTid, curFgTid, false);",
    "      if (att2) AttachThreadInput(myTid, tgtTid, false);",
    "    }",
    "  }",
    "  public static bool IsFullscreen(int ownPid) {",
    "    if (!_dpiInit) { _dpiInit = true; try { SetProcessDPIAware(); } catch {} }",
    "    int quns = 0;",
    "    try { if (SHQueryUserNotificationState(out quns) == 0 && (quns == 3 || quns == 4)) return true; } catch {}",
    "    IntPtr h = GetForegroundWindow();",
    "    if (h == IntPtr.Zero || h == GetShellWindow() || h == GetDesktopWindow()) return false;",
    "    IntPtr root = GetAncestor(h, 2);",
    "    if (root != IntPtr.Zero) h = root;",
    "    uint pid = 0; GetWindowThreadProcessId(h, out pid);",
    "    if (pid == ownPid) return false;",
    "    if (IsSystemOverlayClass(GetCls(h))) return false;",
    "    RECT r; int dwmHr = -1;",
    "    try { dwmHr = DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))); } catch { dwmHr = -1; r = new RECT(); }",
    "    if (dwmHr != 0 && !GetWindowRect(h, out r)) return false;",
    "    IntPtr mon = MonitorFromWindow(h, 2);",
    "    MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));",
    "    if (!GetMonitorInfo(mon, ref mi)) return false;",
    "    bool coversMonitor = r.Left <= mi.rcMonitor.Left + 2 && r.Top <= mi.rcMonitor.Top + 2 && r.Right >= mi.rcMonitor.Right - 2 && r.Bottom >= mi.rcMonitor.Bottom - 2;",
    "    if (!coversMonitor) return false;",
    "    if (quns == 2) return true;",
    "    int style = GetWindowLong(h, -16);",
    "    bool hasCaption = (style & 0x00C00000) == 0x00C00000;",
    "    if (!hasCaption) return true;",
    "    if (mi.rcWork.Bottom < mi.rcMonitor.Bottom - 2 && r.Bottom >= mi.rcMonitor.Bottom - 2) return true;",
    "    return false;",
    "  }",
    "  public static string Remember(int ownPid) {",
    "    IntPtr h = GetForegroundWindow();",
    "    if (h == IntPtr.Zero) return \\"0|0||\\";",
    "    uint pid = 0; GetWindowThreadProcessId(h, out pid);",
    "    if (pid == ownPid) return \\"0|0||\\";",
    "    string cls = GetCls(h);",
    "    if (IsShellClass(cls)) return \\"0|0||\\";",
    "    return h.ToInt64().ToString() + \\"|\\" + pid + \\"|\\" + GetProcName(pid) + \\"|\\" + GetTitle(h).Replace((char)13, ' ').Replace((char)10, ' ').Replace('|', ' ');",
    "  }",
    "  public static string Inject(long targetHwnd, int ownPid, string mode, string textB64) {",
    "    IntPtr h = new IntPtr(targetHwnd);",
    "    IntPtr curFg = GetForegroundWindow();",
    "    uint curPid = 0; if (curFg != IntPtr.Zero) GetWindowThreadProcessId(curFg, out curPid);",
    "    if (curFg != IntPtr.Zero && curPid != ownPid && !IsShellClass(GetCls(curFg))) { h = curFg; }",
    "    else if (targetHwnd <= 0 || !IsWindow(h) || IsShellClass(GetCls(h))) { h = IntPtr.Zero; }",
    "    if (h == IntPtr.Zero) return \\"ERR|no-target||0|0|0\\";",
    "    uint tgtPid = 0; GetWindowThreadProcessId(h, out tgtPid);",
    "    string cls = GetCls(h);",
    "    string proc = GetProcName(tgtPid);",
    "    string title = GetTitle(h).Replace((char)13, ' ').Replace((char)10, ' ').Replace('|', ' ');",
    "    bool selfElev = IsProcessElevated((uint)ownPid);",
    "    bool tgtElev = IsProcessElevated(tgtPid);",
    "    if (tgtElev && !selfElev) return \\"UIPI|\\" + proc + \\"|\\" + title + \\"|0|0|\\" + Marshal.SizeOf(typeof(INPUT));",
    "    bool isFastUni = (mode == \\"unicode-fast\\");",
    "    bool alreadyFocused = (GetForegroundWindow() == h);",
    "    bool focused = alreadyFocused;",
    "    if (!isFastUni || !alreadyFocused) {",
    "      focused = alreadyFocused ? true : ForceFocus(h);",
    "      if (!isFastUni) { ReleaseMods(); Thread.Sleep(focused ? 20 : 50); }",
    "      else if (!alreadyFocused) { Thread.Sleep(focused ? 16 : 36); }",
    "    }",
    "    int cbSize = Marshal.SizeOf(typeof(INPUT));",
    "    uint sent = 0;",
    "    string usedMethod = \\"win32-sendinput\\";",
    "    if ((mode == \\"unicode\\" || isFastUni) && !string.IsNullOrEmpty(textB64)) {",
    "      string txt = Encoding.UTF8.GetString(Convert.FromBase64String(textB64));",
    "      List<INPUT> uni = new List<INPUT>(txt.Length * 2);",
    "      for (int i = 0; i < txt.Length; i++) {",
    "        char c = txt[i];",
    "        if (c == (char)13) continue;",
    "        if (c == (char)10) { uni.Add(VkInput(0x0D, false, false)); uni.Add(VkInput(0x0D, true, false)); }",
    "        else { uni.Add(UniInput((ushort)c, false)); uni.Add(UniInput((ushort)c, true)); }",
    "      }",
    "      int batchCap = isFastUni ? 128 : 64;",
    "      for (int offset = 0; offset < uni.Count; offset += batchCap) {",
    "        int count = Math.Min(batchCap, uni.Count - offset);",
    "        INPUT[] batch = new INPUT[count];",
    "        uni.CopyTo(offset, batch, 0, count);",
    "        sent += SendInput((uint)count, batch, cbSize);",
    "        if (offset + batchCap < uni.Count && uni.Count > 256) Thread.Sleep(2);",
    "      }",
    "      if (sent == 0 && isFastUni) return \\"UNI0|\\" + proc + \\"|\\" + title + \\"|0|unicode-zero|\\" + cbSize;",
    "      usedMethod = isFastUni ? \\"win32-unicode-fast\\" : \\"win32-unicode\\";",
    "    } else {",
    "      bool isWinTerm = cls == \\"CASCADIA_HOSTING_WINDOW_CLASS\\" || proc.Equals(\\"WindowsTerminal\\", StringComparison.OrdinalIgnoreCase);",
    "      if (isWinTerm) {",
    "        sent = SendChord(new ushort[] { 0x11, 0x10, 0x56 }, new bool[] { false, false, false }, cbSize, 14);",
    "        usedMethod = \\"win32-terminal-paste\\";",
    "      } else {",
    "        sent = SendChord(new ushort[] { 0x11, 0x56 }, new bool[] { false, false }, cbSize, 12);",
    "        usedMethod = \\"win32-ctrl-v\\";",
    "      }",
    "      if (sent < (uint)(isWinTerm ? 6 : 4)) {",
    "        uint shiftIns = SendChord(new ushort[] { 0x10, 0x2D }, new bool[] { false, true }, cbSize, 14);",
    "        if (shiftIns > 0) { sent = shiftIns; usedMethod = \\"win32-shift-insert\\"; }",
    "      }",
    "      if (sent == 0) {",
    "        keybd_event(0x11, (byte)MapVirtualKey(0x11, 0), 0, UIntPtr.Zero);",
    "        if (isWinTerm) keybd_event(0x10, (byte)MapVirtualKey(0x10, 0), 0, UIntPtr.Zero);",
    "        Thread.Sleep(14);",
    "        keybd_event(0x56, (byte)MapVirtualKey(0x56, 0), 0, UIntPtr.Zero);",
    "        Thread.Sleep(14);",
    "        keybd_event(0x56, (byte)MapVirtualKey(0x56, 0), KEYEVENTF_KEYUP, UIntPtr.Zero);",
    "        Thread.Sleep(12);",
    "        if (isWinTerm) keybd_event(0x10, (byte)MapVirtualKey(0x10, 0), KEYEVENTF_KEYUP, UIntPtr.Zero);",
    "        keybd_event(0x11, (byte)MapVirtualKey(0x11, 0), KEYEVENTF_KEYUP, UIntPtr.Zero);",
    "        sent = isWinTerm ? 6 : 4; usedMethod = \\"win32-keybd-fallback\\";",
    "      }",
    "    }",
    "    return \\"OK|\\" + proc + \\"|\\" + title + \\"|\\" + sent + \\"|\\" + usedMethod + (focused ? \\"\\" : \\"-nofocus\\") + \\"|\\" + cbSize;",
    "  }",
    "}",
    "'@",
    "  try {",
    "    Add-Type -TypeDefinition $csSource -OutputAssembly $dllPath -OutputType Library | Out-Null",
    "    Add-Type -Path $dllPath",
    "  } catch {",
    "    Add-Type -TypeDefinition $csSource",
    "  }",
    "}",
    "Write-Output 'READY'",
    "$script:mediaState = 'uninit'",
    "$script:asTaskGeneric = $null",
    "$script:mediaMgr = $null",
    "function AvaAwait($WinRtTask, $ResultType) {",
    "  $asTask = $script:asTaskGeneric.MakeGenericMethod($ResultType)",
    "  $netTask = $asTask.Invoke($null, @($WinRtTask))",
    "  $netTask.Wait(1200) | Out-Null",
    "  return $netTask.Result",
    "}",
    "function QueryMediaCached() {",
    "  if ($script:mediaState -eq 'fail') { return '{}' }",
    "  try {",
    "    if ($script:mediaState -eq 'uninit') {",
    "      Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null",
    "      $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]",
    "      $script:asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]",
    "      $script:mediaMgr = AvaAwait ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])",
    "      $script:mediaState = if ($script:mediaMgr) { 'ok' } else { 'fail' }",
    "    }",
    "    if (-not $script:mediaMgr) { return '{}' }",
    "    $session = $script:mediaMgr.GetCurrentSession()",
    "    if (-not $session) { return '{}' }",
    "    $info = $session.GetPlaybackInfo()",
    "    $playing = ($info -and $info.PlaybackStatus.ToString() -eq 'Playing')",
    "    $title = ''; $artist = ''; $src = ''",
    "    if ($playing) {",
    "      try { $props = AvaAwait ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]); if ($props) { $title = [string]$props.Title; $artist = [string]$props.Artist } } catch {}",
    "      try { $src = [string]$session.SourceAppUserModelId } catch {}",
    "    }",
    "    return (@{ playing = [bool]$playing; title = $title; artist = $artist; sourceApp = $src } | ConvertTo-Json -Compress)",
    "  } catch { $script:mediaState = 'fail'; return '{}' }",
    "}",
    "while ($true) {",
    "  $line = [Console]::In.ReadLine()",
    "  if ($null -eq $line) { break }",
    "  if ([string]::IsNullOrWhiteSpace($line)) { continue }",
    "  try {",
    "    $req = $line | ConvertFrom-Json",
    "    $id = [string]$req.id",
    "    $op = [string]$req.op",
    "    if ($op -eq 'remember') {",
    "      $out = [AvaInjector]::Remember([int]$req.ownPid)",
    "      Write-Output (@{ id = $id; ok = $true; raw = $out } | ConvertTo-Json -Compress)",
    "    } elseif ($op -eq 'isfullscreen') {",
    "      $out = if ([AvaInjector]::IsFullscreen([int]$req.ownPid)) { '1' } else { '0' }",
    "      Write-Output (@{ id = $id; ok = $true; raw = $out } | ConvertTo-Json -Compress)",
    "    } elseif ($op -eq 'media') {",
    "      $out = QueryMediaCached",
    "      Write-Output (@{ id = $id; ok = $true; raw = $out } | ConvertTo-Json -Compress)",
    "    } elseif ($op -eq 'inject') {",
    "      $out = [AvaInjector]::Inject([long]$req.hwnd, [int]$req.ownPid, [string]$req.mode, [string]$req.textB64)",
    "      Write-Output (@{ id = $id; ok = $true; raw = $out } | ConvertTo-Json -Compress)",
    "    } elseif ($op -eq 'ping') {",
    "      Write-Output (@{ id = $id; ok = $true; raw = 'PONG' } | ConvertTo-Json -Compress)",
    "    }",
    "  } catch {",
    "    $msg = $_.Exception.Message.Replace([char]13, ' ').Replace([char]10, ' ')",
    "    Write-Output (@{ id = '0'; ok = $false; error = $msg } | ConvertTo-Json -Compress)",
    "  }",
    "}",
  ].join("\\n");
}

function getWin32WorkerScriptPath() {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
  } catch {
    // ignore mkdir race
  }
  const scriptPath = path.join(CONFIG_DIR, "ava-win32-worker.ps1");
  const content = "\\uFEFF" + buildWin32WorkerScript();
  let needsWrite = true;
  try {
    if (fs.existsSync(scriptPath) && fs.readFileSync(scriptPath, "utf8") === content) {
      needsWrite = false;
    }
  } catch {
    needsWrite = true;
  }
  if (needsWrite) {
    fs.writeFileSync(scriptPath, content, "utf8");
  }
  return scriptPath;
}

function ensureWin32Worker() {
  if (process.platform !== "win32") return null;
  if (win32Worker && !win32Worker.killed) return win32Worker;
  try {
    const scriptPath = getWin32WorkerScriptPath();
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", scriptPath],
      { stdio: ["pipe", "pipe", "pipe"], windowsHide: true },
    );
    win32Worker = child;
    win32WorkerReady = false;
    win32WorkerBuf = "";

    if (child.stdin) {
      child.stdin.on("error", () => {});
    }

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      win32WorkerBuf += String(chunk || "");
      let idx;
      while ((idx = win32WorkerBuf.indexOf("\\n")) !== -1) {
        const line = win32WorkerBuf.slice(0, idx).trim();
        win32WorkerBuf = win32WorkerBuf.slice(idx + 1);
        if (!line) continue;
        if (line === "READY") {
          win32WorkerReady = true;
          logEvent("info", "Win32 injector worker ready");
          checkRulesOnce().catch(() => {});
          continue;
        }
        try {
          const msg = JSON.parse(line);
          const pending = win32Pending.get(String(msg.id || ""));
          if (pending) {
            win32Pending.delete(String(msg.id || ""));
            clearTimeout(pending.timer);
            pending.resolve(msg);
          }
        } catch {
          // ignore malformed worker line
        }
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      const msg = String(chunk || "").trim();
      if (msg) logEvent("warn", "Win32 worker stderr: " + msg.slice(0, 260));
    });

    child.on("exit", (code) => {
      if (win32Worker === child) {
        logEvent("warn", "Win32 worker exited with code " + String(code ?? "null"));
        win32Worker = null;
        win32WorkerReady = false;
        for (const [, pending] of win32Pending) {
          clearTimeout(pending.timer);
          pending.resolve({ ok: false, error: "worker exited" });
        }
        win32Pending.clear();
      }
    });
    child.on("error", (err) => {
      logEvent("warn", "Win32 worker spawn error: " + String(err?.message || err));
    });
    return child;
  } catch (err) {
    logEvent("warn", "ensureWin32Worker failed: " + String(err?.message || err));
    return null;
  }
}

function waitForWin32Ready(timeoutMs = 18000) {
  if (win32WorkerReady) return Promise.resolve(true);
  ensureWin32Worker();
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = setInterval(() => {
      if (win32WorkerReady) {
        clearInterval(tick);
        resolve(true);
      } else if (Date.now() - started >= timeoutMs) {
        clearInterval(tick);
        resolve(false);
      } else if (!win32Worker) {
        ensureWin32Worker();
      }
    }, 80);
  });
}

function sendWin32Command(payload, timeoutMs = 6500, readyWaitMs = 18000) {
  return new Promise((resolve) => {
    const run = async () => {
      const ready = await waitForWin32Ready(readyWaitMs);
      const child = ensureWin32Worker();
      if (!ready || !child || !child.stdin || child.stdin.destroyed) {
        return resolve({ ok: false, error: "worker-not-ready" });
      }
      const id = String(++win32ReqSeq);
      const timer = setTimeout(() => {
        win32Pending.delete(id);
        resolve({ ok: false, error: "worker-timeout" });
      }, timeoutMs);
      win32Pending.set(id, { resolve, timer });
      try {
        child.stdin.write(JSON.stringify({ ...payload, id }) + "\\n", "utf8");
      } catch (err) {
        win32Pending.delete(id);
        clearTimeout(timer);
        resolve({ ok: false, error: String(err?.message || err) });
      }
    };
    run();
  });
}

function directSendCtrlVFallbackWin32() {
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-WindowStyle", "Hidden",
        "-Command",
        "Start-Sleep -Milliseconds 130; $ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('^v')",
      ],
      { timeout: 4500, windowsHide: true },
      (err) => resolve(!err),
    );
  });
}

async function rememberForegroundWindowWin32() {
  if (process.platform !== "win32") return null;
  const resp = await sendWin32Command({ op: "remember", ownPid: process.pid }, 3500);
  if (!resp || !resp.ok || !resp.raw) return null;
  const parts = String(resp.raw).split("|");
  const hwnd = Number(parts[0] || 0);
  const pid = Number(parts[1] || 0);
  const title = parts.slice(3).join("|").trim();
  if (hwnd > 0 && pid !== process.pid) {
    lastExternalHwnd = hwnd;
    lastExternalTitle = title;
  }
  return { hwnd: lastExternalHwnd, title: lastExternalTitle };
}

async function injectTextWin32({ targetHwnd, text, mode, fast, skipFocusWait }) {
  if (process.platform !== "win32") return { ok: false, error: "Only supported on Windows" };
  const isUni = mode === "unicode" || mode === "unicode-fast";
  const textB64 = isUni ? Buffer.from(String(text || ""), "utf8").toString("base64") : "";
  const resp = await sendWin32Command(
    {
      op: "inject",
      hwnd: Number(targetHwnd || 0),
      ownPid: process.pid,
      mode: mode || "paste",
      textB64,
    },
    fast ? 2500 : 7500,
    skipFocusWait ? 1200 : 12000,
  );
  if (!resp || !resp.ok || !resp.raw) {
    if (mode === "unicode-fast") {
      return { ok: false, error: resp?.error || "unicode-fast-failed" };
    }
    const pasted = await directSendCtrlVFallbackWin32();
    if (pasted) {
      logEvent("info", "Direct WScript Ctrl+V fallback succeeded");
      return { ok: true, targetProcess: "", targetTitle: lastExternalTitle || "", sentCount: 1, method: "wscript-ctrl-v-fallback" };
    }
    return { ok: false, error: "تزریق مستقیم انجام نشد؛ متن در کلیپ‌بورد کپی شد (Ctrl+V بزنید)." };
  }
  const parts = String(resp.raw).split("|");
  const status = parts[0];
  const targetProcess = parts[1] || "";
  const targetTitle = parts[2] || "";
  const sentCount = Number(parts[3] || 0);
  const method = parts[4] || "win32-sendinput";
  if (status === "UIPI") {
    return { ok: false, uipiBlocked: true, targetProcess, targetTitle };
  }
  if (status === "UNI0") {
    return { ok: false, targetProcess, targetTitle, error: "unicode-zero" };
  }
  if (status === "ERR") {
    if (mode === "unicode-fast") {
      return { ok: false, targetProcess, targetTitle, error: "no-target" };
    }
    const pasted = await directSendCtrlVFallbackWin32();
    if (pasted) {
      return { ok: true, targetProcess, targetTitle: lastExternalTitle || "", sentCount: 1, method: "wscript-ctrl-v-fallback" };
    }
    return { ok: false, targetProcess, targetTitle, error: "پنجره فعالی برای تزریق متن پیدا نشد؛ متن در کلیپ‌بورد کپی شد." };
  }
  return { ok: status === "OK", targetProcess, targetTitle, sentCount, method };
}

// ===== GitHub Auto-Updater + Direct Self-Install Fallback (fkpoub-byute/avaflow -> avaflow-releases) =====
let electronAutoUpdater = null;
let updateMethod = ""; // "electron-updater" | "direct-exe"
let downloadedInstallerPath = "";
let directInstallerLaunched = false;
let directAssetUrl = "";
let updateDownloadInFlight = false;
let pendingAutoInstallAfterDownload = false;
let lastUpdaterStatus = {
  state: "idle",
  currentVersion: APP_VERSION,
  releaseUrl: GITHUB_REPO_URL + "/releases",
};

function emitUpdaterStatus(patch) {
  lastUpdaterStatus = { ...lastUpdaterStatus, ...patch, currentVersion: APP_VERSION };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updater:status", lastUpdaterStatus);
  }
}

function compareSemver(a, b) {
  const pa = String(a || "").replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
  const pb = String(b || "").replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

let directAssetSha256 = "";

const ALLOWED_UPDATE_HOSTS = new Set([
  "github.com",
  "api.github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "codeload.github.com",
]);

function isTrustedUpdateHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  return ALLOWED_UPDATE_HOSTS.has(h) || h.endsWith(".githubusercontent.com");
}

function findSetupExeAssetInfo(rel) {
  const assets = Array.isArray(rel?.assets) ? rel.assets : [];
  const chosen =
    assets.find((a) => String(a?.name || "").toLowerCase() === "avaflow-setup.exe" && a?.browser_download_url) ||
    assets.find((a) => String(a?.name || "").toLowerCase().endsWith(".exe") && a?.browser_download_url);
  if (!chosen) return { url: "", sha256: "" };
  const rawDigest = String(chosen.digest || "").trim().toLowerCase();
  const sha256 = rawDigest.startsWith("sha256:") ? rawDigest.slice(7).trim() : "";
  return { url: String(chosen.browser_download_url), sha256 };
}

function findSetupExeAsset(rel) {
  return findSetupExeAssetInfo(rel).url;
}

async function fetchLatestReleaseMeta() {
  const sources = [
    { api: GITHUB_RELEASES_API, repoUrl: GITHUB_REPO_URL },
    { api: GITHUB_FALLBACK_RELEASES_API, repoUrl: GITHUB_FALLBACK_REPO_URL },
  ];
  let lastErr = null;
  for (const src of sources) {
    try {
      const rel = await fetchJsonText(src.api);
      if (rel && rel.tag_name) {
        return { rel, repoUrl: src.repoUrl };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("HTTP 404");
}

function downloadInstallerHttps(url, destPath, onProgress, expectedSha256 = "", maxRedirects = 10) {
  return new Promise((resolve, reject) => {
    const tmpPath = destPath + ".part";
    const cleanupTmp = () => {
      try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    };

    const doGet = (currentUrl, redirectsLeft) => {
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch {
        cleanupTmp();
        return reject(new Error("Invalid update URL"));
      }
      if (parsed.protocol !== "https:") {
        cleanupTmp();
        return reject(new Error("Refused non-HTTPS update URL"));
      }
      if (!isTrustedUpdateHost(parsed.hostname)) {
        cleanupTmp();
        return reject(new Error("Refused untrusted update host"));
      }

      const req = https.get(
        parsed.toString(),
        {
          headers: {
            "User-Agent": "AvaFlow-Desktop/" + APP_VERSION,
            Accept: "application/octet-stream,*/*",
          },
          timeout: 30000,
        },
        (res) => {
          const code = res.statusCode || 0;
          if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              cleanupTmp();
              return reject(new Error("Too many redirects while downloading update"));
            }
            const nextUrl = new URL(res.headers.location, parsed).toString();
            return doGet(nextUrl, redirectsLeft - 1);
          }
          if (code < 200 || code >= 300) {
            res.resume();
            cleanupTmp();
            return reject(new Error("HTTP " + code));
          }

          const totalBytes = parseInt(String(res.headers["content-length"] || "0"), 10) || 0;
          let receivedBytes = 0;
          let lastEmitMs = 0;
          const out = fs.createWriteStream(tmpPath);

          res.on("data", (chunk) => {
            receivedBytes += chunk.length;
            const now = Date.now();
            if (totalBytes > 0 && now - lastEmitMs > 180) {
              lastEmitMs = now;
              const pct = Math.min(99, Math.round((receivedBytes / totalBytes) * 100));
              if (typeof onProgress === "function") onProgress(pct, receivedBytes, totalBytes);
            }
          });

          res.pipe(out);

          out.on("finish", () => {
            out.close(async () => {
              try {
                const stat = fs.statSync(tmpPath);
                if (!stat || stat.size < 1024 * 1024) {
                  cleanupTmp();
                  return reject(new Error("Downloaded installer is incomplete or invalid"));
                }
                // Verify Windows PE executable magic bytes ('MZ')
                const fd = fs.openSync(tmpPath, "r");
                const head = Buffer.alloc(2);
                fs.readSync(fd, head, 0, 2, 0);
                fs.closeSync(fd);
                if (head[0] !== 0x4d || head[1] !== 0x5a) {
                  cleanupTmp();
                  return reject(new Error("Downloaded file is not a valid Windows executable"));
                }
                if (expectedSha256) {
                  const actualSha = await computeFileSha256(tmpPath);
                  if (!actualSha || actualSha.toLowerCase() !== expectedSha256.toLowerCase()) {
                    cleanupTmp();
                    return reject(new Error("Update installer SHA-256 verification failed"));
                  }
                }
                if (fs.existsSync(destPath)) {
                  try { fs.unlinkSync(destPath); } catch {}
                }
                fs.renameSync(tmpPath, destPath);
                if (typeof onProgress === "function") onProgress(100, stat.size, stat.size);
                resolve(destPath);
              } catch (e) {
                cleanupTmp();
                reject(e);
              }
            });
          });

          out.on("error", (err) => {
            res.destroy();
            cleanupTmp();
            reject(err);
          });
        },
      );
      req.on("timeout", () => req.destroy(new Error("Update download timed out")));
      req.on("error", (err) => {
        cleanupTmp();
        reject(err);
      });
    };

    doGet(url, maxRedirects);
  });
}

async function installUpdateNow() {
  if (updateMethod === "electron-updater" && electronAutoUpdater && app.isPackaged) {
    try {
      electronAutoUpdater.quitAndInstall(true, true);
      return { ok: true, method: "electron-updater" };
    } catch (err) {
      logEvent("error", "quitAndInstall failed: " + String(err?.message || err));
    }
  }

  if (downloadedInstallerPath && fs.existsSync(downloadedInstallerPath)) {
    try {
      const stat = fs.statSync(downloadedInstallerPath);
      if (!stat || stat.size < 1024 * 1024) {
        return { ok: false, error: "فایل نصب‌کننده ناقص است؛ لطفاً دوباره دانلود کنید." };
      }
      logEvent("info", "Launching silent self-installer: " + downloadedInstallerPath);
      directInstallerLaunched = true;
      const child = spawn(downloadedInstallerPath, ["/S", "--updated", "--force-run"], {
        detached: true,
        stdio: "ignore",
        windowsHide: false,
      });
      child.unref();
      setTimeout(() => {
        try { app.quit(); } catch {}
      }, 300);
      return { ok: true, method: "direct-exe" };
    } catch (err) {
      const msg = String(err?.message || err);
      logEvent("error", "Direct silent install failed: " + msg);
      return { ok: false, error: "خطا در اجرای نصب‌کننده خودکار: " + msg };
    }
  }

  return { ok: false, error: "فایل به‌روزرسانی هنوز دانلود نشده است." };
}

function initAutoUpdater() {
  if (!app.isPackaged) return;
  try {
    const mod = require("electron-updater");
    electronAutoUpdater = mod.autoUpdater;
    if (!electronAutoUpdater) return;
    electronAutoUpdater.autoDownload = readSettings().autoUpdateEnabled !== false;
    electronAutoUpdater.autoInstallOnAppQuit = true;
    electronAutoUpdater.setFeedURL({
      provider: "github",
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
    });
    electronAutoUpdater.on("checking-for-update", () => {
      emitUpdaterStatus({ state: "checking", message: "در حال بررسی منبع به‌روزرسانی..." });
    });
    electronAutoUpdater.on("update-available", (info) => {
      updateMethod = "electron-updater";
      emitUpdaterStatus({
        state: "available",
        latestVersion: info?.version || "",
        releaseNotes: typeof info?.releaseNotes === "string" ? info.releaseNotes : "",
        releaseUrl: GITHUB_REPO_URL + "/releases/latest",
        message: "نسخه جدید v" + (info?.version || "") + " پیدا شد؛ در حال دانلود خودکار...",
      });
    });
    electronAutoUpdater.on("update-not-available", () => {
      emitUpdaterStatus({
        state: "not-available",
        latestVersion: APP_VERSION,
        message: "شما از آخرین نسخه استفاده می‌کنید.",
      });
    });
    electronAutoUpdater.on("download-progress", (prog) => {
      const pct = Math.round(prog?.percent || 0);
      emitUpdaterStatus({
        state: "downloading",
        percent: pct,
        message: "در حال دانلود خودکار به‌روزرسانی... " + pct + "%",
      });
    });
    electronAutoUpdater.on("update-downloaded", (info) => {
      updateMethod = "electron-updater";
      updateDownloadInFlight = false;
      const shouldInstallNow = pendingAutoInstallAfterDownload;
      pendingAutoInstallAfterDownload = false;
      emitUpdaterStatus({
        state: "downloaded",
        latestVersion: info?.version || "",
        percent: 100,
        message: "به‌روزرسانی دانلود شد و آماده نصب خودکار است.",
      });
      if (shouldInstallNow) {
        installUpdateNow().catch(() => {});
      }
    });
    electronAutoUpdater.on("error", (err) => {
      const msg = String(err?.message || err);
      logEvent("warn", "AutoUpdater error (will fall back to direct Releases EXE): " + msg);
      updateDownloadInFlight = false;
    });
  } catch (err) {
    logEvent("warn", "electron-updater unavailable: " + String(err?.message || err));
  }
}

async function checkForUpdatesNow() {
  const autoEnabled = readSettings().autoUpdateEnabled !== false;
  if (electronAutoUpdater && app.isPackaged) {
    electronAutoUpdater.autoDownload = autoEnabled;
    try {
      await electronAutoUpdater.checkForUpdates();
      if (lastUpdaterStatus.state === "not-available" || lastUpdaterStatus.state === "downloaded" || lastUpdaterStatus.state === "downloading") {
        return lastUpdaterStatus;
      }
    } catch (err) {
      logEvent("warn", "electronAutoUpdater check failed, trying direct Releases API: " + String(err?.message || err));
    }
  }

  emitUpdaterStatus({ state: "checking", message: "در حال بررسی منبع GitHub Releases..." });
  try {
    const { rel, repoUrl } = await fetchLatestReleaseMeta();
    const latestTag = String(rel?.tag_name || "").replace(/^v/i, "");
    const releaseUrl = rel?.html_url || repoUrl + "/releases";
    const assetInfo = findSetupExeAssetInfo(rel);
    const assetUrl = assetInfo.url;
    if (assetUrl) {
      directAssetUrl = assetUrl;
      directAssetSha256 = assetInfo.sha256;
    }

    if (latestTag && compareSemver(latestTag, APP_VERSION) > 0) {
      updateMethod = "direct-exe";
      emitUpdaterStatus({
        state: "available",
        latestVersion: latestTag,
        releaseNotes: String(rel?.body || "").slice(0, 600),
        releaseUrl,
        message: autoEnabled
          ? "نسخه جدید v" + latestTag + " موجود است؛ شروع دانلود خودکار..."
          : "نسخه جدید v" + latestTag + " در GitHub موجود است.",
      });
      if (autoEnabled && assetUrl && app.isPackaged && !updateDownloadInFlight) {
        downloadUpdateNow({ autoInstall: false }).catch(() => {});
      }
    } else {
      emitUpdaterStatus({
        state: "not-available",
        latestVersion: latestTag || APP_VERSION,
        releaseUrl,
        message: "شما از آخرین نسخه استفاده می‌کنید.",
      });
    }
    return lastUpdaterStatus;
  } catch (err) {
    const msg = String(err?.message || err);
    emitUpdaterStatus({
      state: "error",
      releaseUrl: GITHUB_REPO_URL + "/releases",
      message: msg.includes("404")
        ? "هنوز نسخه Release در مخزن GitHub منتشر نشده است."
        : "خطا در بررسی نسخه جدید: " + msg,
    });
    return lastUpdaterStatus;
  }
}

async function downloadUpdateNow(opts) {
  const autoInstall = Boolean(opts && opts.autoInstall);
  if (updateDownloadInFlight) {
    if (autoInstall) pendingAutoInstallAfterDownload = true;
    return { ok: true };
  }
  pendingAutoInstallAfterDownload = autoInstall;
  updateDownloadInFlight = true;

  // 1) Try electron-updater first when packaged
  if (electronAutoUpdater && app.isPackaged && updateMethod !== "direct-exe") {
    try {
      emitUpdaterStatus({ state: "downloading", percent: 0, message: "شروع دانلود خودکار..." });
      await electronAutoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      logEvent("warn", "electron-updater download failed, falling back to direct EXE: " + String(err?.message || err));
    }
  }

  // 2) Direct HTTPS download of AvaFlow-Setup.exe + silent in-place self-install
  try {
    let url = directAssetUrl;
    let expectedSha = directAssetSha256;
    if (!url) {
      const { rel, repoUrl } = await fetchLatestReleaseMeta();
      const assetInfo = findSetupExeAssetInfo(rel);
      url = assetInfo.url;
      expectedSha = assetInfo.sha256;
      if (url) {
        directAssetUrl = url;
        directAssetSha256 = expectedSha;
      }
      if (rel?.html_url) emitUpdaterStatus({ releaseUrl: rel.html_url });
      else emitUpdaterStatus({ releaseUrl: repoUrl + "/releases" });
    }
    if (!url) {
      throw new Error("فایل AvaFlow-Setup.exe در آخرین Release پیدا نشد.");
    }

    const destPath = path.join(app.getPath("temp"), "AvaFlow-Update-Setup.exe");
    emitUpdaterStatus({ state: "downloading", percent: 1, message: "در حال دانلود خودکار نصب‌کننده..." });
    await downloadInstallerHttps(url, destPath, (pct) => {
      emitUpdaterStatus({
        state: "downloading",
        percent: pct,
        message: "در حال دانلود خودکار نصب‌کننده... " + pct + "%",
      });
    }, expectedSha);

    downloadedInstallerPath = destPath;
    updateMethod = "direct-exe";
    updateDownloadInFlight = false;
    const shouldInstallNow = pendingAutoInstallAfterDownload;
    pendingAutoInstallAfterDownload = false;

    emitUpdaterStatus({
      state: "downloaded",
      percent: 100,
      message: "نسخه جدید دانلود شد و آماده نصب خودکار است.",
    });

    if (shouldInstallNow) {
      return await installUpdateNow();
    }
    return { ok: true };
  } catch (err) {
    updateDownloadInFlight = false;
    pendingAutoInstallAfterDownload = false;
    const msg = String(err?.message || err);
    emitUpdaterStatus({ state: "error", message: "خطا در دانلود خودکار: " + msg });
    return { ok: false, error: msg };
  }
}

// ===== Native Fullscreen & Game Mode Watcher =====
let rulesWatchTimer = null;
let currentHiddenByApp = "";
let currentHiddenByFullscreen = false;

function normalizeProcName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\\.exe$/i, "");
}

function listWindowedProcessNames() {
  return new Promise((resolve) => {
    const ps =
      "Get-Process | Where-Object { $_.MainWindowTitle -ne '' -and $_.ProcessName -ne 'AvaFlow' } | Select-Object -ExpandProperty ProcessName -Unique | Sort-Object";
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps],
      { timeout: 4500, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve([]);
        const list = String(stdout)
          .split(/\\r?\\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((n) => n + ".exe");
        resolve(Array.from(new Set(list)));
      },
    );
  });
}

function listAllRunningProcessNames() {
  return new Promise((resolve) => {
    execFile(
      "tasklist",
      ["/FO", "CSV", "/NH"],
      { timeout: 3500, windowsHide: true, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) return resolve(new Set());
        const set = new Set();
        for (const line of String(stdout).split(/\\r?\\n/)) {
          const m = line.match(/^"([^"]+)"/);
          if (m && m[1]) set.add(normalizeProcName(m[1]));
        }
        resolve(set);
      },
    );
  });
}

async function checkIsForegroundFullscreenWin32() {
  if (process.platform !== "win32" || !win32WorkerReady) return false;
  try {
    const resp = await sendWin32Command({ op: "isfullscreen", ownPid: process.pid }, 1500);
    return Boolean(resp && resp.ok && String(resp.raw || "").trim() === "1");
  } catch {
    return false;
  }
}

function notifyRulesStatus() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const s = readSettings();
  mainWindow.webContents.send("rules:status", {
    hiddenByApp: currentHiddenByApp,
    hiddenByFullscreen: currentHiddenByFullscreen,
    manualPaused: Boolean(s.manualPaused),
  });
}

let rulesCheckBusy = false;

async function checkRulesOnce() {
  if (!mainWindow || mainWindow.isDestroyed() || rulesCheckBusy) return;
  rulesCheckBusy = true;
  try {
    const s = readSettings();
    const excluded = Array.isArray(s.excludedApps) ? s.excludedApps.map(normalizeProcName).filter(Boolean) : [];
    const manualPaused = Boolean(s.manualPaused);
    const autoHideFs = s.autoHideFullscreen !== false;

    let matched = "";
    if (excluded.length > 0) {
      const running = await listAllRunningProcessNames();
      for (const target of excluded) {
        if (running.has(target)) {
          matched = target + ".exe";
          break;
        }
      }
    }

    let fsHidden = false;
    if (!matched && !manualPaused && autoHideFs) {
      fsHidden = await checkIsForegroundFullscreenWin32();
    }

    const shouldHide = manualPaused || Boolean(matched) || fsHidden;
    const changed = matched !== currentHiddenByApp || fsHidden !== currentHiddenByFullscreen;
    currentHiddenByApp = matched;
    currentHiddenByFullscreen = fsHidden;

    if (shouldHide) {
      if (mainWindow.isVisible()) mainWindow.hide();
      applyIgnoreMouse(true);
    } else if (!mainWindow.isVisible()) {
      mainWindow.showInactive();
      mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
      mainWindow.moveTop();
    }

    if (changed) {
      notifyRulesStatus();
      if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
    }
  } finally {
    rulesCheckBusy = false;
  }
}

function startOrStopRulesWatcher() {
  const s = readSettings();
  const hasRules =
    (Array.isArray(s.excludedApps) && s.excludedApps.length > 0) ||
    s.autoHideFullscreen !== false;
  if (hasRules && !rulesWatchTimer) {
    rulesWatchTimer = setInterval(() => {
      checkRulesOnce().catch(() => {});
    }, 1200);
  } else if (!hasRules && rulesWatchTimer) {
    clearInterval(rulesWatchTimer);
    rulesWatchTimer = null;
  }
}

// ===== Live System State Watchers: Media (Music) =====
let liveWatchTimer = null;
let liveWatchBusy = false;
let lastMediaStatus = { playing: false, title: "", artist: "", sourceApp: "" };

function detectVpnNetworkStatus() {
  return { vpnConnected: false, vpnAdapter: "" };
}

async function queryMediaStatusWin32() {
  if (process.platform !== "win32" || !win32WorkerReady) {
    return { playing: false, title: "", artist: "", sourceApp: "" };
  }
  try {
    const resp = await sendWin32Command({ op: "media" }, 3000);
    if (!resp || !resp.ok || !resp.raw) {
      return { playing: false, title: "", artist: "", sourceApp: "" };
    }
    const parsed = JSON.parse(String(resp.raw || "{}"));
    return {
      playing: Boolean(parsed.playing),
      title: String(parsed.title || "").slice(0, 120),
      artist: String(parsed.artist || "").slice(0, 80),
      sourceApp: String(parsed.sourceApp || "").slice(0, 80),
    };
  } catch {
    return { playing: false, title: "", artist: "", sourceApp: "" };
  }
}

async function pollLiveStatesOnce() {
  if (liveWatchBusy || !mainWindow || mainWindow.isDestroyed()) return;
  if (!liveDetectMusic) return;
  liveWatchBusy = true;
  try {
    if (liveDetectMusic && process.platform === "win32" && mainWindow.isVisible() && win32WorkerReady) {
      const media = await queryMediaStatusWin32();
      if (
        media.playing !== lastMediaStatus.playing ||
        media.title !== lastMediaStatus.title ||
        media.artist !== lastMediaStatus.artist
      ) {
        lastMediaStatus = media;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("media:status", media);
        }
      }
    }
  } catch {
    // ignore transient poll errors
  } finally {
    liveWatchBusy = false;
  }
}

function startLiveStateWatcher() {
  if (liveWatchTimer) return;
  pollLiveStatesOnce().catch(() => {});
  // Calm 8s polling using persistent Win32 worker (zero powershell.exe spawns!)
  liveWatchTimer = setInterval(() => {
    pollLiveStatesOnce().catch(() => {});
  }, 8000);
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionCheckHandler((_wc, permission) =>
    permission === "media" || permission === "microphone",
  );
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === "media" || permission === "microphone");
  });

  const s = readSettings();
  globalBandwidthKBps = Math.max(0, Number(s.maxBandwidthKBps || 0));
  activeHotkeyAccelerator = String(s.hotkeyAccelerator || "CommandOrControl+Space");

  try {
    await startLocalHttpServer();
  } catch (err) {
    dialog.showErrorBox("Ava Flow Error", "خطا در راه‌اندازی سرور داخلی: " + (err?.message || err));
    app.quit();
    return;
  }

  registerIpcHandlers();
  createOverlayWindow();
  setupTray();
  startOrStopRulesWatcher();
  startLiveStateWatcher();
  if (process.platform === "win32") {
    setTimeout(() => ensureWin32Worker(), 400);
  }
  checkRulesOnce().catch(() => {});
  initAutoUpdater();
  registerGlobalHotkey(activeHotkeyAccelerator);

  if (process.platform === "win32" && app.isPackaged && s.startAtLogin) {
    try {
      setAutoStartEnabled(true);
    } catch {
      // ignore boot re-sync failure
    }
  }

  if (s.autoUpdateEnabled !== false) {
    setTimeout(() => {
      checkForUpdatesNow().catch(() => {});
    }, 6500);
    if (!autoUpdateWatchTimer) {
      autoUpdateWatchTimer = setInterval(() => {
        if (readSettings().autoUpdateEnabled !== false) {
          checkForUpdatesNow().catch(() => {});
        }
      }, 4 * 60 * 60 * 1000);
    }
  }
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  stopIgnoreMouseWatchdog();
  stopOverlayWatchdog();
  if (autoUpdateWatchTimer) {
    clearInterval(autoUpdateWatchTimer);
    autoUpdateWatchTimer = null;
  }
  if (rulesWatchTimer) {
    clearInterval(rulesWatchTimer);
    rulesWatchTimer = null;
  }
  if (liveWatchTimer) {
    clearInterval(liveWatchTimer);
    liveWatchTimer = null;
  }
  stopWin32Worker();
  if (localServer) {
    try { localServer.close(); } catch {}
  }
  if (
    process.platform === "win32" &&
    !directInstallerLaunched &&
    updateMethod === "direct-exe" &&
    readSettings().autoUpdateEnabled !== false &&
    downloadedInstallerPath &&
    fs.existsSync(downloadedInstallerPath)
  ) {
    try {
      const stat = fs.statSync(downloadedInstallerPath);
      if (stat && stat.size >= 1024 * 1024) {
        directInstallerLaunched = true;
        const child = spawn(downloadedInstallerPath, ["/S", "--updated", "--force-run"], {
          detached: true,
          stdio: "ignore",
          windowsHide: false,
        });
        child.unref();
      }
    } catch {
      // ignore quit-time updater error
    }
  }
});

app.on("window-all-closed", (e) => {
  e.preventDefault();
});
`;

const BUILD_EXE_BAT = `@echo off
chcp 65001 >nul
title AvaFlow - Build Windows Setup EXE
cd /d "%~dp0"

echo ========================================================
echo   AvaFlow Windows Desktop Installer Builder (.EXE)
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed on this PC.
  echo [*] Installing Node.js LTS via winget...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if errorlevel 1 (
    echo [X] Please install Node.js LTS from https://nodejs.org and run this file again.
    pause
    exit /b 1
  )
  echo.
  echo [OK] Node.js installed! Please CLOSE this window and double-click Build_AvaFlow_EXE.bat again.
  pause
  exit /b 0
)

echo [1/3] Checking Node.js...
node -v

echo.
echo [2/3] Installing desktop runtime dependencies (first time only)...
call npm install
if errorlevel 1 (
  echo [X] npm install failed. Check your internet connection and try again.
  pause
  exit /b 1
)

echo.
echo [3/3] Building AvaFlow-Setup.exe installer...
call npm run build:exe
if errorlevel 1 (
  echo [X] Build failed. Check the messages above.
  pause
  exit /b 1
)

echo.
echo ========================================================
echo   DONE! Installer created: dist-exe\\AvaFlow-Setup.exe
echo ========================================================
explorer "%~dp0dist-exe"
pause
`;

const RUN_NOW_BAT = `@echo off
chcp 65001 >nul
title AvaFlow Desktop
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Run Build_AvaFlow_EXE.bat first or install Node.js from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\\electron" (
  echo Installing Electron runtime (first time only)...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

start "" cmd /c "npm start"
`;

const README_FA = `آوا فلو (Ava Flow Desktop v3.2.0) - نسخه دسکتاپ تجاری ویندوز
================================================================

ویژگی‌های نسخه ۳.۲.۰:
- دیکته زنده و تزریق لحظه‌ای مستقیم (Real-Time Live Streaming Injection) هنگام صحبت در Word، PowerPoint، Chrome، Telegram، Notepad و VS Code
- ارتقاء موتور تزریق Win32 به ava-injector-v3.dll با مسیر فوق‌سریع unicode-fast (بدون دست‌کاری کلیپ‌بورد و بدون صف معطلی) + صف FIFO ضد تداخل حروف
- تزریق هوشمند بدون معطلی برای اصلاح/پالایش هوش مصنوعی، همراه با حفظ دکمه‌های دستی «تزریق» و «تصحیح / پالایش»
- بررسی خودکار نسخه‌های جدید GitHub Releases هر ۴ ساعت یک‌بار + نصب بی‌صدای درون‌برنامه‌ای بدون نیاز به نصب مجدد
- سوالات متداول جامع (۱۶ سوال دسته‌بندی‌شده) با مدیریت لحظه‌ای از پنل ادمین و بسته‌های زمانی دائمی (دقیقه/ثانیه واقعی)
- رمزنگاری کلیدهای API با Windows DPAPI (Electron safeStorage) و پشتیبانی از Whisper آفلاین

نحوه انتشار آپدیت خودکار در GitHub:
1. محتویات این پوشه را در مخزن github.com/fkpoub-byute/avaflow قرار دهید.
2. یک تگ جدید Push کنید (مثلاً: git tag v3.2.0 && git push --tags).
3. GitHub Actions به‌صورت خودکار AvaFlow-Setup.exe و latest.yml را منتشر می‌کند و کاربران بدون نیاز به نصب مجدد آپدیت می‌شوند.

پشتیبانی و گزارش باگ: ali.1600.ashrafi@gmail.com
`;

const CODE_SIGNING_GUIDE_FA = `راهنمای امضای دیجیتال نصاب ویندوز (Code Signing) - آوا فلو
============================================================

چرا امضای دیجیتال لازم است؟
بدون گواهی Code Signing معتبر (OV/EV یا Azure Trusted Signing)، ویندوز هنگام اجرای اول
فایل AvaFlow-Setup.exe پیام هشدار SmartScreen ("Windows protected your PC") نمایش می‌دهد.

روش اول (پیشنهادی - انتشار خودکار در GitHub Actions):
1. یک گواهی Code Signing معتبر (فرمت .pfx) تهیه کنید (مثلاً Sectigo، DigiCert، Certum یا Azure Trusted Signing).
2. فایل .pfx را به Base64 تبدیل کنید (در PowerShell ویندوز):
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx")) | Set-Clipboard
3. در مخزن GitHub خود به مسیر زیر بروید:
   Settings -> Secrets and variables -> Actions -> New repository secret
4. دو Secret زیر را اضافه کنید:
   - CSC_LINK : مقدار Base64 فایل .pfx
   - CSC_KEY_PASSWORD : رمز عبور فایل .pfx
5. از این به بعد با Push هر تگ جدید (مثلاً git tag v3.2.0 && git push --tags)،
   فایل AvaFlow-Setup.exe به‌صورت خودکار با الگوریتم SHA-256 امضای دیجیتال می‌شود.
   (اگر این دو Secret تنظیم نشده باشند، بیلد همچنان بدون خطا و به‌صورت Unsigned ساخته می‌شود.)

روش دوم (تست داخلی روی سیستم خودتان با گواهی Self-Signed):
روی فایل Sign_SelfTest.ps1 کلیک‌راست کرده و Run with PowerShell را انتخاب کنید تا
یک گواهی تستی محلی ساخته و فایل dist-exe\\AvaFlow-Setup.exe را امضا کند.
توجه: گواهی Self-Signed فقط روی همین رایانه معتبر است و برای انتشار عمومی نیاز به گواهی تجاری است.

پشتیبانی: ali.1600.ashrafi@gmail.com
`;

const SIGN_SELFTEST_PS1 = `# Ava Flow - Local Self-Signed Code Signing Script (Internal Testing Only)
$ErrorActionPreference = "Stop"
$exePath = Join-Path $PSScriptRoot "dist-exe\\AvaFlow-Setup.exe"
if (-not (Test-Path $exePath)) {
  Write-Host "File not found: $exePath" -ForegroundColor Yellow
  Write-Host "Please run Build_AvaFlow_EXE.bat first." -ForegroundColor Yellow
  pause
  exit 1
}

$cert = Get-ChildItem Cert:\\CurrentUser\\My -CodeSigningCert | Where-Object { $_.Subject -eq "CN=Ava Flow Dev" } | Select-Object -First 1
if (-not $cert) {
  Write-Host "Creating self-signed certificate 'CN=Ava Flow Dev'..." -ForegroundColor Cyan
  $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=Ava Flow Dev" -CertStoreLocation Cert:\\CurrentUser\\My -NotAfter (Get-Date).AddYears(2)
}

Write-Host "Signing $exePath with SHA-256..." -ForegroundColor Cyan
$sig = Set-AuthenticodeSignature -FilePath $exePath -Certificate $cert -HashAlgorithm SHA256
Write-Host ("Status: " + $sig.Status + " | " + $sig.StatusMessage) -ForegroundColor Green
pause
`;

const GITHUB_WORKFLOW_YML = `name: Build and Release Windows Installer

on:
  push:
    branches:
      - main
      - master
    tags:
      - "v*"
  release:
    types:
      - published
  workflow_dispatch:

permissions:
  contents: write

jobs:
  release-windows:
    runs-on: windows-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Install dependencies
        run: npm install --no-audit --no-fund

      - name: Build AvaFlow-Setup.exe
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          CSC_LINK: \${{ secrets.CSC_LINK }}
          CSC_KEY_PASSWORD: \${{ secrets.CSC_KEY_PASSWORD }}
        run: |
          if ([string]::IsNullOrWhiteSpace($env:CSC_LINK)) {
            Write-Host "CSC_LINK secret not set; building unsigned installer (see CODE_SIGNING_GUIDE_FA.txt)."
            $env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
          } else {
            Write-Host "CSC_LINK detected; signing installer with SHA-256 certificate."
          }
          npx electron-builder --win nsis --publish never
        shell: pwsh

      - name: Publish installer to GitHub Releases
        shell: pwsh
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          PUBLIC_RELEASE_REPO: \${{ secrets.PUBLIC_RELEASE_REPO }}
          PUBLIC_RELEASE_TOKEN: \${{ secrets.PUBLIC_RELEASE_TOKEN }}
          SOURCE_REPO: \${{ github.repository }}
          REF_NAME: \${{ github.ref_name }}
          REF_TYPE: \${{ github.ref_type }}
        run: |
          $pkg = Get-Content -Raw "package.json" | ConvertFrom-Json
          $version = $pkg.version
          $tag = if ($env:REF_TYPE -eq "tag" -and $env:REF_NAME -like "v*") { $env:REF_NAME } else { "v$version" }
          $exePath = "dist-exe/AvaFlow-Setup.exe"
          $ymlPath = "dist-exe/latest.yml"
          $assets = @($exePath)
          if (Test-Path $ymlPath) { $assets += $ymlPath }
          $usePublicRepo = (-not [string]::IsNullOrWhiteSpace($env:PUBLIC_RELEASE_REPO)) -and (-not [string]::IsNullOrWhiteSpace($env:PUBLIC_RELEASE_TOKEN))
          $targetRepo = if ($usePublicRepo) { $env:PUBLIC_RELEASE_REPO.Trim() } else { $env:SOURCE_REPO }
          $releaseToken = if ($usePublicRepo) { $env:PUBLIC_RELEASE_TOKEN.Trim() } else { $env:GH_TOKEN }
          if ($usePublicRepo) {
            Write-Host "Syncing public docs to $targetRepo..."
            $basicAuth = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("x-access-token:$releaseToken"))
            $authHeader = "AUTHORIZATION: basic $basicAuth"
            $syncDir = Join-Path $env:RUNNER_TEMP "avaflow-public-sync"
            if (Test-Path $syncDir) { Remove-Item -Recurse -Force $syncDir }
            $ErrorActionPreference = "Continue"
            git -c "http.https://github.com/.extraheader=$authHeader" clone --depth 1 "https://github.com/$targetRepo.git" $syncDir
            $cloneExit = $LASTEXITCODE
            $ErrorActionPreference = "Stop"
            if ($cloneExit -ne 0) { throw "Failed to clone $targetRepo" }
            if (Test-Path "README.md") {
              $readme = Get-Content -Raw -Encoding UTF8 "README.md"
              if (-not [string]::IsNullOrWhiteSpace($env:SOURCE_REPO) -and $env:SOURCE_REPO -ne $targetRepo) {
                $readme = $readme -replace [regex]::Escape($env:SOURCE_REPO), $targetRepo
              }
              Set-Content -Path (Join-Path $syncDir "README.md") -Value $readme -Encoding UTF8 -NoNewline
            }
            if (Test-Path "LICENSE") { Copy-Item -Force "LICENSE" (Join-Path $syncDir "LICENSE") }
            if (Test-Path "docs/media") {
              $dstMedia = Join-Path $syncDir "docs/media"
              if (Test-Path $dstMedia) { Remove-Item -Recurse -Force $dstMedia }
              New-Item -ItemType Directory -Force -Path $dstMedia | Out-Null
              Copy-Item -Recurse -Force "docs/media/*" $dstMedia
            }
            Push-Location $syncDir
            git config user.name "avaflow-release-bot"
            git config user.email "ali.1600.ashrafi@gmail.com"
            git add README.md LICENSE docs/media 2>$null
            if (git status --porcelain) {
              git commit -m "chore: sync docs and media for $tag"
              git -c "http.https://github.com/.extraheader=$authHeader" push
            }
            Pop-Location
          }
          $env:GH_TOKEN = $releaseToken
          $notes = @(
            "## Ava Flow $tag — آوا فلو",
            "",
            "**Download:** Click \`\`AvaFlow-Setup.exe\`\` below to install on Windows 10/11 (x64).",
            "**دانلود:** فقط فایل \`\`AvaFlow-Setup.exe\`\` زیر را دانلود و نصب کنید.",
            "- Fixed unpinned Dynamic Island auto-collapse & top-edge tucking (with native cursor-outside detection)",
            "- Added lively autonomous idle mood cycling so the face keeps changing naturally",
            "- Redesigned Music (curved headphones + live EQ), Offline (slashed Wi-Fi), and Online (rippling Wi-Fi) faces",
            "- Removed VPN face & background adapter scanning",
            "- License: Proprietary (All Rights Reserved)",
            "- Support: ali.1600.ashrafi@gmail.com"
          ) -join "\`n"
          $ErrorActionPreference = "Continue"
          gh release view $tag --repo $targetRepo *> $null
          $exists = ($LASTEXITCODE -eq 0)
          $ErrorActionPreference = "Stop"
          if ($exists) {
            gh release upload $tag @assets --repo $targetRepo --clobber
            gh release edit $tag --repo $targetRepo --title "Ava Flow $tag" --notes $notes --latest
          } else {
            gh release create $tag @assets --repo $targetRepo --title "Ava Flow $tag" --notes $notes --latest
          }

      - name: Upload Windows installer (.exe only)
        uses: actions/upload-artifact@v4
        with:
          name: AvaFlow-Setup
          if-no-files-found: error
          path: dist-exe/AvaFlow-Setup.exe
`;

function readOptionalPublicFile(relName: string): Buffer | null {
  try {
    const full = nodePath.resolve(process.cwd(), "public", relName);
    if (nodeFs.existsSync(full)) return nodeFs.readFileSync(full);
  } catch {
    // ignore missing optional asset
  }
  return null;
}

export function getElectronPackageFiles(): ZipEntry[] {
  const entries: ZipEntry[] = [
    { name: "package.json", data: Buffer.from(PACKAGE_JSON, "utf8") },
    { name: "electron/preload.cjs", data: Buffer.from(PRELOAD_CJS, "utf8") },
    { name: "electron/main.cjs", data: Buffer.from(MAIN_CJS, "utf8") },
    { name: "Build_AvaFlow_EXE.bat", data: Buffer.from(BUILD_EXE_BAT.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "Run_Now.bat", data: Buffer.from(RUN_NOW_BAT.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "Sign_SelfTest.ps1", data: Buffer.from("\uFEFF" + SIGN_SELFTEST_PS1.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "CODE_SIGNING_GUIDE_FA.txt", data: Buffer.from("\uFEFF" + CODE_SIGNING_GUIDE_FA.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "README_FA.txt", data: Buffer.from("\uFEFF" + README_FA.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: ".github/workflows/release-windows.yml", data: Buffer.from(GITHUB_WORKFLOW_YML, "utf8") },
  ];

  const icoBuf = readOptionalPublicFile("icon.ico");
  if (icoBuf) entries.push({ name: "build/icon.ico", data: icoBuf });
  const pngBuf = readOptionalPublicFile("icon.png");
  if (pngBuf) entries.push({ name: "build/icon.png", data: pngBuf });
  const trayBuf = readOptionalPublicFile("tray-icon.png");
  if (trayBuf) entries.push({ name: "electron/tray.png", data: trayBuf });

  return entries;
}
