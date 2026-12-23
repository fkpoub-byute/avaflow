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
    speedLabel: "فوق‌سریع (۱۰×)",
    accuracyLabel: "پایه",
    persianQuality: "متوسط",
    description: "سبک‌ترین مدل برای سیستم‌های ضعیف، رم پایین و لپ‌تاپ‌های بدون کارت گرافیک مجزا.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    cliCommand: "whisper-cli -m ggml-tiny.bin -l fa -f audio.wav",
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
    speedLabel: "خیلی سریع (۷×)",
    accuracyLabel: "خوب",
    persianQuality: "خوب",
    description: "تعادل عالی برای سیستم‌های اداری و CPU محور با گرافیک داخلی (Intel UHD/Iris) و رم ۴ تا ۸ گیگ.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    cliCommand: "whisper-cli -m ggml-base.bin -l fa -f audio.wav",
    tier: "light",
  },
  {
    id: "whisper-small",
    name: "Whisper Small",
    family: "faster-whisper",
    sizeLabel: "466 MB",
    sizeBytesMB: 466,
    totalPackMB: 530,
    minRamGB: 8,
    recommendedVramGB: 2,
    speedLabel: "سریع (۴×)",
    accuracyLabel: "بسیار خوب",
    persianQuality: "خوب",
    description: "بهترین انتخاب متعادل برای لپ‌تاپ‌های ۸ تا ۱۲ گیگ رم با CPU چند‌هسته‌ای یا گرافیک سبک.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    cliCommand: "whisper-cli -m ggml-small.bin -l fa -f audio.wav",
    tier: "balanced",
  },
  {
    id: "whisper-medium",
    name: "Whisper Medium",
    family: "faster-whisper",
    sizeLabel: "1.5 GB",
    sizeBytesMB: 1500,
    totalPackMB: 1565,
    minRamGB: 12,
    recommendedVramGB: 4,
    speedLabel: "متعادل (۲×)",
    accuracyLabel: "عالی",
    persianQuality: "عالی",
    description: "دقت بالا روی فارسی محاوره‌ای و نویز پس‌زمینه؛ نیازمند رم آزاد خوب یا کارت گرافیک مجزا ۴ گیگ+.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin",
    cliCommand: "whisper-cli -m ggml-medium.bin -l fa -f audio.wav",
    tier: "pro",
  },
  {
    id: "whisper-large-v3-turbo",
    name: "Whisper Large v3 Turbo",
    family: "faster-whisper",
    sizeLabel: "1.6 GB",
    sizeBytesMB: 1620,
    totalPackMB: 1690,
    minRamGB: 16,
    recommendedVramGB: 6,
    speedLabel: "سریع روی GPU (۵×)",
    accuracyLabel: "حرفه‌ای",
    persianQuality: "فوق‌العاده",
    description: "بهترین انتخاب برای کارت‌های RTX / GTX 6GB+ یا رم ۱۶ گیگ+ و CPU قوی.",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin",
    cliCommand: "whisper-cli -m ggml-large-v3-turbo.bin -l fa -f audio.wav",
    tier: "ultra",
  },
  {
    id: "whisper-large-v3-fa",
    name: "Whisper Large v3 (کامل)",
    family: "persian-tuned",
    sizeLabel: "3.1 GB",
    sizeBytesMB: 3100,
    totalPackMB: 3170,
    minRamGB: 24,
    recommendedVramGB: 10,
    speedLabel: "دقیق‌محور (۱×)",
    accuracyLabel: "حداکثری",
    persianQuality: "فوق‌العاده",
    description: "بالاترین دقت ممکن در زبان فارسی و لهجه‌ها، مخصوص سیستم‌های ایستگاه کاری با VRAM بالا (۱۰ گیگ+).",
    hfRepo: "ggerganov/whisper.cpp",
    downloadUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    mirrorUrl: "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin",
    cliCommand: "whisper-cli -m ggml-large-v3.bin -l fa -f audio.wav",
    tier: "ultra",
  },
];

export function isIntegratedGpuName(gpuName: string): boolean {
  const g = gpuName.toLowerCase();
  if (/rtx|gtx|quadro|tesla|l40|a100|h100|rx\s*(5[567]\d{2}|6\d{3}|7\d{3}|9\d{3})|arc\s*a\d/.test(g)) {
    return false;
  }
  return /intel.*(uhd|hd graphics|iris|xe)|radeon\(tm\)\s*graphics|vega\s*[3678]|microsoft basic|swiftshader|llvmpipe|mesa/.test(g);
}

