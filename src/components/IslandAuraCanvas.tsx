import { useEffect, useRef } from "react";
import type { ParticleKind } from "../data/themes";
import {
  drawBlossom,
  drawChristmasStar,
  drawCrescent,
  drawMapleLeaf,
  drawPomegranateSeed,
  drawSnowflake,
  drawSpringLeaf,
} from "../utils/seasonalShapes";

interface IslandAuraCanvasProps {
  kind: ParticleKind;
  colors: string[];
  enabled: boolean;
  paused?: boolean;
  expanded?: boolean;
  ecoMode?: boolean;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  color: string;
  variant: number;
}

/**
 * Lightweight seasonal particle layer anchored directly to the Dynamic Island edges.
 * Uses authentic crystalline snowflakes, blossoms, maple leaves, pomegranate seeds, embers, etc.
 */
export function IslandAuraCanvas({
  kind,
  colors,
  enabled,
  paused = false,
  expanded = false,
  ecoMode = false,
}: IslandAuraCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ kind, colors, enabled, paused, expanded, ecoMode });
  propsRef.current = { kind, colors, enabled, paused, expanded, ecoMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled || kind === "none" || paused || ecoMode) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const drops: Drop[] = [];
    const maxDrops = kind === "christmas" || kind === "snow" || kind === "rain" ? 24 : 16;

    const spawn = (w: number, h: number, k: ParticleKind, cols: string[]): Drop => {
      const fromSides = Math.random() < 0.4;
      const x = fromSides
        ? Math.random() < 0.5
          ? 20 + Math.random() * 52
          : w - 72 + Math.random() * 52
        : 32 + Math.random() * Math.max(40, w - 64);

      const upward = k === "yalda" || k === "motes" || k === "bubbles" || k === "embers" || k === "lanterns";
      const y = upward ? h * 0.48 + Math.random() * 14 : 18 + Math.random() * 16;
      const variant = Math.floor(Math.random() * 4);

      return {
        x,
        y,
        vx:
          k === "rain"
            ? -0.9 - Math.random() * 0.5
            : k === "blossom" || k === "leaves"
              ? -0.42 + Math.random() * 0.84
              : (Math.random() - 0.5) * 0.52,
        vy:
          k === "rain"
            ? 3.8 + Math.random() * 2.2
            : k === "embers"
              ? -(0.72 + Math.random() * 0.85)
              : upward
                ? -(0.35 + Math.random() * 0.52)
                : k === "aurora" || k === "fireflies"
                  ? (Math.random() - 0.5) * 0.35
                  : 0.52 + Math.random() * 0.88,
        r:
          k === "leaves"
            ? 5.0 + Math.random() * 3.8
            : k === "blossom"
              ? 4.0 + Math.random() * 3.0
              : k === "snow"
                ? 3.8 + Math.random() * 3.6
                : k === "christmas"
                  ? 3.0 + Math.random() * 2.6
                  : k === "rain"
                    ? 7.5 + Math.random() * 6
                    : k === "yalda"
                      ? 2.8 + Math.random() * 2.4
                      : k === "bubbles"
                        ? 2.8 + Math.random() * 2.6
                        : 1.8 + Math.random() * 2.2,
        alpha: 0.55 + Math.random() * 0.45,
        life: 0,
        maxLife: k === "rain" ? 28 + Math.random() * 16 : 58 + Math.random() * 52,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * (k === "snow" ? 0.04 : 0.075),
        color: cols[Math.floor(Math.random() * cols.length)] || "#FFFFFF",
        variant,
      };
    };

    let rafId = 0;
    let running = false;
    let lastDraw = 0;
    let tickCount = 0;

    const loop = (now: number) => {
      if (
        !running ||
        !propsRef.current.enabled ||
        propsRef.current.kind === "none" ||
        document.hidden ||
        propsRef.current.paused ||
        propsRef.current.ecoMode
      ) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(loop);
      if (now - lastDraw < 36) return;
      lastDraw = now;
      tickCount += 1;

      const { kind: k, colors: cols, expanded: isExp } = propsRef.current;
      const w = isExp ? 900 : 356;
      const h = isExp ? 176 : 134;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(w * dpr);
      const th = Math.round(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (drops.length < maxDrops && tickCount % (k === "snow" || k === "christmas" || k === "rain" ? 3 : 5) === 0) {
        drops.push(spawn(w, h, k, cols));
      }

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life += 1;
        const sway =
          k === "leaves" || k === "blossom"
            ? Math.sin(tickCount * 0.09 + d.rot) * 0.55
            : k === "embers"
              ? Math.sin(tickCount * 0.2 + d.rot) * 0.45
              : Math.sin(tickCount * 0.08 + d.rot) * 0.25;
        d.x += d.vx + sway;
        d.y += d.vy;
        d.rot += d.vRot;

        const progress = d.life / d.maxLife;
        const fade = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
        if (d.life >= d.maxLife || d.y > h + 10 || d.y < -14) {
          drops.splice(i, 1);
          continue;
        }

        const fireflyPulse =
          k === "fireflies" ? 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(tickCount * 0.14 + d.rot), 2) : 1;
        ctx.globalAlpha = Math.max(0, d.alpha * fade * fireflyPulse);

        if (k === "snow") {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          drawSnowflake(ctx, d.r, d.color, true);
          ctx.restore();
        } else if (k === "christmas") {
          ctx.save();
          ctx.translate(d.x, d.y);
          if (d.variant === 0) {
            ctx.rotate(d.rot * 0.5);
            drawSnowflake(ctx, d.r * 1.1, "#FFFFFF", true);
          } else if (d.variant === 1) {
            drawChristmasStar(ctx, d.r, "#FDE68A");
          } else {
            ctx.fillStyle = d.color;
            ctx.beginPath();
            ctx.arc(0, 0, d.r * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (k === "yalda") {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          if (d.variant < 3) {
            drawPomegranateSeed(ctx, d.r, d.color === "#10B981" ? "#E11D48" : d.color);
          } else {
            ctx.fillStyle = "#FDE047";
            ctx.beginPath();
            ctx.arc(0, 0, d.r * 0.62, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (k === "blossom") {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          if (d.variant === 3) drawSpringLeaf(ctx, d.r * 0.9, "#4ADE80");
          else drawBlossom(ctx, d.r, d.color === "#86EFAC" ? "#FECDD3" : d.color);
          ctx.restore();
        } else if (k === "leaves") {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          drawMapleLeaf(ctx, d.r, d.color);
          ctx.restore();
        } else if (k === "rain") {
          ctx.strokeStyle = d.color;
          ctx.lineWidth = 1.05;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.vx * 1.4, d.y + d.r);
          ctx.stroke();
        } else if (k === "embers") {
          ctx.strokeStyle = d.color;
          ctx.lineWidth = Math.max(1.2, d.r * 0.65);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - sway * 2, d.y + d.r * 2.2);
          ctx.stroke();
        } else if (k === "lanterns") {
          ctx.save();
          ctx.translate(d.x, d.y);
          if (d.variant === 0) drawCrescent(ctx, d.r * 1.35, "#FCD34D");
          else drawChristmasStar(ctx, d.r * 0.9, "#FDE68A");
          ctx.restore();
        } else if (k === "fireflies") {
          ctx.fillStyle = d.color;
          ctx.globalAlpha *= 0.3;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = Math.max(0, d.alpha * fade * fireflyPulse);
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else if (k === "bubbles") {
          ctx.strokeStyle = d.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (k === "scan") {
          ctx.fillStyle = d.color;
          ctx.fillRect(d.x - d.r * 0.7, d.y - d.r * 0.7, d.r * 1.4, d.r * 1.4);
        } else if (k === "aurora") {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const startLoop = () => {
      if (running || document.hidden || !propsRef.current.enabled || propsRef.current.paused || propsRef.current.ecoMode) return;
      running = true;
      rafId = window.requestAnimationFrame(loop);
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
  }, [kind, colors, enabled, paused, ecoMode]);

  if (!enabled || kind === "none" || ecoMode) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none absolute left-1/2 -translate-x-1/2 -top-2 -z-10 ${
        expanded ? "w-[900px] max-w-[100vw] h-[176px]" : "w-[356px] h-[134px]"
      }`}
    />
  );
}
