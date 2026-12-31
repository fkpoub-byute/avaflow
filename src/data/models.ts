import type { HardwareProfile, LocalModelSpec, LocalTtsModelSpec } from "../types/app";

export const LOCAL_MODEL_CATALOG: LocalModelSpec[] = [
  {
    id: "whisper-tiny",
    name: "Whisper Tiny",
    family: "whisper.cpp",
    sizeLabel: "75 MB",
    sizeBytesMB: 75,
    totalPackMB: 135,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "فوق‌العاده سریع",
    accuracyLabel: "مقدماتی",
    persianQuality: "متوسط",
    description: "بسیار سبک برای سیستم‌های قدیمی؛ مناسب جملات کوتاه انگلیسی و تست سریع.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    cliCommand: "whisper-cli -m ggml-tiny.bin -f audio.wav -t 4 -bs 1 -bo 1 -l auto",
    tier: "light",
  },
  {
    id: "whisper-base",
    name: "Whisper Base",
    family: "whisper.cpp",
    sizeLabel: "142 MB",
    sizeBytesMB: 142,
    totalPackMB: 205,
    minRamGB: 4,
    recommendedVramGB: 0,
    speedLabel: "بسیار سریع",
    accuracyLabel: "متعادل",
    persianQuality: "خوب",
    description: "تعادل عالی بین سرعت بالا و دقت مناسب روی لپ‌تاپ‌های بدون کارت گرافیک.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    cliCommand: "whisper-cli -m ggml-base.bin -f audio.wav -t 6 -bs 1 -bo 1 -l auto",
    tier: "light",
  },
  {
    id: "whisper-small",
    name: "Whisper Small",
    family: "whisper.cpp",
    sizeLabel: "466 MB",
    sizeBytesMB: 466,
    totalPackMB: 530,
    minRamGB: 6,
    recommendedVramGB: 2,
    speedLabel: "سریع",
    accuracyLabel: "خوب",
    persianQuality: "خوب",
    description: "دقت محسوس‌تر در تشخیص فارسی و انگلیسی ترکیبی برای کاربری روزمره.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    cliCommand: "whisper-cli -m ggml-small.bin -f audio.wav -t 8 -bs 1 -bo 1 -l auto",
    tier: "balanced",
  },
  {
    id: "whisper-medium",
    name: "Whisper Medium",
    family: "whisper.cpp",
    sizeLabel: "1.5 GB",
    sizeBytesMB: 1500,
    totalPackMB: 1570,
    minRamGB: 8,
    recommendedVramGB: 4,
    speedLabel: "متعادل",
    accuracyLabel: "بالا",
    persianQuality: "عالی",
    description: "دقت بسیار خوب در مکالمات فارسی، اصطلاحات تخصصی انگلیسی و اعداد.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    cliCommand: "whisper-cli -m ggml-medium.bin -f audio.wav -t 8 -bs 1 -bo 1 -l auto",
    tier: "pro",
  },
  {
    id: "whisper-large-v3-turbo",
    name: "Whisper Large v3 Turbo",
    family: "faster-whisper",
    sizeLabel: "1.6 GB",
    sizeBytesMB: 1620,
    totalPackMB: 1690,
    minRamGB: 10,
    recommendedVramGB: 4,
    speedLabel: "خیلی سریع (پیشنهادی)",
    accuracyLabel: "فوق‌العاده",
    persianQuality: "فوق‌العاده",
    description: "بهترین گزینه برای سرعت بالا همراه با دقت نزدیک به Large v3 روی فارسی و انگلیسی.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    cliCommand: "whisper-cli -m ggml-large-v3-turbo.bin -f audio.wav -t 8 -bs 1 -bo 1 -l auto",
    tier: "pro",
  },
  {
    id: "whisper-large-v3-fa",
    name: "Whisper Large v3",
    family: "persian-tuned",
    sizeLabel: "3.1 GB",
    sizeBytesMB: 3095,
    totalPackMB: 3165,
    minRamGB: 16,
    recommendedVramGB: 8,
    speedLabel: "متوسط (سنگین)",
    accuracyLabel: "بالاترین دقت",
    persianQuality: "فوق‌العاده",
    description: "بالاترین دقت برای فایل‌های طولانی و لهجه‌های دشوار (نیازمند سیستم قوی).",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    cliCommand: "whisper-cli -m ggml-large-v3.bin -f audio.wav -t 12 -bs 1 -bo 1 -l auto",
    tier: "ultra",
  },
];