/**
 * Weighted hardware profiler that avoids over-recommending heavy models
 * on integrated-GPU laptops or systems with limited free RAM / disk space.
 */
export function recommendModelForHardware(
  profile: Pick<
    HardwareProfile,
    "cpuCores" | "ramGB" | "ramFreeGB" | "vramMB" | "diskFreeGB" | "gpuRenderer" | "hasWebGPU"
  >,
): {
  tier: "light" | "balanced" | "pro" | "ultra";
  modelId: string;
  score: number;
  isIntegratedGpu: boolean;
  breakdown: string[];
  reason: string;
} {
  const gpu = (profile.gpuRenderer || "").toLowerCase();
  const integrated = isIntegratedGpuName(gpu);
  const ram = profile.ramGB ?? null;
  const freeRam = profile.ramFreeGB ?? null;
  const vramGB = profile.vramMB && profile.vramMB > 0 ? profile.vramMB / 1024 : 0;
  const diskFree = profile.diskFreeGB ?? null;

  let score = 0;
  const breakdown: string[] = [];

  // CPU scoring (max 25)
  if (profile.cpuCores >= 16) {
    score += 25;
    breakdown.push(`CPU قوی (${profile.cpuCores} هسته): +25`);
  } else if (profile.cpuCores >= 12) {
    score += 20;
    breakdown.push(`CPU خوب (${profile.cpuCores} هسته): +20`);
  } else if (profile.cpuCores >= 8) {
    score += 14;
    breakdown.push(`CPU متعادل (${profile.cpuCores} هسته): +14`);
  } else if (profile.cpuCores >= 6) {
    score += 10;
    breakdown.push(`CPU معمولی (${profile.cpuCores} هسته): +10`);
  } else {
    score += 5;
    breakdown.push(`CPU سبک (${profile.cpuCores} هسته): +5`);
  }

  // RAM scoring (max 30) — browser deviceMemory caps at 8GB, so be honest!
  const estimatedRam = ram ?? (profile.cpuCores >= 12 ? 12 : profile.cpuCores >= 8 ? 8 : 6);
  if (estimatedRam >= 24) {
    score += 30;
    breakdown.push(`رم بالا (${estimatedRam}GB): +30`);
  } else if (estimatedRam >= 16) {
    score += 24;
    breakdown.push(`رم خوب (${estimatedRam}GB): +24`);
  } else if (estimatedRam >= 12) {
    score += 18;
    breakdown.push(`رم متوسط (${estimatedRam}GB): +18`);
  } else if (estimatedRam >= 8) {
    score += 12;
    breakdown.push(`رم استاندارد (${ram ? `${ram}GB` : "تخمین ~8GB در مرورگر"}): +12`);
  } else {
    score += 5;
    breakdown.push(`رم محدود (${estimatedRam}GB): +5`);
  }

  // GPU / VRAM scoring (max 45)
  const hasStrongNvidia = /rtx\s*(30|40|50|a\d{3,4})|quadro|l40|a100|h100/.test(gpu);
  const hasMidDiscrete = /rtx\s*20|gtx\s*(16|10[78])|rx\s*(6[6789]|7\d{3}|9\d{3})|arc\s*a[57]/.test(gpu);
  const hasAppleSilicon = /apple m(1|2|3|4)/.test(gpu);

  if (vramGB >= 9.5 || (hasStrongNvidia && vramGB >= 7.5)) {
    score += 45;
    breakdown.push(`GPU حرفه‌ای (${vramGB.toFixed(1)}GB VRAM): +45`);
  } else if (vramGB >= 5.5 || hasStrongNvidia) {
    score += 35;
    breakdown.push(`GPU مجزای قوی (${vramGB > 0 ? `${vramGB.toFixed(1)}GB VRAM` : "RTX"}): +35`);
  } else if (hasAppleSilicon) {
    score += 30;
    breakdown.push(`حافظه یکپارچه Apple Silicon: +30`);
  } else if (vramGB >= 3.5 || hasMidDiscrete) {
    score += 22;
    breakdown.push(`GPU مجزای متوسط (${vramGB > 0 ? `${vramGB.toFixed(1)}GB VRAM` : "Discrete"}): +22`);
  } else if (!integrated && profile.gpuRenderer && !/تشخیص داده نشد/.test(gpu)) {
    score += 12;
    breakdown.push(`گرافیک مجزای سبک: +12`);
  } else {
    score += 4;
    breakdown.push(`گرافیک داخلی / CPU محور: +4`);
  }

  // Penalize low free RAM
  if (freeRam !== null && freeRam < 3) {
    score = Math.max(0, score - 12);
    breakdown.push(`رم آزاد کم (${freeRam.toFixed(1)}GB): -12`);
  }

  let tier: "light" | "balanced" | "pro" | "ultra" = "light";
  let modelId = "whisper-base";
  let reason = "";

  if (score >= 82 && (vramGB >= 9.5 || estimatedRam >= 24)) {
    tier = "ultra";
    modelId = "whisper-large-v3-fa";
    reason = `امتیاز سخت‌افزار ${score}/100: کارت گرافیک و رم بسیار قدرتمند است؛ حتی Large v3 کامل روان اجرا می‌شود.`;
  } else if (score >= 66 && (!integrated || estimatedRam >= 16)) {
    tier = "ultra";
    modelId = "whisper-large-v3-turbo";
    reason = `امتیاز سخت‌افزار ${score}/100: بهترین انتخاب شما Large v3 Turbo است (دقت فارسی عالی و سرعت بالا).`;
  } else if (score >= 48 && estimatedRam >= 12) {
    tier = "pro";
    modelId = "whisper-medium";
    reason = `امتیاز سخت‌افزار ${score}/100: مدل Medium بدون فشار زیاد به سیستم دقت فارسی عالی می‌دهد.`;
  } else if (score >= 30 && estimatedRam >= 6) {
    tier = "balanced";
    modelId = "whisper-small";
    reason = `امتیاز سخت‌افزار ${score}/100: به‌دلیل گرافیک داخلی یا رم متوسط، مدل Small بهترین تعادل سرعت و دقت است.`;
  } else if (estimatedRam >= 4) {
    tier = "light";
    modelId = "whisper-base";
    reason = `امتیاز سخت‌افزار ${score}/100: برای اینکه سیستم کند نشود، مدل سبک Base پیشنهاد می‌شود.`;
  } else {
    tier = "light";
    modelId = "whisper-tiny";
    reason = `امتیاز سخت‌افزار ${score}/100: منابع سیستم محدود است؛ مدل فوق‌سبک Tiny سریع‌ترین پاسخ را می‌دهد.`;
  }

  // Respect disk free space if known
  if (diskFree !== null) {
    const chosen = LOCAL_MODEL_CATALOG.find((m) => m.id === modelId);
    if (chosen && diskFree < (chosen.totalPackMB / 1024) + 1.5) {
      const fitting = [...LOCAL_MODEL_CATALOG]
        .reverse()
        .find((m) => diskFree >= (m.totalPackMB / 1024) + 0.5);
      if (fitting) {
        modelId = fitting.id;
        reason += ` (به‌دلیل فضای آزاد دیسک ${diskFree.toFixed(1)}GB، به ${fitting.name} محدود شد.)`;
        breakdown.push(`محدودیت فضای دیسک (${diskFree.toFixed(1)}GB)`);
      }
    }
  }

  if (ram === null) {
    reason += " (برای تشخیص دقیق رم و VRAM از نسخه دسکتاپ .EXE استفاده کنید.)";
  }

  return { tier, modelId, score, isIntegratedGpu: integrated, breakdown, reason };
}

