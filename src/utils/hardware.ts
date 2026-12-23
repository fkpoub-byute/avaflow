import { recommendModelForHardware } from "../data/models";
import type {
  FreeEndpointCheck,
  HardwareProfile,
  LocalServerProbe,
} from "../types/app";

function detectGpuRenderer(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return "تشخیص داده نشد (بدون WebGL)";
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof renderer === "string" && renderer.trim()) {
        return renderer
          .replace(/^ANGLE\s*\(|\)$/g, "")
          .replace(/Direct3D11.*$/i, "")
          .trim()
          .slice(0, 95);
      }
    }
    return String(gl.getParameter(gl.RENDERER) || "کارت گرافیک استاندارد");
  } catch {
    return "تشخیص داده نشد";
  }
}

export function scanBrowserHardware(): HardwareProfile {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    gpu?: unknown;
    userAgentData?: { platform?: string };
  };
  const cpuCores =
    typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0
      ? nav.hardwareConcurrency
      : 4;
  const ramGB =
    typeof nav.deviceMemory === "number" && nav.deviceMemory > 0
      ? nav.deviceMemory
      : null;
  const gpuRenderer = detectGpuRenderer();
  const hasWebGPU = Boolean(nav.gpu);
  const platform = nav.userAgentData?.platform || nav.platform || "Desktop";

  const rec = recommendModelForHardware({
    cpuCores,
    ramGB,
    gpuRenderer,
    hasWebGPU,
  });

  return {
    cpuCores,
    ramGB,
    gpuRenderer,
    isIntegratedGpu: rec.isIntegratedGpu,
    hasWebGPU,
    platform,
    hardwareScore: rec.score,
    scoreBreakdown: rec.breakdown,
    estimatedTier: rec.tier,
    tierReason: rec.reason,
    recommendedModelId: rec.modelId,
    scannedAt: new Date().toLocaleTimeString("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };
}

export async function probeLocalServers(
  customUrl?: string,
): Promise<LocalServerProbe[]> {
  const targets: { url: string; label: string; probePath: string }[] = [
    { url: "http://127.0.0.1:8080", label: "whisper.cpp Server", probePath: "/" },
    { url: "http://127.0.0.1:8000", label: "Faster-Whisper / Speaches", probePath: "/v1/models" },
    { url: "http://127.0.0.1:11434", label: "Ollama / Local Runtime", probePath: "/api/tags" },
  ];

  if (customUrl && customUrl.trim().startsWith("http")) {
    const clean = customUrl.trim().replace(/\/+$/, "");
    if (!targets.some((t) => clean.startsWith(t.url))) {
      targets.unshift({ url: clean, label: "سرور سفارشی کاربر", probePath: "" });
    }
  }

  return Promise.all(
    targets.map(async (target): Promise<LocalServerProbe> => {
      const start = performance.now();
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 1400);
      try {
        await fetch(`${target.url}${target.probePath}`, {
          method: "GET",
          mode: "no-cors",
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);
        return {
          url: target.url,
          label: target.label,
          reachable: true,
          latencyMs: Math.round(performance.now() - start),
          detail: "در حال اجرا روی سیستم محلی",
        };
      } catch {
        window.clearTimeout(timeoutId);
        return {
          url: target.url,
          label: target.label,
          reachable: false,
          detail: "پاسخی دریافت نشد (سرور خاموش است)",
        };
      }
    }),
  );
}

/**
 * Checks real reachability of free/open online options and local browser speech.
 * Never fabricates "free keyless access" — clearly states whether a free account key is needed.
 */
export async function probeFreeOnlineEndpoints(
  cloudAvailable: boolean | null,
): Promise<FreeEndpointCheck[]> {
  const results: FreeEndpointCheck[] = [];

  // 1. Built-in cloud server default
  results.push({
    id: "cloud-default",
    label: "موتور ابری پیش‌فرض برنامه",
    endpoint: "/api/transcribe",
    model: "gemini-3.5-transcribe",
    preset: "cloud-default",
    needsKey: false,
    reachable: Boolean(cloudAvailable),
    note: cloudAvailable
      ? "بدون نیاز به وارد کردن کلید و آماده استفاده همین الان."
      : "در نسخه لوکال دسکتاپ غیرفعال است.",
  });

  // 2. Browser Web Speech (100% free & zero key)
  const win = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const hasWebSpeech = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  results.push({
    id: "browser-live",
    label: "دیکته زنده مرورگر (Web Speech)",
    endpoint: "browser://speech-recognition",
    model: "web-speech",
    preset: "browser-live",
    needsKey: false,
    reachable: hasWebSpeech,
    note: hasWebSpeech
      ? "کاملاً رایگان و بدون کلید، نیازمند اینترنت."
      : "در این مرورگر/نسخه پشتیبانی نمی‌شود.",
  });

  // 3. OpenRouter public free catalog check
  const orStart = performance.now();
  try {
    const controller = new AbortController();
    const t = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      method: "GET",
      signal: controller.signal,
    });
    window.clearTimeout(t);
    let freeCount = 0;
    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as {
        data?: { id?: string }[];
      };
      if (Array.isArray(json.data)) {
        freeCount = json.data.filter((m) => String(m.id || "").includes(":free")).length;
      }
    }
    results.push({
      id: "openrouter",
      label: "OpenRouter (مدل‌های رایگان :free)",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      model: "openai/gpt-4o-mini-audio-preview",
      preset: "openrouter",
      needsKey: true,
      reachable: res.ok,
      latencyMs: Math.round(performance.now() - orStart),
      freeModelsCount: freeCount,
      note: res.ok
        ? `در دسترس · ${freeCount} مدل رایگان (:free) شناسایی شد (نیازمند کلید رایگان OpenRouter).`
        : `پاسخ غیرمنتظره (${res.status})`,
    });
  } catch {
    results.push({
      id: "openrouter",
      label: "OpenRouter (مدل‌های رایگان :free)",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      model: "openai/gpt-4o-mini-audio-preview",
      preset: "openrouter",
      needsKey: true,
      reachable: false,
      note: "اتصال مستقیم برقرار نشد (احتمالاً محدودیت شبکه یا فیلتر).",
    });
  }

  // 4. Groq public reachability check
  const grStart = performance.now();
  try {
    const controller = new AbortController();
    const t = window.setTimeout(() => controller.abort(), 3000);
    await fetch("https://api.groq.com/openai/v1/models", {
      method: "GET",
      mode: "no-cors",
      signal: controller.signal,
    });
    window.clearTimeout(t);
    results.push({
      id: "groq",
      label: "Groq Whisper Turbo (سقف رایگان روزانه)",
      endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
      model: "whisper-large-v3-turbo",
      preset: "groq",
      needsKey: true,
      reachable: true,
      latencyMs: Math.round(performance.now() - grStart),
      note: "در دسترس · بسیار سریع با پلن رایگان (نیازمند کلید رایگان Groq).",
    });
  } catch {
    results.push({
      id: "groq",
      label: "Groq Whisper Turbo (سقف رایگان روزانه)",
      endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
      model: "whisper-large-v3-turbo",
      preset: "groq",
      needsKey: true,
      reachable: false,
      note: "اتصال مستقیم برقرار نشد.",
    });
  }

  // 5. HuggingFace reachability check
  const hfStart = performance.now();
  try {
    const controller = new AbortController();
    const t = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch("https://huggingface.co/api/models/openai/whisper-large-v3-turbo", {
      method: "GET",
      signal: controller.signal,
    });
    window.clearTimeout(t);
    results.push({
      id: "huggingface",
      label: "HuggingFace Inference (رایگان با توکن)",
      endpoint: "https://api-inference.huggingface.co/models/openai/whisper-large-v3-turbo",
      model: "openai/whisper-large-v3-turbo",
      preset: "huggingface",
      needsKey: true,
      reachable: res.ok,
      latencyMs: Math.round(performance.now() - hfStart),
      note: res.ok
        ? "در دسترس · مناسب مدل‌های متن‌باز با توکن رایگان HuggingFace."
        : `کد وضعیت: ${res.status}`,
    });
  } catch {
    results.push({
      id: "huggingface",
      label: "HuggingFace Inference (رایگان با توکن)",
      endpoint: "https://api-inference.huggingface.co/models/openai/whisper-large-v3-turbo",
      model: "openai/whisper-large-v3-turbo",
      preset: "huggingface",
      needsKey: true,
      reachable: false,
      note: "اتصال مستقیم برقرار نشد (می‌توانید در دانلود مدل از آینه استفاده کنید).",
    });
  }

  return results;
}
