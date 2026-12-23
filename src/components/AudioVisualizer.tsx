import { useEffect, useRef } from "react";
import { LED_PALETTES, type LedColorId } from "../types/app";

interface AudioVisualizerProps {
  mode: "recording" | "processing" | "idle";
  level: number;
  bins: number[];
  ledColor: LedColorId;
  width?: number;
  height?: number;
}

export function AudioVisualizer({
  mode,
  level,
  bins,
  ledColor,
  width = 112,
  height = 30,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ mode, level, bins, ledColor });
  propsRef.current = { mode, level, bins, ledColor };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(width * dpr);
    const th = Math.round(height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    let rafId = 0;
    let running = false;
    let lastDraw = 0;
    const start = performance.now();
    const smoothBars = new Float32Array(20);

    const draw = (now: number) => {
      if (!running || document.hidden) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(draw);
      if (now - lastDraw < 32) return; // crisp ~30 FPS, half CPU
      lastDraw = now;

      const t = (now - start) * 0.001;
      const { mode: m, level: lvl, bins: b, ledColor: cid } = propsRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const color = LED_PALETTES[cid].primary;
      const count = 20;
      const gap = width / count;
      const barW = Math.max(2, gap * 0.44);

      if (m === "processing") {
        ctx.fillStyle = color;
        for (let i = 0; i < count; i++) {
          const x = i * gap + gap / 2;
          const wave = (Math.sin(i * 0.42 - t * 5.2) + 1) * 0.5;
          const barH = 3 + wave * (height * 0.62);
          ctx.globalAlpha = 0.28 + wave * 0.72;
          ctx.beginPath();
          ctx.roundRect(x - barW / 2, (height - barH) / 2, barW, barH, barW / 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        for (let i = 0; i < count; i++) {
          const centerDist = Math.abs(i - (count - 1) / 2) / ((count - 1) / 2);
          const envelope = 1 - centerDist * 0.58;
          const srcIdx = b.length > 0 ? Math.min(b.length - 1, Math.floor((i / count) * b.length)) : 0;
          const raw =
            b.length > 0
              ? b[srcIdx] * envelope
              : lvl * envelope * (0.5 + 0.5 * Math.sin(t * 9 + i * 0.8));
          const idleRipple = m === "idle" ? 0.1 + 0.08 * Math.sin(t * 3 + i * 0.5) : 0.1;
          const target = Math.max(idleRipple, Math.min(1, raw * 1.15));
          smoothBars[i] += (target - smoothBars[i]) * 0.34;

          const barH = Math.max(3, smoothBars[i] * (height - 4));
          const x = i * gap + gap / 2;
          ctx.fillStyle = m === "recording" && smoothBars[i] > 0.72 ? "#FB7185" : color;
          ctx.globalAlpha = 0.35 + smoothBars[i] * 0.65;
          ctx.beginPath();
          ctx.roundRect(x - barW / 2, (height - barH) / 2, barW, barH, barW / 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    const startLoop = () => {
      if (running || document.hidden) return;
      running = true;
      rafId = window.requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      window.removeEventListener("visibilitychange", onVisibility);
      window.cancelAnimationFrame(rafId);
    };
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      aria-label="نمودار موج صوتی"
      className="shrink-0"
    />
  );
}