export const LOCAL_TTS_MODEL_CATALOG: LocalTtsModelSpec[] = [
  {
    id: "piper-fa-amir",
    name: "Piper فارسی — امیر (Medium)",
    engine: "piper",
    languageLabel: "فارسی (fa-IR)",
    voiceLabel: "صدای مرد طبیعی",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 88,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "فوق‌سریع (روی CPU)",
    qualityLabel: "عالی",
    persianSupport: true,
    description: "بهترین و سریع‌ترین صدای فارسی کاملاً آفلاین (ONNX) برای لپ‌تاپ‌ها و سیستم‌های اداری بدون کارت گرافیک مجزا.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "fa_IR-amir-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx",
    configFileName: "fa_IR-amir-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx.json",
    cliCommand: "echo سلام | piper --model fa_IR-amir-medium.onnx --output_file out.wav",
    tier: "light",
  },
  {
    id: "piper-fa-ganji",
    name: "Piper فارسی — گنجی (Medium)",
    engine: "piper",
    languageLabel: "فارسی (fa-IR)",
    voiceLabel: "صدای رسا و رسمی",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 88,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "فوق‌سریع (روی CPU)",
    qualityLabel: "خوب",
    persianSupport: true,
    description: "لحن شفاف و خوانا برای کتاب‌خوانی و متن‌های خبری فارسی؛ بسیار سبک و کم‌مصرف.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "fa_IR-ganji-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx",
    configFileName: "fa_IR-ganji-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/ganji/medium/fa_IR-ganji-medium.onnx.json",
    cliCommand: "echo سلام | piper --model fa_IR-ganji-medium.onnx --output_file out.wav",
    tier: "light",
  },
  {
    id: "piper-fa-gyro",
    name: "Piper فارسی — جایرو (Medium)",
    engine: "piper",
    languageLabel: "فارسی (fa-IR)",
    voiceLabel: "صدای گرم و گویا",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 88,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "فوق‌سریع (روی CPU)",
    qualityLabel: "عالی",
    persianSupport: true,
    description: "مدل محبوب و پرکاربرد برای خواندن متن‌های فارسی محاوره‌ای و طولانی با مصرف رم ناچیز.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "fa_IR-gyro-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx",
    configFileName: "fa_IR-gyro-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx.json",
    cliCommand: "echo سلام | piper --model fa_IR-gyro-medium.onnx --output_file out.wav",
    tier: "light",
  },
  {
    id: "piper-en-lessac",
    name: "Piper انگلیسی — Lessac (Medium)",
    engine: "piper",
    languageLabel: "انگلیسی (en-US)",
    voiceLabel: "صدای زن طبیعی",
    sizeLabel: "63 MB",
    sizeBytesMB: 63,
    totalPackMB: 88,
    minRamGB: 2,
    recommendedVramGB: 0,
    speedLabel: "فوق‌سریع (روی CPU)",
    qualityLabel: "استودیویی",
    persianSupport: false,
    description: "کیفیت بسیار طبیعی برای متون انگلیسی با سرعت آنی و بدون نیاز به GPU.",
    hfRepo: "rhasspy/piper-voices",
    fileName: "en_US-lessac-medium.onnx",
    downloadUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    mirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx",
    configFileName: "en_US-lessac-medium.onnx.json",
    configUrl: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    configMirrorUrl: "https://hf-mirror.com/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json",
    cliCommand: "echo Hello | piper --model en_US-lessac-medium.onnx --output_file out.wav",
    tier: "light",
  },
  {
    id: "mms-tts-fas",
    name: "Meta MMS-TTS (فارسی)",
    engine: "mms-tts",
    languageLabel: "فارسی (fas)",
    voiceLabel: "مدل رسمی متا",
    sizeLabel: "145 MB",
    sizeBytesMB: 145,
    totalPackMB: 175,
    minRamGB: 4,
    recommendedVramGB: 0,
    speedLabel: "سریع (CPU/GPU)",
    qualityLabel: "عالی",
    persianSupport: true,
    description: "مدل متن‌باز Meta برای زبان فارسی با تلفظ دقیق و پایدار روی سیستم‌های رم ۴ گیگ+.",
    hfRepo: "facebook/mms-tts-fas",
    fileName: "mms-tts-fas.safetensors",
    downloadUrl: "https://huggingface.co/facebook/mms-tts-fas/resolve/main/model.safetensors",
    mirrorUrl: "https://hf-mirror.com/facebook/mms-tts-fas/resolve/main/model.safetensors",
    configFileName: "mms-tts-fas-config.json",
    configUrl: "https://huggingface.co/facebook/mms-tts-fas/resolve/main/config.json",
    configMirrorUrl: "https://hf-mirror.com/facebook/mms-tts-fas/resolve/main/config.json",
    cliCommand: "python -m transformers_tts --model facebook/mms-tts-fas",
    tier: "balanced",
  },
  {
    id: "kokoro-82m",
    name: "Kokoro 82M (چندزبانه)",
    engine: "kokoro",
    languageLabel: "چندزبانه (EN/FR/JA/...)",
    voiceLabel: "استودیویی و طبیعی",
    sizeLabel: "330 MB",
    sizeBytesMB: 330,
    totalPackMB: 390,
    minRamGB: 8,
    recommendedVramGB: 2,
    speedLabel: "خیلی سریع (GPU/CPU)",
    qualityLabel: "استودیویی",
    persianSupport: false,
    description: "یکی از طبیعی‌ترین مدل‌های سبک متن به صوت جهان با حجم کم و کیفیت پادکستی.",
    hfRepo: "hexgrad/Kokoro-82M",
    fileName: "kokoro-v1_0.pth",
    downloadUrl: "https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/kokoro-v1_0.pth",
    mirrorUrl: "https://hf-mirror.com/hexgrad/Kokoro-82M/resolve/main/kokoro-v1_0.pth",
    configFileName: "kokoro-config.json",
    configUrl: "https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/config.json",
    configMirrorUrl: "https://hf-mirror.com/hexgrad/Kokoro-82M/resolve/main/config.json",
    cliCommand: "kokoro-tts --model kokoro-v1_0.pth --text 'Hello world'",
    tier: "pro",
  },
  {
    id: "coqui-xtts-v2",
    name: "Coqui XTTS-v2 (شبیه‌سازی صدا)",
    engine: "xtts",
    languageLabel: "۱۷ زبان (AR/EN/TR/DE/...)",
    voiceLabel: "کلون صدا و احساس‌دار",
    sizeLabel: "1.87 GB",
    sizeBytesMB: 1870,
    totalPackMB: 2150,
    minRamGB: 16,
    recommendedVramGB: 6,
    speedLabel: "نیازمند GPU قوی",
    qualityLabel: "استودیویی",
    persianSupport: false,
    description: "مدل حرفه‌ای کلون صدا با کیفیت استودیویی و احساسات بالا؛ مخصوص سیستم‌های دارای RTX 6GB+ و رم ۱۶ گیگ+.",
    hfRepo: "coqui/XTTS-v2",
    fileName: "xtts_v2_model.pth",
    downloadUrl: "https://huggingface.co/coqui/XTTS-v2/resolve/main/model.pth",
    mirrorUrl: "https://hf-mirror.com/coqui/XTTS-v2/resolve/main/model.pth",
    configFileName: "xtts_v2_config.json",
    configUrl: "https://huggingface.co/coqui/XTTS-v2/resolve/main/config.json",
    configMirrorUrl: "https://hf-mirror.com/coqui/XTTS-v2/resolve/main/config.json",
    cliCommand: "tts --model_name tts_models/multilingual/multi-dataset/xtts_v2 --text 'Hello'",
    tier: "ultra",
  },
];