export const LOCAL_TTS_MODEL_CATALOG: LocalTtsModelSpec[] = [
  {
    id: "piper-fa-amir",
    name: "Piper فارسی (Amir)",
    engine: "piper",
    languageLabel: "فارسی",
    voiceLabel: "مرد · شفاف",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 95,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "بسیار سریع",
    qualityLabel: "خوب",
    persianSupport: true,
    description: "مدل سبک و سریع آفلاین برای خواندن متون فارسی بدون نیاز به اینترنت.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "fa_IR-amir-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    configFileName: "fa_IR-amir-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
    cliCommand: "piper --model fa_IR-amir-medium.onnx --output_file out.wav",
    tier: "light",
  },
  {
    id: "piper-fa-gyro",
    name: "Piper فارسی (Gyro)",
    engine: "piper",
    languageLabel: "فارسی",
    voiceLabel: "مرد · طبیعی",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 95,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "بسیار سریع",
    qualityLabel: "عالی",
    persianSupport: true,
    description: "صدای گرم و روان فارسی مناسب خوانش مقاله و پاسخ‌های روزمره.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "fa_IR-gyro-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    configFileName: "fa_IR-gyro-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
    cliCommand: "piper --model fa_IR-gyro-medium.onnx --output_file out.wav",
    tier: "balanced",
  },
  {
    id: "piper-en-lessac",
    name: "Piper English (Lessac)",
    engine: "piper",
    languageLabel: "انگلیسی",
    voiceLabel: "زن · حرفه‌ای",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 95,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "بسیار سریع",
    qualityLabel: "عالی",
    persianSupport: false,
    description: "کیفیت طبیعی و بسیار سریع برای خواندن متون انگلیسی به‌صورت آفلاین.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "en_US-lessac-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    configFileName: "en_US-lessac-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    cliCommand: "piper --model en_US-lessac-medium.onnx --output_file out.wav",
    tier: "balanced",
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(1)} ${units[idx]}`;
}

export function recommendModelForHardware(input: {
  cpuCores: number;
  ramGB: number | null;
  gpuRenderer: string;
  hasWebGPU: boolean;
}): {
  modelId: string;
  tier: HardwareProfile["estimatedTier"];
  score: number;
  breakdown: string[];
  reason: string;
  isIntegratedGpu: boolean;
} {
  const gpuLower = String(input.gpuRenderer || "").toLowerCase();
  const isIntegrated =
    /intel.*(uhd|hd|iris)|radeon.*graphics|swiftshader|llvmpipe|mesa/i.test(gpuLower) &&
    !/rtx|gtx|rx\s?[4-9]\d{2,3}/i.test(gpuLower);
  const isDedicated = /nvidia|rtx|gtx|radeon\s+rx|arc\s+a/i.test(gpuLower);

  const cpuScore = Math.min(35, Math.round(input.cpuCores * 3));
  const ramVal = input.ramGB ?? 8;
  const ramScore = Math.min(35, Math.round(ramVal * 2.2));
  const gpuScore = isDedicated ? 25 : input.hasWebGPU ? 15 : 8;
  const score = Math.min(100, cpuScore + ramScore + gpuScore);

  const breakdown = [
    `پردازنده: ${input.cpuCores} هسته (+${cpuScore})`,
    `حافظه رم: ${input.ramGB ? `${input.ramGB} GB` : "تخمینی 8 GB"} (+${ramScore})`,
    `گرافیک: ${isDedicated ? "اختصاصی" : "یکپارچه/استاندارد"} (+${gpuScore})`,
  ];

  if (isDedicated && ramVal >= 16 && input.cpuCores >= 8) {
    return {
      modelId: "whisper-large-v3-turbo",
      tier: "ultra",
      score,
      breakdown,
      reason: "سیستم قدرتمند شناسایی شد؛ Large v3 Turbo بیشترین سرعت و دقت فارسی/انگلیسی را می‌دهد.",
      isIntegratedGpu: false,
    };
  }
  if (ramVal >= 10 && input.cpuCores >= 6) {
    return {
      modelId: "whisper-large-v3-turbo",
      tier: "pro",
      score,
      breakdown,
      reason: "بهترین تعادل بین سرعت و دقت عالی فارسی و انگلیسی ترکیبی روی سخت‌افزار شما.",
      isIntegratedGpu: isIntegrated,
    };
  }
  if (ramVal >= 6 && input.cpuCores >= 4) {
    return {
      modelId: "whisper-small",
      tier: "balanced",
      score,
      breakdown,
      reason: "مدل Small روی این سیستم بسیار روان و با دقت خوب اجرا می‌شود.",
      isIntegratedGpu: isIntegrated,
    };
  }
  return {
    modelId: "whisper-base",
    tier: "light",
    score,
    breakdown,
    reason: "برای بیشترین سرعت روی سخت‌افزار سبک، Whisper Base پیشنهاد می‌شود.",
    isIntegratedGpu: isIntegrated,
  };
}

export function recommendTtsModelForHardware(_hardware: {
  hardwareScore?: number;
  ramGB?: number | null;
  ramFreeGB?: number | null;
  vramMB?: number;
  diskFreeGB?: number | null;
  isIntegratedGpu?: boolean;
}): {
  modelId: string;
  reason: string;
} {
  return {
    modelId: "piper-fa-gyro",
    reason: "مدل سبک و روان فارسی برای خوانش سریع و آفلاین.",
  };
}
