import type { ZipEntry } from "./zip.js";

const PACKAGE_JSON = JSON.stringify(
  {
    name: "avaflow-desktop",
    productName: "AvaFlow",
    version: "2.1.0",
    description: "AvaFlow Dynamic Island Speech-to-Text for Windows",
    main: "electron/main.cjs",
    scripts: {
      start: "electron .",
      "build:exe": "electron-builder --win nsis",
      "build:portable": "electron-builder --win portable",
    },
    devDependencies: {
      electron: "^34.0.0",
      "electron-builder": "^25.1.8",
    },
    build: {
      appId: "app.avaflow.desktop",
      productName: "AvaFlow",
      copyright: "AvaFlow",
      directories: {
        output: "dist-exe",
      },
      files: ["electron/**/*", "renderer/**/*", "package.json"],
      win: {
        target: [
          {
            target: "nsis",
            arch: ["x64"],
          },
        ],
        artifactName: "AvaFlow-Setup.exe",
      },
      nsis: {
        oneClick: false,
        perMachine: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: "AvaFlow",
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
  setIgnoreMouseEvents: (ignore) => ipcRenderer.send("overlay:ignore-mouse", Boolean(ignore)),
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
  startModelDownload: (modelId, mirrorMode, customUrl) =>
    ipcRenderer.invoke("models:download", {
      modelId: String(modelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
    }),
  startTtsModelDownload: (ttsModelId, mirrorMode, customUrl) =>
    ipcRenderer.invoke("models:download-tts", {
      ttsModelId: String(ttsModelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
    }),
  downloadLocalPack: (modelId, mirrorMode, customUrl) =>
    ipcRenderer.invoke("models:download-pack", {
      modelId: String(modelId || ""),
      mirrorMode: String(mirrorMode || "hf"),
      customUrl: String(customUrl || ""),
    }),
  installWhisperEngine: () => ipcRenderer.invoke("whisper:install"),
  deleteModelFile: (filePath) => ipcRenderer.invoke("models:delete-file", String(filePath || "")),
  deletePartialFiles: () => ipcRenderer.invoke("models:delete-partial"),
  deleteAllLocalModels: () => ipcRenderer.invoke("models:delete-all-models"),
  deleteAllLocalPacks: () => ipcRenderer.invoke("models:delete-all-packs"),
  cancelDownload: () => ipcRenderer.invoke("models:cancel-download"),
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
  getRulesConfig: () => ipcRenderer.invoke("rules:get-config"),
  setRulesConfig: (cfg) => ipcRenderer.invoke("rules:set-config", cfg || {}),
  listRunningApps: () => ipcRenderer.invoke("rules:list-running-apps"),
  onRulesStatus: (cb) => {
    const listener = (_event, status) => cb(status);
    ipcRenderer.on("rules:status", listener);
    return () => ipcRenderer.removeListener("rules:status", listener);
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
} = require("electron");
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile, spawn } = require("child_process");

const LOCAL_PORT = 47821;
const RENDERER_DIR = path.join(__dirname, "..", "renderer");
const CONFIG_DIR = path.join(app.getPath("userData"), "AvaFlow");
const SETTINGS_PATH = path.join(CONFIG_DIR, "desktop-settings.json");

// Lightweight Chromium runtime switches for minimal RAM & background CPU
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("disable-component-update");
app.commandLine.appendSwitch("disable-default-apps");
app.commandLine.appendSwitch("enable-gpu-rasterization");

fs.mkdirSync(CONFIG_DIR, { recursive: true });

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
  } catch {
    return { installDir: CONFIG_DIR, whisperBin: "", ffmpegBin: "", modelPath: "" };
  }
}

function writeSettings(patch) {
  const next = { ...readSettings(), ...patch };
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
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

function downloadWithRedirects(url, destPath, fileName, stepLabel = "", maxRedirects = 10) {
  return new Promise((resolve, reject) => {
    downloadCancelled = false;
    const tempPath = destPath + ".part";
    let startedAt = Date.now();
    let downloaded = 0;

    const cleanupPart = () => {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    };

    const doRequest = (currentUrl, redirectsLeft) => {
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch {
        return reject(new Error("لینک دانلود معتبر نیست: " + currentUrl));
      }
      const client = parsed.protocol === "https:" ? https : http;
      const req = client.get(
        currentUrl,
        {
          headers: {
            "User-Agent": "AvaFlow-Desktop/2.2",
            Accept: "*/*",
          },
          timeout: 25000,
        },
        (res) => {
          const code = res.statusCode || 0;
          if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
            if (redirectsLeft <= 0) return reject(new Error("تعداد ریدایرکت‌ها بیش از حد مجاز است."));
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            res.resume();
            return doRequest(nextUrl, redirectsLeft - 1);
          }
          if (code < 200 || code >= 300) {
            res.resume();
            cleanupPart();
            return reject(
              new Error(
                "خطای دانلود با کد HTTP " +
                  code +
                  " (" +
                  fileName +
                  ")",
              ),
            );
          }

          const total = parseInt(res.headers["content-length"] || "0", 10);
          cleanupPart();
          const out = fs.createWriteStream(tempPath);
          startedAt = Date.now();
          downloaded = 0;
          let lastEmit = 0;

          res.on("data", (chunk) => {
            if (downloadCancelled) {
              req.destroy();
              out.close();
              cleanupPart();
              return reject(new Error("CANCELLED"));
            }
            downloaded += chunk.length;
            const now = Date.now();
            if (now - lastEmit > 180) {
              lastEmit = now;
              const elapsedSec = Math.max(0.1, (now - startedAt) / 1000);
              const speedMBs = Math.round((downloaded / (1024 * 1024) / elapsedSec) * 10) / 10;
              sendDownloadStatus({
                active: true,
                stepLabel,
                fileName,
                percent: total > 0 ? Math.min(99, Math.round((downloaded / total) * 100)) : 0,
                downloadedMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                totalMB: Math.round((total / (1024 * 1024)) * 10) / 10,
                speedMBs,
                done: false,
                error: "",
                savedPath: "",
              });
            }
          });

          res.on("error", (err) => {
            out.close();
            cleanupPart();
            reject(err);
          });

          res.pipe(out);
          out.on("finish", () => {
            out.close(() => {
              if (downloadCancelled) {
                cleanupPart();
                return;
              }
              try {
                if (fs.existsSync(destPath)) {
                  try { fs.unlinkSync(destPath); } catch {}
                }
                fs.renameSync(tempPath, destPath);
                sendDownloadStatus({
                  active: false,
                  stepLabel,
                  fileName,
                  percent: 100,
                  downloadedMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                  totalMB: Math.round((downloaded / (1024 * 1024)) * 10) / 10,
                  speedMBs: 0,
                  done: true,
                  error: "",
                  savedPath: destPath,
                });
                resolve(destPath);
              } catch (e) {
                cleanupPart();
                reject(e);
              }
            });
          });
          out.on("error", (err) => {
            cleanupPart();
            reject(err);
          });
        },
      );
      req.on("timeout", () => {
        req.destroy(new Error("اتصال دانلود زمان‌بندی (Timeout) شد."));
      });
      req.on("error", (err) => {
        cleanupPart();
        reject(err);
      });
      activeDownloadReq = req;
    };

    doRequest(url, maxRedirects);
  });
}

async function downloadWithFallback(primaryUrl, fallbackUrl, destPath, fileName, stepLabel) {
  try {
    return await downloadWithRedirects(primaryUrl, destPath, fileName, stepLabel);
  } catch (err) {
    if (err?.message === "CANCELLED" || !fallbackUrl || fallbackUrl === primaryUrl) {
      throw err;
    }
    return await downloadWithRedirects(
      fallbackUrl,
      destPath,
      fileName,
      stepLabel + " (تلاش از آینه جایگزین)",
    );
  }
}

function fetchJsonText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          "User-Agent": "AvaFlow-Desktop/2.2",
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

async function handleNodeProxy(req, res) {
  try {
    const body = await readJsonBody(req);
    const targetUrl = String(body.url || "");
    if (!/^https?:\\/\\//i.test(targetUrl)) {
      return sendJson(res, 400, { error: "آدرس Endpoint معتبر نیست." });
    }
    const method = ["GET", "POST", "HEAD"].includes(String(body.method || "POST").toUpperCase())
      ? String(body.method || "POST").toUpperCase()
      : "POST";
    const headers = {};
    if (body.headers && typeof body.headers === "object") {
      for (const [k, v] of Object.entries(body.headers)) {
        if (["host", "content-length", "connection"].includes(k.toLowerCase())) continue;
        if (v !== undefined && v !== null) headers[k] = String(v);
      }
    }
    const lowerKeys = new Set(Object.keys(headers).map((k) => k.toLowerCase()));
    if (!lowerKeys.has("user-agent")) headers["User-Agent"] = "AvaFlow/2.1";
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
        form.append(
          String(body.audioField || "file"),
          new Blob([raw], { type: cleanMime }),
          String(body.fileName || "ava-audio.webm"),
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
      upstream = await fetch(targetUrl, { method, headers, body: fetchBody, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    const ct = upstream.headers.get("content-type") || "application/octet-stream";
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { "Content-Type": ct, "Cache-Control": "no-store" });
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
  const wavPath = path.join(os.tmpdir(), tmpId + ".wav");
  const outPrefix = path.join(os.tmpdir(), tmpId + "_out");

  try {
    const cleanedBase64 = stripBase64Prefix(body.audioBase64);
    fs.writeFileSync(inputPath, Buffer.from(cleanedBase64, "base64"));

    await new Promise((resolve, reject) => {
      execFile(
        ffmpegBin,
        ["-y", "-i", inputPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath],
        { timeout: 60000, windowsHide: true },
        (err) => (err ? reject(new Error("خطا در تبدیل فایل صوتی توسط ffmpeg")) : resolve()),
      );
    });

    const args = ["-m", modelPath, "-f", wavPath, "-otxt", "-of", outPrefix, "-nt"];
    const langCode = String(body.language || "fa-IR").toLowerCase().startsWith("en") ? "en" : "fa";
    args.push("-l", langCode);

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
        res.writeHead(500);
        res.end("Internal Error: " + (err?.message || ""));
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
  const base64Png =
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABOSURBVDhPYxgFo2AUjAIIYGRk/M9AMgYDBnQ2SBu6OAMDAwMzMyMDmQYwMjL+Z2BgwOICskg1gJGREa8BmAYwwQ2gGgYDbmOAAQYA8KQLN1kI13EAAAAASUVORK5CYII=";
  return nativeImage.createFromDataURL("data:image/png;base64," + base64Png);
}

function createOverlayWindow() {
  const primary = screen.getPrimaryDisplay();
  const workArea = primary.workArea;
  mainWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: Math.min(820, workArea.height),
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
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
      backgroundThrottling: true,
      spellcheck: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setIgnoreMouseEvents(true, { forward: true });

  const syncBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const wa = screen.getPrimaryDisplay().workArea;
    mainWindow.setBounds({ x: wa.x, y: wa.y, width: wa.width, height: Math.min(820, wa.height) });
  };
  screen.on("display-metrics-changed", syncBounds);
  screen.on("display-added", syncBounds);
  screen.on("display-removed", syncBounds);

  mainWindow.loadURL(\`http://127.0.0.1:\${LOCAL_PORT}/?desktop=1\`);
  mainWindow.once("ready-to-show", () => mainWindow.showInactive());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\\/\\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.on("closed", () => {
    stopIgnoreMouseWatchdog();
    mainWindow = null;
  });
}

let currentIgnoreMouse = true;
let ignoreMouseWatchdog = null;

function stopIgnoreMouseWatchdog() {
  if (ignoreMouseWatchdog) {
    clearInterval(ignoreMouseWatchdog);
    ignoreMouseWatchdog = null;
  }
}

function applyIgnoreMouse(ignore) {
  const next = Boolean(ignore);
  currentIgnoreMouse = next;
  if (!mainWindow || mainWindow.isDestroyed()) {
    stopIgnoreMouseWatchdog();
    return;
  }
  mainWindow.setIgnoreMouseEvents(next, { forward: true });
  if (next) {
    stopIgnoreMouseWatchdog();
  } else if (!ignoreMouseWatchdog) {
    ignoreMouseWatchdog = setInterval(() => {
      if (!mainWindow || mainWindow.isDestroyed() || currentIgnoreMouse) {
        stopIgnoreMouseWatchdog();
        return;
      }
      try {
        const pt = screen.getCursorScreenPoint();
        const b = mainWindow.getBounds();
        const inside =
          pt.x >= b.x - 4 &&
          pt.x <= b.x + b.width + 4 &&
          pt.y >= b.y - 4 &&
          pt.y <= b.y + b.height + 4;
        if (!inside) {
          currentIgnoreMouse = true;
          mainWindow.setIgnoreMouseEvents(true, { forward: true });
          stopIgnoreMouseWatchdog();
        }
      } catch {
        // ignore transient display query errors
      }
    }, 220);
  }
}

let rebuildTrayMenuFn = null;

function getAutoStartEnabled() {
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
  try {
    app.setLoginItemSettings({
      openAtLogin: next,
      path: process.execPath,
      args: ["--autostart"],
    });
    writeSettings({ startAtLogin: next });
    if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
    return { ok: true, enabled: next };
  } catch (err) {
    return { ok: false, error: "خطا در تغییر تنظیمات استارت‌آپ ویندوز: " + String(err?.message || err) };
  }
}

function setupTray() {
  try {
    tray = new Tray(createTrayIcon());
    tray.setToolTip("AvaFlow — آوا آیسلند (Ctrl+Space)");
    const rebuildMenu = () => {
      const autoStartOn = getAutoStartEnabled();
      const s = readSettings();
      const manualPaused = Boolean(s.manualPaused);
      const menu = Menu.buildFromTemplate([
        ...(currentHiddenByApp
          ? [
              { label: "مخفی موقت به‌دلیل برنامه: " + currentHiddenByApp, enabled: false },
              { type: "separator" },
            ]
          : []),
        {
          label: "شروع / توقف ضبط (Ctrl+Space)",
          enabled: !manualPaused && !currentHiddenByApp,
          click: () => {
            if (mainWindow && !manualPaused && !currentHiddenByApp) {
              if (!mainWindow.isVisible()) mainWindow.showInactive();
              mainWindow.webContents.send("hotkey:toggle-record");
            }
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
          label: mainWindow && mainWindow.isVisible() ? "مخفی کردن آیسلند" : "نمایش آیسلند",
          click: () => {
            if (!mainWindow) return;
            if (mainWindow.isVisible()) mainWindow.hide();
            else {
              writeSettings({ manualPaused: false });
              mainWindow.showInactive();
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
        { label: "خروج کامل از AvaFlow", click: () => app.quit() },
      ]);
      tray.setContextMenu(menu);
    };
    rebuildTrayMenuFn = rebuildMenu;
    rebuildMenu();
    tray.on("click", () => {
      if (mainWindow) {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        mainWindow.webContents.send("hotkey:toggle-record");
      }
    });
  } catch (err) {
    console.warn("Tray unavailable:", err);
  }
}

function registerIpcHandlers() {
  ipcMain.on("overlay:ignore-mouse", (_event, ignore) => {
    applyIgnoreMouse(ignore);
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
    const resolved = resolveModelUrl(modelId, mirrorMode, customUrl);
    if (!resolved) return { ok: false, error: "مدل در لیست دانلود یافت نشد." };
    try {
      const destPath = path.join(getDirs().modelsDir, resolved.fileName);
      await downloadWithFallback(resolved.url, resolved.fallbackUrl, destPath, resolved.fileName, "دانلود مدل");
      writeSettings({ modelPath: destPath });
      return { ok: true, savedPath: destPath };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود لغو شد." : String(err?.message || err);
      sendDownloadStatus({ active: false, fileName: resolved.fileName, percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("models:download-tts", async (_event, payload) => {
    const ttsModelId = typeof payload === "string" ? payload : payload?.ttsModelId;
    const mirrorMode = typeof payload === "object" ? payload?.mirrorMode || "hf" : "hf";
    const customUrl = typeof payload === "object" ? payload?.customUrl || "" : "";
    const resolved = resolveTtsModelUrl(ttsModelId, mirrorMode, customUrl);
    if (!resolved) return { ok: false, error: "مدل TTS در لیست دانلود یافت نشد." };
    try {
      const { ttsModelsDir } = getDirs();
      const destPath = path.join(ttsModelsDir, resolved.fileName);
      await downloadWithFallback(resolved.url, resolved.fallbackUrl, destPath, resolved.fileName, "دانلود مدل متن به صوت");
      if (resolved.configUrl && resolved.configFileName) {
        const cfgPath = path.join(ttsModelsDir, resolved.configFileName);
        await downloadWithFallback(resolved.configUrl, resolved.configFallbackUrl, cfgPath, resolved.configFileName, "دانلود فایل تنظیمات صدا");
      }
      return { ok: true, savedPath: destPath };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود لغو شد." : String(err?.message || err);
      sendDownloadStatus({ active: false, fileName: resolved.fileName, percent: 0, downloadedMB: 0, totalMB: 0, speedMBs: 0, done: false, error: msg, savedPath: "" });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle("models:download-pack", async (_event, payload) => {
    const modelId = payload?.modelId;
    const mirrorMode = payload?.mirrorMode || "hf";
    const customUrl = payload?.customUrl || "";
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
      await downloadWithFallback(resolved.url, resolved.fallbackUrl, destPath, resolved.fileName, "گام ۳/۳: دانلود مدل " + resolved.fileName);
      writeSettings({ modelPath: destPath });
      steps.push(resolved.fileName + " نصب شد");
      return { ok: true, steps };
    } catch (err) {
      const msg = err?.message === "CANCELLED" ? "دانلود لغو شد." : String(err?.message || err);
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
      if (!clean || !fs.existsSync(clean)) return { ok: false, error: "فایل یافت نشد." };
      const st = fs.statSync(clean);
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

  ipcMain.handle("app:get-autostart", async () => getAutoStartEnabled());

  ipcMain.handle("app:set-autostart", async (_event, enabled) => setAutoStartEnabled(enabled));

  // ===== Direct Auto-Type into Word / ANY active Windows application =====
  ipcMain.handle("system:type-text", async (_event, payload) => {
    try {
      const rawText = String(payload?.text || "");
      if (!rawText.trim()) return { ok: false, error: "متنی برای تایپ وجود ندارد." };
      const restoreClipboard = payload?.restoreClipboard !== false;
      const finalText = payload?.trailingSpace ? rawText.trimEnd() + " " : rawText;

      const prevClipboard = restoreClipboard ? clipboard.readText() : "";
      clipboard.writeText(finalText);

      // Ensure our transparent overlay does not hold keyboard focus when sending Ctrl+V
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
        mainWindow.blur();
      }

      await new Promise((resolve) => setTimeout(resolve, 110));

      await new Promise((resolve, reject) => {
        const psCmd =
          "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v')";
        execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", psCmd],
          { timeout: 6000, windowsHide: true },
          (err) => (err ? reject(err) : resolve()),
        );
      });

      if (restoreClipboard) {
        setTimeout(() => {
          try {
            if (clipboard.readText() === finalText) {
              clipboard.writeText(prevClipboard);
            }
          } catch {
            // ignore clipboard restore race
          }
        }, 420);
      }

      return { ok: true };
    } catch (err) {
      return { ok: false, error: "خطا در تایپ خودکار: " + String(err?.message || err) };
    }
  });

  // ===== Game Mode / App Exclusion Rules =====
  ipcMain.handle("rules:get-config", async () => {
    const s = readSettings();
    return {
      excludedApps: Array.isArray(s.excludedApps) ? s.excludedApps : [],
      autoHideFullscreen: Boolean(s.autoHideFullscreen),
      manualPaused: Boolean(s.manualPaused),
      hiddenByApp: currentHiddenByApp,
    };
  });

  ipcMain.handle("rules:set-config", async (_event, cfg) => {
    const prev = readSettings();
    const patch = {};
    if (Array.isArray(cfg?.excludedApps)) {
      patch.excludedApps = Array.from(
        new Set(
          cfg.excludedApps
            .map((x) => normalizeProcName(x))
            .filter(Boolean),
        ),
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
    return { ok: true, hiddenByApp: currentHiddenByApp };
  });

  ipcMain.handle("rules:list-running-apps", async () => {
    return await listWindowedProcessNames();
  });

  ipcMain.on("app:quit", () => app.quit());
}

let rulesWatchTimer = null;
let currentHiddenByApp = "";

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

function notifyRulesStatus() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const s = readSettings();
  mainWindow.webContents.send("rules:status", {
    hiddenByApp: currentHiddenByApp,
    manualPaused: Boolean(s.manualPaused),
  });
}

async function checkRulesOnce() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const s = readSettings();
  const excluded = Array.isArray(s.excludedApps) ? s.excludedApps.map(normalizeProcName).filter(Boolean) : [];
  const manualPaused = Boolean(s.manualPaused);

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

  const shouldHide = manualPaused || Boolean(matched);
  const changed = matched !== currentHiddenByApp;
  currentHiddenByApp = matched;

  if (shouldHide) {
    if (mainWindow.isVisible()) mainWindow.hide();
    applyIgnoreMouse(true);
  } else if (!mainWindow.isVisible()) {
    mainWindow.showInactive();
  }

  if (changed) {
    notifyRulesStatus();
    if (typeof rebuildTrayMenuFn === "function") rebuildTrayMenuFn();
  }
}

function startOrStopRulesWatcher() {
  const s = readSettings();
  const hasRules =
    (Array.isArray(s.excludedApps) && s.excludedApps.length > 0) ||
    Boolean(s.autoHideFullscreen);
  if (hasRules && !rulesWatchTimer) {
    rulesWatchTimer = setInterval(() => {
      checkRulesOnce().catch(() => {});
    }, 3500);
  } else if (!hasRules && rulesWatchTimer) {
    clearInterval(rulesWatchTimer);
    rulesWatchTimer = null;
  }
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionCheckHandler((_wc, permission) =>
    permission === "media" || permission === "microphone",
  );
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === "media" || permission === "microphone");
  });

  try {
    await startLocalHttpServer();
  } catch (err) {
    dialog.showErrorBox("AvaFlow Error", "خطا در راه‌اندازی سرور داخلی: " + (err?.message || err));
    app.quit();
    return;
  }

  registerIpcHandlers();
  createOverlayWindow();
  setupTray();
  startOrStopRulesWatcher();
  checkRulesOnce().catch(() => {});

  globalShortcut.register("CommandOrControl+Space", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const s = readSettings();
    if (s.manualPaused || currentHiddenByApp) return;
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    mainWindow.webContents.send("hotkey:toggle-record");
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  stopIgnoreMouseWatchdog();
  if (rulesWatchTimer) {
    clearInterval(rulesWatchTimer);
    rulesWatchTimer = null;
  }
  if (localServer) {
    try { localServer.close(); } catch {}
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

const README_FA = `آوا آیسلند (AvaFlow Desktop v2.1) - نسخه دسکتاپ واقعی ویندوز
=============================================================

ویژگی‌های جدید نسخه ۲.۱:
- پشتیبانی از تمام APIهای دلخواه (Groq، OpenRouter، گیت‌وی‌های ایرانی، Deepgram، HuggingFace و REST شخصی)
- پروکسی داخلی ضد-CORS برای اتصال بی‌دردسر به سرویس‌های شخصی و ایرانی
- تنظیمات اختصاصی API برای تبدیل متن به صوت (TTS) + حالت رایگان مرورگر
- جابه‌جایی آزاد داینامیک آیسلند در نوار بالای صفحه با کشیدن و رها کردن (Drag)
- تشخیص دقیق سخت‌افزار با VRAM واقعی (nvidia-smi / WMI)، رم آزاد و فضای دیسک
- نصب یک‌پک کامل مدل لوکال + موتور whisper-cli + پیش‌نیاز ffmpeg با قابلیت تعیین محل نصب و حذف کامل
- انتخاب آینه دانلود (HuggingFace / hf-mirror / لینک آینه دلخواه ایرانی)
- نمایش و مدیریت مصرف توکن‌ها (STT / Transform / TTS)
- بهینه‌سازی جدی مصرف CPU و رم (کاهش نرخ رندر در حالت آرام و توقف در حالت مخفی)
`;

export function getElectronPackageFiles(): ZipEntry[] {
  return [
    { name: "package.json", data: Buffer.from(PACKAGE_JSON, "utf8") },
    { name: "electron/preload.cjs", data: Buffer.from(PRELOAD_CJS, "utf8") },
    { name: "electron/main.cjs", data: Buffer.from(MAIN_CJS, "utf8") },
    { name: "Build_AvaFlow_EXE.bat", data: Buffer.from(BUILD_EXE_BAT.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "Run_Now.bat", data: Buffer.from(RUN_NOW_BAT.replace(/\r?\n/g, "\r\n"), "utf8") },
    { name: "README_FA.txt", data: Buffer.from("\uFEFF" + README_FA.replace(/\r?\n/g, "\r\n"), "utf8") },
  ];
}