export function recommendTtsModelForHardware(
  profile: Pick<
    HardwareProfile,
    "hardwareScore" | "ramGB" | "ramFreeGB" | "vramMB" | "diskFreeGB" | "isIntegratedGpu"
  >,
): { modelId: string; reason: string } {
  const score = profile.hardwareScore ?? 30;
  const ram = profile.ramGB ?? 8;
  const vramGB = profile.vramMB && profile.vramMB > 0 ? profile.vramMB / 1024 : 0;
  const diskFree = profile.diskFreeGB ?? null;
  const integrated = Boolean(profile.isIntegratedGpu);

  let modelId = "piper-fa-amir";
  let reason =
    "برای اجرای سریع و بدون فشار روی پردازنده و پشتیبانی عالی از زبان فارسی، Piper فارسی (امیر) بهترین پیشنهاد است.";

  if (score >= 70 && vramGB >= 5.5 && ram >= 16 && !integrated) {
    modelId = "coqui-xtts-v2";
    reason = `امتیاز سخت‌افزار ${score}/100 و VRAM بالا (${vramGB.toFixed(1)}GB): حتی مدل حرفه‌ای کلون صدای XTTS-v2 روان اجرا می‌شود (و برای فارسی، Piper امیر یا MMS-TTS فارسی را هم کنار آن داشته باشید).`;
  } else if (score >= 48 && ram >= 8) {
    modelId = "mms-tts-fas";
    reason = `امتیاز سخت‌افزار ${score}/100: مدل Meta MMS-TTS فارسی دقت تلفظ و کیفیت بسیار خوبی روی سیستم شما ارائه می‌دهد (و برای انگلیسی می‌توانید Kokoro 82M را هم نصب کنید).`;
  } else {
    modelId = "piper-fa-amir";
    reason = `امتیاز سخت‌افزار ${score}/100: مدل فوق‌سبک Piper فارسی — امیر (فقط ۶۳ مگابایت) بدون کند کردن سیستم و با سرعت آنی اجرا می‌شود.`;
  }

  if (diskFree !== null && diskFree > 0) {
    const chosen = LOCAL_TTS_MODEL_CATALOG.find((m) => m.id === modelId);
    if (chosen && diskFree < chosen.totalPackMB / 1024 + 0.8) {
      modelId = "piper-fa-amir";
      reason += ` (به‌دلیل فضای آزاد دیسک ${diskFree.toFixed(1)}GB، به Piper سبک محدود شد.)`;
    }
  }

  return { modelId, reason };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 100 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}
