import { memo, useEffect, useRef } from "react";
import type { ParticleKind } from "../data/themes";
import {
  drawBlossom,
  drawChristmasStar,
  drawCrescent,
  drawMapleLeaf,
  drawPomegranateSeed,
  drawSnowflake,
  drawSpringLeaf,
  drawWatermelonSlice,
} from "../utils/seasonalShapes";

interface SeasonalCanvasProps {
  kind: ParticleKind;
  colors: string[];
  intensity: number; // 0..100
  isDark: boolean;
  paused?: boolean;
  ecoMode?: boolean;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  rot: number;
  vRot: number;
  color: string;
  variant: number; // 0, 1, 2 for mixed authentic motifs per theme
}

export const SeasonalCanvas = memo(function SeasonalCanvas({
  kind,
  colors,
  intensity,
  isDark,
  paused = false,
  ecoMode = false,
}: SeasonalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ kind, colors, intensity, isDark, paused, ecoMode });
  propsRef.current = { kind, colors, intensity, isDark, paused, ecoMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (kind === "none" || intensity <= 0 || paused || ecoMode) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const maxCount =
      kind === "scan"
        ? 14
        : kind === "rain"
          ? 52
          : kind === "leaves" || kind === "blossom"
            ? 28
            : kind === "snow"
              ? 36
              : kind === "fireflies"
                ? 22
                : 34;

    const count = Math.max(10, Math.round((intensity / 100) * maxCount));
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const variant = i % 5;
      let r = 2.4 + Math.random() * 2.8;
      if (kind === "snow") r = variant === 0 ? 6.5 + Math.random() * 4.5 : 3.2 + Math.random() * 3.8;
      else if (kind === "christmas") r = variant === 0 ? 4.8 + Math.random() * 3.2 : 2.2 + Math.random() * 3.6;
      else if (kind === "blossom") r = 4.6 + Math.random() * 4.2;
      else if (kind === "leaves") r = 6.2 + Math.random() * 5.2;
      else if (kind === "yalda") r = variant === 0 ? 6.8 + Math.random() * 2.6 : 3.2 + Math.random() * 3.0;
      else if (kind === "bubbles") r = 3.2 + Math.random() * 6;
      else if (kind === "rain") r = 10 + Math.random() * 11;
      else if (kind === "embers") r = 1.6 + Math.random() * 2.8;
      else if (kind === "lanterns") r = variant === 0 ? 6.2 + Math.random() * 2.5 : 2 + Math.random() * 2.8;
      else if (kind === "fireflies") r = 2.2 + Math.random() * 2.4;

      const upward = kind === "embers" || kind === "motes" || kind === "bubbles" || kind === "lanterns";
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r,
        vx:
          kind === "rain"
            ? -1.6 - Math.random() * 0.8
            : kind === "blossom" || kind === "leaves"
              ? -0.35 + Math.random() * 0.7
              : (Math.random() - 0.5) * 0.42,
        vy:
          kind === "rain"
            ? 8.5 + Math.random() * 5.5
            : kind === "embers"
              ? -(1.0 + Math.random() * 1.45)
              : upward
                ? -(0.24 + Math.random() * 0.55)
                : kind === "aurora" || kind === "scan" || kind === "fireflies"
                  ? (Math.random() - 0.5) * 0.42
                  : 0.42 + Math.random() * 0.85,
        alpha: kind === "rain" ? 0.25 + Math.random() * 0.35 : 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * (kind === "leaves" ? 0.048 : kind === "snow" ? 0.022 : 0.028),
        color: colors[i % colors.length] || "#FFFFFF",
        variant,
      };
    });

    // Lightweight splash ripples for spring rain
    const ripples: { x: number; y: number; r: number; maxR: number; alpha: number }[] = [];

    let rafId = 0;
    let running = false;
    let lastTick = 0;
    let frame = 0;

    const tick = (now: number) => {
      if (!running || document.hidden || propsRef.current.paused || propsRef.current.ecoMode) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
      if (now - lastTick < 34) return;
      lastTick = now;
      frame += 1;

      const { kind: k, intensity: inten, isDark: dark } = propsRef.current;
      const t = frame * 0.034;
      const alphaScale = (inten / 100) * (dark ? 0.88 : 0.7);

      ctx.clearRect(0, 0, w, h);

      if (k === "scan") {
        const scanY = (t * 60) % h;
        const aBase = 0.02 * alphaScale;
        ctx.fillStyle = `rgba(74, 222, 128, ${aBase.toFixed(3)})`;
        ctx.fillRect(0, scanY - 30, w, 60);
        ctx.fillStyle = `rgba(74, 222, 128, ${(aBase * 1.8).toFixed(3)})`;
        ctx.fillRect(0, scanY - 14, w, 28);
        ctx.fillStyle = `rgba(74, 222, 128, ${(aBase * 3).toFixed(3)})`;
        ctx.fillRect(0, scanY - 3, w, 6);
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sway =
          k === "leaves"
            ? Math.sin(t + p.phase) * 0.85
            : k === "blossom"
              ? Math.sin(t * 1.1 + p.phase) * 0.62
              : k === "snow"
                ? Math.sin(t * 0.85 + p.phase) * 0.44
                : k === "embers"
                  ? Math.sin(t * 2.4 + p.phase) * 0.65
                  : k === "fireflies"
                    ? Math.sin(t * 0.9 + p.phase) * 0.75
                    : Math.sin(t + p.phase) * 0.16;

        p.x += p.vx + sway;
        p.y += p.vy + (k === "fireflies" ? Math.cos(t * 0.75 + p.phase) * 0.45 : 0);
        p.rot += p.vRot;

        if (p.y > h + 22) {
          if (k === "rain" && ripples.length < 10 && Math.random() < 0.35) {
            ripples.push({ x: p.x, y: h - 10 - Math.random() * 24, r: 2, maxR: 16 + Math.random() * 14, alpha: 0.45 });
          }
          p.y = -18;
          p.x = Math.random() * w;
        }
        if (p.y < -22) {
          p.y = h + 18;
          p.x = Math.random() * w;
        }
        if (p.x > w + 24) p.x = -18;
        if (p.x < -24) p.x = w + 18;

        const twinkle =
          k === "christmas" || k === "lanterns"
            ? 0.45 + 0.55 * Math.sin(t * 2.6 + p.phase)
            : k === "fireflies"
              ? 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + p.phase), 2)
              : k === "embers"
                ? 0.55 + 0.45 * Math.sin(t * 4.5 + p.phase)
                : 0.82 + 0.18 * Math.sin(t * 1.4 + p.phase);

        const a = p.alpha * twinkle * alphaScale;
        ctx.globalAlpha = a;

        if (k === "snow") {
          // Real 6-pointed crystalline dendritic snowflakes!
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          drawSnowflake(ctx, p.r, p.color, p.variant !== 4);
          ctx.restore();
        } else if (k === "christmas") {
          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.variant === 0 || p.variant === 3) {
            ctx.rotate(p.rot * 0.6);
            drawSnowflake(ctx, Math.max(4, p.r * 1.08), "#FFFFFF", true);
          } else if (p.variant === 1) {
            drawChristmasStar(ctx, p.r, "#FDE68A");
          } else {
            // Soft festive warm fairy bokeh dot
            ctx.fillStyle = p.color;
            ctx.globalAlpha = a * 0.28;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 0.78, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (k === "yalda") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (p.variant === 0) {
            drawWatermelonSlice(ctx, p.r);
          } else if (p.variant === 1 || p.variant === 2 || p.variant === 3) {
            drawPomegranateSeed(ctx, p.r * 0.9, p.color === "#10B981" ? "#E11D48" : p.color);
          } else {
            // Warm candle/Hafez sparkle
            ctx.fillStyle = "#FDE047";
            ctx.globalAlpha = a * 0.3;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 1.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (k === "blossom") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (p.variant === 3) {
            // Fresh sprouting green sabzeh leaf
            drawSpringLeaf(ctx, p.r * 0.95, "#4ADE80");
          } else {
            // Real 5-petal almond/cherry blossom (شکوفه)
            drawBlossom(ctx, p.r, p.color === "#86EFAC" ? "#FECDD3" : p.color);
          }
          ctx.restore();
        } else if (k === "leaves") {
          // Detailed 5-lobed veined maple leaf
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          drawMapleLeaf(ctx, p.r, p.color);
          ctx.restore();
        } else if (k === "rain") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.1;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.6, p.y + p.r);
          ctx.stroke();
        } else if (k === "embers") {
          // Soaring warm golden/vermilion fire sparks
          ctx.fillStyle = p.color;
          ctx.globalAlpha = a * 0.32;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = a;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, p.r * 0.72);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - sway * 2.4, p.y + p.r * 2.6);
          ctx.stroke();
        } else if (k === "lanterns") {
          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.variant === 0) {
            ctx.rotate(Math.sin(t + p.phase) * 0.14);
            drawCrescent(ctx, p.r, "#FCD34D");
          } else if (p.variant === 1) {
            drawChristmasStar(ctx, p.r * 0.9, "#FDE68A");
          } else {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = a * 0.25;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(0, 0, p.r * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (k === "fireflies") {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = a * 0.24;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = a * 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else if (k === "bubbles") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = a * 0.18;
          ctx.fill();
        } else if (k === "aurora") {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = a * 0.12;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = a * 0.24;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw gentle expanding splash ripples for spring rain
      if (k === "rain" && ripples.length > 0) {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 0.9;
          rp.alpha -= 0.02;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = rp.alpha * alphaScale;
          ctx.strokeStyle = "#BAE6FD";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
    };

    const startLoop = () => {
      if (running || document.hidden || propsRef.current.paused || propsRef.current.ecoMode) return;
      running = true;
      rafId = window.requestAnimationFrame(tick);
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
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.cancelAnimationFrame(rafId);
    };
  }, [kind, colors, intensity, paused, ecoMode]);

  if (kind === "none" || intensity <= 0 || ecoMode) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-10 pointer-events-none select-none"
    />
  );
});
