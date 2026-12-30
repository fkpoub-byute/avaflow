import { memo, useEffect, useRef } from "react";
import {
  LED_PALETTES,
  type DotShape,
  type EyeStyle,
  type FaceEmotion,
  type LedColorId,
  type MatrixDensity,
} from "../types/app";

interface DotMatrixFaceProps {
  emotion: FaceEmotion;
  eyeStyle: EyeStyle;
  dotShape?: DotShape;
  ledColor: LedColorId;
  density: MatrixDensity;
  blushEnabled?: boolean;
  blushColor?: string;
  glowIntensity?: number; // 0..100
  audioLevel?: number; // 0..1
  frequencyBins?: number[];
  followCursor?: boolean;
  ecoMode?: boolean;
  width?: number;
  height?: number;
  paused?: boolean;
  inkColor?: string;
  isLightSurface?: boolean;
  onClick?: () => void;
  className?: string;
}

const GRID_CONFIG: Record<MatrixDensity, { cols: number; rows: number; radiusRatio: number }> = {
  bold: { cols: 23, rows: 9, radiusRatio: 0.42 },
  classic: { cols: 27, rows: 11, radiusRatio: 0.37 },
  fine: { cols: 33, rows: 13, radiusRatio: 0.35 },
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

const hexCache = new Map<string, [number, number, number]>();
function hexToRgb(hex: string): [number, number, number] {
  const cached = hexCache.get(hex);
  if (cached) return cached;
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  const rgb: [number, number, number] = [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  hexCache.set(hex, rgb);
  return rgb;
}

function addDotSubpath(
  ctx: CanvasRenderingContext2D,
  shape: DotShape,
  x: number,
  y: number,
  r: number,
) {
  if (shape === "squircle") {
    const s = r * 1.88;
    const rad = s * 0.34;
    ctx.roundRect(x - s / 2, y - s / 2, s, s, rad);
  } else if (shape === "diamond") {
    const s = r * 1.24;
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
  } else {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

function drawDot(
  ctx: CanvasRenderingContext2D,
  shape: DotShape,
  x: number,
  y: number,
  r: number,
) {
  ctx.beginPath();
  addDotSubpath(ctx, shape, x, y, r);
  ctx.fill();
}

export const DotMatrixFace = memo(function DotMatrixFace({
  emotion,
  eyeStyle,
  dotShape = "circle",
  ledColor,
  density,
  blushEnabled = true,
  blushColor = "#FB7185",
  glowIntensity = 72,
  audioLevel = 0,
  frequencyBins,
  followCursor = true,
  ecoMode = false,
  width = 148,
  height = 44,
  paused = false,
  inkColor,
  isLightSurface = false,
  onClick,
  className = "",
}: DotMatrixFaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    emotion,
    eyeStyle,
    dotShape,
    ledColor,
    density,
    blushEnabled,
    blushColor,
    glowIntensity,
    audioLevel,
    frequencyBins,
    followCursor,
    ecoMode,
    paused,
    inkColor,
    isLightSurface,
  });

  stateRef.current = {
    emotion,
    eyeStyle,
    dotShape,
    ledColor,
    density,
    blushEnabled,
    blushColor,
    glowIntensity,
    audioLevel,
    frequencyBins,
    followCursor,
    ecoMode,
    paused,
    inkColor,
    isLightSurface,
  };

  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const blinkRef = useRef({
    amount: 0,
    nextBlinkAt: performance.now() + 2400,
    closing: false,
    doubleBlink: false,
  });
  const brightnessGridRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const blushGridRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const activeXRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const activeYRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const activeValRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const blushXRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const blushYRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const blushValRef = useRef<Float32Array>(new Float32Array(33 * 13));
  const canvasRectRef = useRef<{ cx: number; cy: number; vw: number; vh: number; ts: number }>({
    cx: 0,
    cy: 0,
    vw: 1280,
    vh: 720,
    ts: 0,
  });

  // Only attach cursor listener when gaze tracking is actually enabled and not in eco/paused mode
  useEffect(() => {
    if (!followCursor || ecoMode || paused) {
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
      return;
    }
    const bridge = typeof window !== "undefined" ? window.avaflowDesktop : undefined;
    if (bridge?.isDesktop && bridge.onCursorGaze) {
      // Full-screen desktop gaze stream from native Win32 cursor position (works anywhere on screen!)
      const offGaze = bridge.onCursorGaze((gaze) => {
        if (!gaze) return;
        const gx = Number(gaze.x);
        const gy = Number(gaze.y);
        if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
        pointerRef.current.targetX = Math.max(-1, Math.min(1, gx));
        pointerRef.current.targetY = Math.max(-1, Math.min(1, gy));
      });
      return () => {
        offGaze?.();
      };
    }

    const invalidateRect = () => {
      canvasRectRef.current.ts = 0;
    };
    let lastSample = 0;
    const handleMove = (e: PointerEvent | MouseEvent) => {
      const now = performance.now();
      if (now - lastSample < 32) return; // cap to ~30Hz sampling for low CPU
      lastSample = now;
      const cache = canvasRectRef.current;
      if (now - cache.ts > 600 || cache.ts === 0) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        cache.cx = rect.left + rect.width / 2;
        cache.cy = rect.top + rect.height / 2;
        cache.vw = Math.max(window.innerWidth * 0.28, 180);
        cache.vh = Math.max(window.innerHeight * 0.28, 160);
        cache.ts = now;
      }
      const dx = (e.clientX - cache.cx) / cache.vw;
      const dy = (e.clientY - cache.cy) / cache.vh;
      pointerRef.current.targetX = Math.max(-1, Math.min(1, dx));
      pointerRef.current.targetY = Math.max(-1, Math.min(1, dy));
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("resize", invalidateRect, { passive: true });
    window.addEventListener("scroll", invalidateRect, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("resize", invalidateRect);
      window.removeEventListener("scroll", invalidateRect);
    };
  }, [followCursor, ecoMode, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Zero CPU wakeups when tucked/hidden
    if (paused) return;

    let rafId = 0;
    let running = false;
    let lastDrawAt = 0;
    const startTime = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const draw = (now: number) => {
      if (!running || document.hidden || stateRef.current.paused) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(draw);

      const {
        emotion: emo,
        eyeStyle: style,
        dotShape: shape,
        ledColor: colorId,
        density: dens,
        blushEnabled: showBlush,
        blushColor: blushHex,
        glowIntensity: glowPct,
        audioLevel: lvl,
        frequencyBins: bins,
        followCursor: gaze,
        ecoMode: eco,
        inkColor: surfaceInk,
        isLightSurface: lightBg,
      } = stateRef.current;

      const isActiveEmo =
        emo === "listening" ||
        emo === "thinking" ||
        emo === "speaking" ||
        emo === "excited" ||
        emo === "laugh" ||
        emo === "love" ||
        emo === "starry" ||
        emo === "silly" ||
        emo === "proud" ||
        emo === "pout" ||
        emo === "error" ||
        emo === "music" ||
        emo === "offline" ||
        emo === "online";

      const gazeMoving =
        Math.abs(pointerRef.current.targetX - pointerRef.current.x) > 0.025 ||
        Math.abs(pointerRef.current.targetY - pointerRef.current.y) > 0.025;
      const minInterval = eco
        ? isActiveEmo
          ? 42
          : 90
        : isActiveEmo || gazeMoving
          ? 28
          : emo === "sleepy"
            ? 110
            : 52;
      if (now - lastDrawAt < minInterval) return;
      lastDrawAt = now;

      const t = (now - startTime) * 0.001;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const { cols, rows, radiusRatio } = GRID_CONFIG[dens];
      const step = Math.min(width / (cols + 0.5), height / (rows + 0.5));
      const gridW = step * (cols - 1);
      const gridH = step * (rows - 1);
      const offsetX = (width - gridW) / 2;
      const offsetY = (height - gridH) / 2;
      const dotR = step * radiusRatio;

      // Smooth, snappy cursor gaze tracking
      const p = pointerRef.current;
      const gazeActive =
        gaze &&
        !eco &&
        (emo === "idle" ||
          emo === "curious" ||
          emo === "happy" ||
          emo === "listening" ||
          emo === "surprised" ||
          emo === "proud" ||
          emo === "pout" ||
          emo === "silly" ||
          emo === "starry");
      const tx = emo === "shy" ? -0.48 : emo === "pout" ? 0.36 : gazeActive ? p.targetX : 0;
      const ty = emo === "shy" ? 0.56 : emo === "pout" ? 0.14 : gazeActive ? p.targetY : 0;
      p.x += (tx - p.x) * 0.26;
      p.y += (ty - p.y) * 0.26;

      // Natural blinking with occasional cute double-blinks
      const blink = blinkRef.current;
      if (
        emo === "idle" ||
        emo === "curious" ||
        emo === "listening" ||
        emo === "speaking" ||
        emo === "shy" ||
        emo === "pout" ||
        emo === "silly"
      ) {
        if (now >= blink.nextBlinkAt && !blink.closing && blink.amount <= 0.02) {
          blink.closing = true;
          blink.doubleBlink = Math.random() < 0.28;
        }
        if (blink.closing) {
          blink.amount = Math.min(1, blink.amount + 0.24);
          if (blink.amount >= 1) blink.closing = false;
        } else if (blink.amount > 0) {
          blink.amount = Math.max(0, blink.amount - 0.19);
          if (blink.amount === 0) {
            blink.nextBlinkAt = blink.doubleBlink
              ? now + 150
              : now + 2200 + Math.random() * 2900;
            blink.doubleBlink = false;
          }
        }
      } else {
        blink.amount *= 0.65;
      }

      const palette = LED_PALETTES[colorId] || LED_PALETTES.ice;
      const safeInkHex =
        surfaceInk && /^#[0-9a-fA-F]{6}$/.test(surfaceInk.trim()) ? surfaceInk.trim() : "#18181B";
      let activeHex = lightBg ? safeInkHex : palette.primary;
      if (emo === "error") activeHex = lightBg ? "#DC2626" : "#FB7185";
      else if (emo === "love") activeHex = lightBg ? "#E11D48" : "#FB7185";
      else if (emo === "music") activeHex = lightBg ? "#7C3AED" : "#A78BFA";
      else if (emo === "offline") activeHex = lightBg ? "#D97706" : "#F59E0B";
      else if (emo === "online") activeHex = lightBg ? "#059669" : "#34D399";
      else if (emo === "starry" && colorId === "ice") activeHex = lightBg ? "#B45309" : "#FDE047";
      else if (emo === "proud" && colorId === "ice") activeHex = lightBg ? "#D97706" : "#FBBF24";
      else if (emo === "pout" && colorId === "ice") activeHex = lightBg ? "#E11D48" : "#FDA4AF";
      else if (emo === "silly" && colorId === "ice") activeHex = lightBg ? "#0284C7" : "#67E8F9";
      else if (emo === "excited" && colorId === "ice") activeHex = lightBg ? "#059669" : "#34D399";
      const [ar, ag, ab] = hexToRgb(activeHex);
      const [br, bg, bb] = hexToRgb(
        emo === "music"
          ? lightBg
            ? "#0D9488"
            : "#2DD4BF"
          : emo === "offline"
            ? lightBg
              ? "#E11D48"
              : "#FB7185"
            : emo === "online"
              ? lightBg
                ? "#059669"
                : "#A7F3D0"
              : emo === "love" || emo === "shy" || emo === "pout" || emo === "silly"
                ? lightBg
                  ? "#E11D48"
                  : "#FB7185"
                : blushHex,
      );

      const gxOff = p.x * (cols * 0.085);
      const gyOff = p.y * (rows * 0.11);
      const glowFactor = eco || lightBg ? 0 : clamp01(glowPct / 100);
      const breath = Math.sin(t * 2.1) * 0.08;

      // Subtle playful head bob in dot units on lively emotions
      const beatPulse = emo === "music" ? Math.pow(Math.abs(Math.sin(t * 6.07)), 2) : 0; // ~116 BPM
      const bobDots =
        emo === "music"
          ? -beatPulse * 0.42 + Math.sin(t * 3.04) * 0.14
          : emo === "happy"
            ? Math.sin(t * 6.5) * 0.22
            : emo === "excited"
              ? Math.abs(Math.sin(t * 8.2)) * -0.4
              : emo === "laugh"
                ? Math.sin(t * 16) * 0.28
                : emo === "starry"
                  ? Math.sin(t * 5.6) * -0.22
                  : emo === "silly"
                    ? Math.sin(t * 7.2) * 0.24
                    : emo === "proud"
                      ? -0.18 + Math.sin(t * 3.1) * 0.1
                      : emo === "pout"
                        ? 0.16 + Math.sin(t * 4.2) * 0.08
                        : emo === "offline"
                          ? Math.sin(t * 2.8) * 0.15
                          : emo === "online"
                            ? Math.abs(Math.sin(t * 6.0)) * -0.28
                            : 0;

      // TRUE square dot-space metrics (shift face left when Wi-Fi badge is shown)
      const hasCornerBadge = emo === "offline" || emo === "online";
      const maxCol = cols - 1;
      const maxRow = rows - 1;
      const faceCenterX = hasCornerBadge ? maxCol * 0.31 : maxCol * 0.5;
      const eyeSpacing = hasCornerBadge
        ? maxCol * 0.138
        : emo === "music"
          ? maxCol * 0.185
          : dens === "bold"
            ? maxCol * 0.225
            : maxCol * 0.21;
      const eyeYDot = (emo === "sleepy" ? maxRow * 0.37 : maxRow * 0.34) + bobDots;
      const eyeBaseR = Math.max(1.85, maxRow * 0.215);
      const mouthYDot = maxRow * 0.77 + bobDots * 0.65;
      const mouthHalfDots =
        emo === "laugh"
          ? maxCol * 0.2
          : emo === "happy" || emo === "excited"
            ? maxCol * 0.175
            : emo === "listening"
              ? maxCol * 0.26
              : emo === "thinking"
                ? maxCol * 0.21
                : emo === "surprised" || emo === "starry" || emo === "sleepy"
                  ? Math.max(1.6, maxRow * 0.17)
                  : emo === "shy" || emo === "pout"
                    ? maxCol * 0.13
                    : maxCol * 0.15;

      const grid = brightnessGridRef.current;
      const blushGrid = blushGridRef.current;
      const shouldBlush =
        showBlush &&
        (emo === "happy" ||
          emo === "love" ||
          emo === "shy" ||
          emo === "wink" ||
          emo === "laugh" ||
          emo === "excited" ||
          emo === "proud" ||
          emo === "starry" ||
          emo === "pout" ||
          emo === "silly" ||
          emo === "online");

      // Batch dim background dots into ONE single path fill call (huge GPU/CPU win)
      ctx.beginPath();
      const dimDotR = dotR * 0.62;
      const eyeCount = 2;
      const activeX = activeXRef.current;
      const activeY = activeYRef.current;
      const activeVal = activeValRef.current;
      const blushX = blushXRef.current;
      const blushY = blushYRef.current;
      const blushVal = blushValRef.current;
      let activeCount = 0;
      let blushCount = 0;

      // Pixel-crisp line thickness scaled to grid density
      const strokeW = dens === "fine" ? 0.56 : dens === "classic" ? 0.54 : 0.58;
      const lineDist = (a: number, b: number) => Math.abs(a - b);

      // Compute floating 'Z' top-left anchor for sleepy
      const zPhase = (t * 0.52) % 1;
      const zCenterX = maxCol * 0.87 + Math.sin(t * 2) * 0.35;
      const zCenterY = maxRow * 0.45 - zPhase * (maxRow * 0.38);
      const zHalf = dens === "bold" ? 1.15 : 1.35;

      for (let r = 0; r < rows; r++) {
        const ny = r / maxRow;
        const py = offsetY + r * step;
        const eyRaw = r - gyOff;
        const mdy = (r - mouthYDot) / Math.max(1.2, maxRow * 0.16);

        for (let c = 0; c < cols; c++) {
          const idx = r * 33 + c;
          const nx = c / maxCol;
          const px = offsetX + c * step;
          const exRaw = c - gxOff;

          let target = 0;
          let blushTarget = 0;

          // ===== EYES (TRUE SQUARE DOT-SPACE) =====
          for (let eIdx = 0; eIdx < eyeCount; eIdx++) {
            const isLeft = eIdx === 0;
            const cxDot = isLeft ? faceCenterX - eyeSpacing : faceCenterX + eyeSpacing;

            // Normalized square coordinates: 1 unit = 1 eye radius in BOTH axes
            const u = (exRaw - cxDot) / eyeBaseR;
            const v = (eyRaw - eyeYDot) / eyeBaseR;

            if (emo === "love") {
              // True iconic symmetrical pixel-art heart (no stretching!)
              const beat = 1 + Math.sin(t * 7.2 + eIdx * 0.35) * 0.08;
              const hx = (u / beat) * 1.12;
              const hy = (-v / beat) * 1.05 + 0.18;
              const a = hx * hx + hy * hy - 0.86;
              const heart = a * a * a - hx * hx * hy * hy * hy;
              if (heart <= 0.04) {
                target = Math.max(target, clamp01(1.06 - Math.max(0, heart) * 4));
              }
            } else if (emo === "laugh") {
              // Razor-sharp cute laughing chevrons: >  <
              const dir = isLeft ? 1 : -1;
              const tipU = 0.62;
              const lu = u * dir;
              if (lu >= -0.88 && lu <= tipU + 0.2) {
                const expectedAbsV = Math.max(0, (tipU - lu) * 0.72);
                const d = Math.abs(Math.abs(v) - expectedAbsV);
                if (d < 0.34 && Math.abs(v) <= 1.08) {
                  target = Math.max(target, clamp01(1.08 - d * 1.25));
                }
              }
            } else if (emo === "happy" || emo === "music" || emo === "online") {
              // Crisp joyful curved arches: ^  ^ (bouncing gently on music/online!)
              const squash = emo === "music" ? 0.78 + beatPulse * 0.28 : 0.88;
              const archV = -0.46 + u * u * squash;
              const d = lineDist(v, archV);
              if (Math.abs(u) <= 1.08 && d < 0.36) {
                target = Math.max(target, clamp01(1.1 - d * 1.4));
              }
            } else if (emo === "excited") {
              // Bouncy radiant 4-point sparkle stars
              const pulse = 1 + Math.sin(t * 10 + eIdx * 0.9) * 0.12;
              const au = Math.abs(u) / pulse;
              const av = Math.abs(v) / pulse;
              const sDist = Math.pow(au, 0.66) + Math.pow(av, 0.66);
              if (sDist <= 1.06) {
                target = Math.max(target, clamp01(1.25 - sDist * 0.48));
              }
            } else if (emo === "wink" && !isLeft) {
              // Clean bright winking arch on right eye
              const archV = -0.3 + u * u * 0.68;
              const d = lineDist(v, archV);
              if (Math.abs(u) <= 1.05 && d < 0.36) {
                target = Math.max(target, clamp01(1.08 - d * 1.3));
              }
            } else if (emo === "thinking") {
              // Focused upward-gazing round eyes with smooth glowing scan wave
              const scanPos = (Math.sin(t * 3.4) * 0.5 + 0.5) * 0.8 + 0.1;
              const scanDist = Math.abs(nx - scanPos);
              const d = Math.hypot(u, (v + 0.12) * 1.05);
              if (d <= 0.98) {
                const wave = 0.42 + 0.68 * Math.exp(-scanDist * scanDist * 38);
                target = Math.max(target, clamp01(wave * (1.22 - d * 0.35)));
              }
            } else if (emo === "surprised") {
              // Wide, crisp hollow-ring O eyes with delicate inner sparkle
              const d = Math.hypot(u * 0.95, v * 0.92);
              if (d <= 1.1 && d >= 0.44) {
                target = Math.max(target, clamp01(1.05 - Math.abs(d - 0.77) * 0.65));
              } else if (dens === "fine" && Math.hypot(u + 0.18, v + 0.2) < 0.2) {
                target = Math.max(target, 0.92);
              }
            } else if (emo === "shy") {
              // Soft downward-glancing shy round eyes
              const openScale = Math.max(0.2, 1 - blink.amount * 0.88);
              const d = Math.hypot(u * 1.04, (v - 0.22) / (openScale * 0.88));
              if (d <= 0.92) {
                let b = clamp01(1.18 - d * 0.45);
                if (openScale > 0.6 && Math.hypot(u + 0.26, v + 0.02) < 0.22) b = 1;
                target = Math.max(target, b);
              }
            } else if (emo === "error" || emo === "offline") {
              // Worried / disconnected drooping eyes: (/  \)
              const slope = isLeft ? -0.44 : 0.44;
              const lidV = -0.18 + u * slope;
              const dLid = lineDist(v, lidV);
              if (Math.abs(u) <= 1.0 && dLid < 0.32 && v < 0.5) {
                target = Math.max(target, emo === "offline" ? 0.72 + Math.abs(Math.sin(t * 3.8)) * 0.28 : 0.96);
              }
              const dOrb = Math.hypot(u * 1.05, (v - 0.45) * 1.15);
              if (dOrb <= 0.68 && v >= lidV + 0.18) {
                target = Math.max(target, clamp01(0.92 - dOrb * 0.35));
              }
            } else if (emo === "sleepy") {
              // Peaceful closed resting lids (‿  ‿)
              const breatheV = Math.sin(t * 1.2) * 0.1;
              const lidV = 0.36 + breatheV - u * u * 0.34;
              const d = lineDist(v, lidV);
              if (Math.abs(u) <= 1.02 && d < 0.34) {
                target = Math.max(target, 0.68 + breath);
              }
            } else if (emo === "proud") {
              // Confident cool half-lidded eyes
              const flatTop = -0.26;
              const d = Math.hypot(u * 0.95, (v - 0.16) * 1.2);
              if (v >= flatTop && d <= 0.98) {
                target = Math.max(target, v < flatTop + 0.34 ? 1.0 : 0.88);
              }
            } else if (emo === "starry") {
              // Crisp twinkling 4-point diamond stars with long cross rays
              const twinkle = 0.94 + Math.sin(t * 8.2 + eIdx * Math.PI) * 0.2;
              const au = Math.abs(u) / twinkle;
              const av = Math.abs(v) / twinkle;
              const core = Math.pow(au, 0.58) + Math.pow(av, 0.58);
              if (core <= 1.04) {
                target = Math.max(target, clamp01(1.3 - core * 0.52));
              } else if ((au < 0.2 && av < 1.24) || (av < 0.2 && au < 1.24)) {
                target = Math.max(target, 0.8);
              }
            } else if (emo === "pout") {
              // Cute stubborn/sulky tilted brows (\  /) + shiny round eyes
              const slope = isLeft ? 0.42 : -0.42;
              const browV = -0.34 + u * slope;
              if (Math.abs(u) <= 1.02 && lineDist(v, browV) < 0.3) {
                target = Math.max(target, 1.0);
              }
              const dEye = Math.hypot(u * 1.05, (v - 0.32) * 1.15);
              if (dEye <= 0.72 && v >= browV + 0.12) {
                target = Math.max(target, clamp01(1.12 - dEye * 0.32));
              }
            } else if (emo === "silly" && !isLeft) {
              // Playful cheeky wink arch on right eye
              const archV = -0.22 + u * u * 0.58;
              if (Math.abs(u) <= 1.02 && lineDist(v, archV) < 0.35) {
                target = Math.max(target, 1.0);
              }
            } else {
              // Standard crisp round glossy eye with true circular specular glints
              const openScale = Math.max(0.16, 1 - blink.amount * 0.92);
              let scaleX = 1;
              let scaleY = openScale;
              let localV = v;

              if (emo === "listening") {
                const pulse = 1 + Math.min(0.2, lvl * 0.34) + Math.sin(t * 5.2) * 0.03;
                scaleX = pulse;
                scaleY = openScale * pulse;
              } else if (emo === "curious") {
                if (isLeft) {
                  scaleX = 1.08;
                  scaleY = openScale * 1.14;
                  localV = v + 0.18;
                } else {
                  scaleX = 0.92;
                  scaleY = openScale * 0.62;
                  localV = v - 0.16;
                }
              } else if (emo === "silly") {
                scaleX = 1.08;
                scaleY = openScale * 1.08;
              } else if (emo === "speaking") {
                scaleY = openScale * (1.0 + Math.sin(t * 8.5) * 0.05);
              }

              const nu = u / scaleX;
              const nv = localV / scaleY;
              const d = Math.hypot(nu, nv);
              if (d <= 0.98) {
                let brightness = clamp01(1.26 - d * 0.44);
                // Crisp dual anime-style glints
                if (openScale > 0.65 && dens !== "bold") {
                  const glintD = Math.hypot(nu + 0.32 - p.x * 0.14, nv + 0.32 - p.y * 0.14);
                  if (glintD < 0.26) brightness = 1.0;
                  else if (Math.hypot(nu - 0.28 - p.x * 0.1, nv - 0.24 - p.y * 0.1) < 0.16) {
                    brightness = Math.max(brightness, 0.98);
                  }
                }
                target = Math.max(target, brightness);
              }
            }
          }

          // ===== SLEEPY CRISP PIXEL 'Z' =====
          if (emo === "sleepy") {
            const zx = exRaw - zCenterX;
            const zy = eyRaw - zCenterY;
            if (Math.abs(zx) <= zHalf && Math.abs(zy) <= zHalf) {
              const onTop = lineDist(zy, -zHalf + 0.15) < strokeW;
              const onBot = lineDist(zy, zHalf - 0.15) < strokeW;
              const onDiag = lineDist(zy, -zx) < strokeW * 1.05;
              if (onTop || onBot || onDiag) {
                target = Math.max(target, clamp01((1 - zPhase) * 0.92));
              }
            }
          }

          // ===== MUSIC (REDESIGN): CURVED STUDIO HEADPHONES + DANCING SIDE EQ =====
          if (emo === "music") {
            const isOuterLeft = c === 0 && r >= 3 && r <= rows - 3;
            const isOuterRight = c === cols - 1 && r >= 3 && r <= rows - 3;
            const isInnerLeft = c === 1 && r >= 4 && r <= rows - 4;
            const isInnerRight = c === cols - 2 && r >= 4 && r <= rows - 4;
            // Curved headband arc connecting both ear-cups smoothly across top edge
            const onBandTop = r === 0 && c >= 3 && c <= cols - 4;
            const onBandCorner =
              (r === 1 && (c === 1 || c === 2 || c === cols - 3 || c === cols - 2)) ||
              (r === 2 && (c === 0 || c === 1 || c === cols - 2 || c === cols - 1));
            if (isOuterLeft || isOuterRight || isInnerLeft || isInnerRight) {
              target = Math.max(target, 0.76 + beatPulse * 0.28);
            } else if (onBandTop || onBandCorner) {
              target = Math.max(target, 0.56 + beatPulse * 0.26);
            }
            // Symmetric dancing mint-cyan stereo EQ pillars inside the headphones
            const eqSide = c === 3 ? 0 : c === cols - 4 ? 1 : -1;
            if (eqSide !== -1) {
              const barH = 1.6 + Math.abs(Math.sin(t * 8.2 + eqSide * 1.7)) * (rows * 0.44);
              if (r >= rows - 2 - barH && r <= rows - 2) {
                blushTarget = Math.max(blushTarget, 0.94);
              }
            }
          }

          // ===== OFFLINE (REDESIGN): CRISP SLASHED WI-FI EMBLEM (RIGHT SIDE) =====
          if (emo === "offline") {
            const icx = maxCol * 0.8;
            const icy = maxRow * 0.72;
            const dxI = c - icx;
            const dyI = r - icy;
            const rad = Math.hypot(dxI, dyI);
            const inFan = dyI <= 0.35 && Math.abs(dxI) <= -dyI * 1.25 + 1.1;
            const isBaseDot = Math.hypot(dxI, dyI - 0.85) < 0.82;
            const isArc1 = inFan && Math.abs(rad - 2.65) < 0.54;
            const isArc2 = inFan && Math.abs(rad - 4.75) < 0.54;
            // Razor-sharp 1-dot coral-red diagonal slash cutting right across the Wi-Fi arcs
            const onSlash =
              Math.abs(dxI + dyI + 1.7) < 0.48 &&
              dxI >= -3.8 &&
              dxI <= 3.6 &&
              dyI >= -5.5 &&
              dyI <= 1.7;
            if (onSlash) {
              blushTarget = Math.max(blushTarget, 0.78 + Math.abs(Math.sin(t * 4.5)) * 0.22);
            } else if (isBaseDot || isArc1 || isArc2) {
              target = Math.max(target, 0.32 + 0.16 * Math.sin(t * 3.1));
            }
          }

          // ===== ONLINE (REDESIGN): RIPPLING 3-TIER WI-FI EMBLEM (RIGHT SIDE) =====
          if (emo === "online") {
            const icx = maxCol * 0.8;
            const icy = maxRow * 0.72;
            const dxI = c - icx;
            const dyI = r - icy;
            const rad = Math.hypot(dxI, dyI);
            const inFan = dyI <= 0.35 && Math.abs(dxI) <= -dyI * 1.25 + 1.1;
            const isBaseDot = Math.hypot(dxI, dyI - 0.85) < 0.82;
            const isArc1 = inFan && Math.abs(rad - 2.65) < 0.54;
            const isArc2 = inFan && Math.abs(rad - 4.75) < 0.54;
            const wavePhase = (t * 2.1) % 3.4;
            if (isBaseDot) {
              target = Math.max(target, wavePhase < 1.1 ? 1.0 : 0.72);
            } else if (isArc1) {
              target = Math.max(target, wavePhase >= 0.7 && wavePhase < 2.0 ? 1.0 : 0.52);
            } else if (isArc2) {
              blushTarget = Math.max(blushTarget, wavePhase >= 1.5 && wavePhase < 2.9 ? 1.0 : 0.42);
            }
          }

          // ===== BLUSHING CHEEKS (square dot-space ovals) =====
          if (shouldBlush) {
            const pulse =
              emo === "shy" || emo === "love" || emo === "pout"
                ? 0.72 + 0.28 * Math.sin(t * 5.2)
                : emo === "proud"
                  ? 0.6
                  : 0.78;
            const cheekOffset = eyeSpacing + maxCol * 0.13;
            const cheekY = maxRow * 0.63 + bobDots;
            const leftCheek = Math.hypot((c - (faceCenterX - cheekOffset)) / 1.9, (r - cheekY) / 1.1);
            const rightCheek = Math.hypot((c - (faceCenterX + cheekOffset)) / 1.9, (r - cheekY) / 1.1);
            const cd = Math.min(leftCheek, rightCheek);
            if (cd <= 1.0) {
              blushTarget = Math.max(blushTarget, clamp01((1.0 - cd * 0.65) * pulse));
            }
          }

          // ===== MOUTH =====
          const mdx = (c - faceCenterX) / mouthHalfDots;
          if (Math.abs(mdx) <= 1.15) {
            if (emo === "listening") {
              const binIdx =
                bins && bins.length > 0
                  ? Math.min(bins.length - 1, Math.floor((mdx + 1) * 0.5 * bins.length))
                  : -1;
              const energy =
                binIdx >= 0
                  ? bins![binIdx]
                  : clamp01(lvl * 1.25 * (0.45 + 0.55 * Math.abs(Math.sin(t * 11 + mdx * 3.1))));
              if (Math.abs(mdy) <= 0.22 + energy * 1.05) {
                target = Math.max(target, clamp01(0.76 + energy * 0.34));
              }
            } else if (emo === "thinking") {
              const dist = Math.abs(mdy - Math.sin(t * 7.2 + mdx * 3.1) * 0.42);
              if (dist < 0.38) target = Math.max(target, clamp01(0.95 - dist * 0.75));
            } else if (emo === "speaking") {
              const open = 0.2 + 0.66 * Math.abs(Math.sin(t * 9.8)) * (1 - mdx * mdx * 0.68);
              if (Math.abs(mdy) <= open) target = Math.max(target, 0.96);
            } else if (emo === "laugh") {
              // Crisp filled D-shaped joyful open laughing mouth
              const giggle = Math.abs(Math.sin(t * 15)) * 0.2;
              if (
                mdy >= -0.34 &&
                mdy <= 0.68 + giggle - mdx * mdx * 0.76 &&
                Math.abs(mdx) <= 0.95
              ) {
                target = Math.max(target, 0.98);
              }
            } else if (emo === "surprised" || emo === "starry") {
              // Crisp round 'o' mouth in true dot-space
              const oR = emo === "starry" ? 1.05 + Math.sin(t * 8.2) * 0.14 : 1.15;
              const d = Math.hypot(c - faceCenterX, r - mouthYDot);
              if (d <= oR && d >= oR * 0.38) target = Math.max(target, 0.98);
            } else if (emo === "shy") {
              // Sweet tiny cat 'ω' mouth
              const wY = Math.abs(Math.sin(mdx * Math.PI * 0.95)) * 0.36 - 0.12;
              if (Math.abs(mdy - wY) < 0.38 && Math.abs(mdx) <= 0.95) {
                target = Math.max(target, 0.9);
              }
            } else if (emo === "music") {
              // Rhythmic stereo music visualizer mouth synced to beat!
              const barWave =
                0.24 +
                0.82 *
                  Math.abs(Math.sin(t * 9.5 + mdx * 3.6)) *
                  (0.65 + beatPulse * 0.48) *
                  (1 - mdx * mdx * 0.36);
              if (Math.abs(mdy) <= barWave && Math.abs(mdx) <= 1.02) {
                blushTarget = Math.max(blushTarget, 0.9 + beatPulse * 0.1);
              }
            } else if (emo === "happy" || emo === "excited" || emo === "wink" || emo === "love" || emo === "online") {
              // Clean smiling '◡' arc
              const bounce = emo === "excited" ? Math.sin(t * 8.5) * 0.14 : 0;
              const smileY = 0.36 + bounce - mdx * mdx * 0.76;
              if (Math.abs(mdy - smileY) < (emo === "excited" ? 0.46 : 0.38) && Math.abs(mdx) <= 1.0) {
                target = Math.max(target, 0.98);
              }
            } else if (emo === "curious") {
              // Playful slightly tilted flat mouth
              if (Math.abs(mdy - mdx * 0.38) < 0.38 && Math.abs(mdx) <= 0.85) {
                target = Math.max(target, 0.94);
              }
            } else if (emo === "error" || emo === "offline") {
              // Soft worried / disconnected frown arc '︵'
              const frownY = -0.26 + mdx * mdx * 0.7 + Math.sin(t * 10 + mdx * 3) * 0.05;
              if (Math.abs(mdy - frownY) < 0.38 && Math.abs(mdx) <= 0.95) {
                target = Math.max(target, 0.9);
              }
            } else if (emo === "sleepy") {
              // Tiny peaceful breathing oval
              const d = Math.hypot((c - faceCenterX) / 1.05, (r - mouthYDot) / (0.65 + Math.sin(t * 1.5) * 0.2));
              if (d < 1.0) target = Math.max(target, 0.62);
            } else if (emo === "proud") {
              // Charming confident side smirk
              const smirkY = 0.26 - mdx * 0.32 - mdx * mdx * 0.3;
              if (Math.abs(mdy - smirkY) < 0.38 && mdx > -0.75 && mdx < 1.02) {
                target = Math.max(target, 0.98);
              }
            } else if (emo === "pout") {
              // Unmistakable cute tight frown '︵'
              const poutY = -0.28 + mdx * mdx * 0.92;
              if (Math.abs(mdy - poutY) < 0.38 && Math.abs(mdx) <= 0.82) {
                target = Math.max(target, 0.96);
              }
            } else if (emo === "silly") {
              // Cute grin + unmistakable animated pink tongue sticking out!
              const smileY = 0.12 - mdx * mdx * 0.42;
              if (Math.abs(mdy - smileY) < 0.36 && Math.abs(mdx) <= 0.95) {
                target = Math.max(target, 0.96);
              }
              const tongueWobble = Math.sin(t * 9) * 0.1;
              if (
                Math.hypot((mdx - 0.34) / 0.34, (mdy - (0.68 + tongueWobble)) / 0.52) <= 1.0
              ) {
                blushTarget = Math.max(blushTarget, 0.98);
              }
            } else {
              // Calm warm gentle idle smile
              const smileY = 0.22 - mdx * mdx * 0.5;
              if (Math.abs(mdy - smileY) < 0.36 && Math.abs(mdx) <= 0.95) {
                target = Math.max(target, 0.88 + breath * 0.5);
              }
            }
          }

          // Smooth LED phosphor persistence
          const prev = grid[idx] || 0;
          const value = prev + (target - prev) * (target > prev ? 0.42 : 0.24);
          grid[idx] = value;

          const prevB = blushGrid[idx] || 0;
          const bVal = prevB + (blushTarget - prevB) * 0.22;
          blushGrid[idx] = bVal;

          if (value > 0.05) {
            activeX[activeCount] = px;
            activeY[activeCount] = py;
            activeVal[activeCount] = value;
            activeCount++;
          } else if (bVal > 0.08) {
            blushX[blushCount] = px;
            blushY[blushCount] = py;
            blushVal[blushCount] = bVal;
            blushCount++;
          } else {
            addDotSubpath(ctx, shape, px, py, dimDotR);
          }
        }
      }

      // 1 single draw call for all ~250 dim matrix dots!
      ctx.fillStyle = lightBg ? "rgba(15, 23, 42, 0.11)" : palette.dim;
      ctx.fill();

      // Batched glow & active dot passes (8 draw calls max instead of ~220 fill calls!)
      if (activeCount > 0) {
        if (glowFactor > 0.05) {
          ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
          ctx.globalAlpha = 0.22 * glowFactor;
          ctx.beginPath();
          for (let i = 0; i < activeCount; i++) {
            const val = activeVal[i];
            if (val > 0.36) {
              addDotSubpath(ctx, shape, activeX[i], activeY[i], dotR * (1.55 + val * 0.36));
            }
          }
          ctx.fill();
        }
        ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
        // Low / mid / bright alpha buckets
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        let hasLow = false;
        for (let i = 0; i < activeCount; i++) {
          const val = activeVal[i];
          if (val <= 0.45) {
            addDotSubpath(ctx, shape, activeX[i], activeY[i], dotR * (0.76 + val * 0.3));
            hasLow = true;
          }
        }
        if (hasLow) ctx.fill();

        ctx.globalAlpha = 0.74;
        ctx.beginPath();
        let hasMid = false;
        for (let i = 0; i < activeCount; i++) {
          const val = activeVal[i];
          if (val > 0.45 && val <= 0.78) {
            addDotSubpath(ctx, shape, activeX[i], activeY[i], dotR * (0.76 + val * 0.3));
            hasMid = true;
          }
        }
        if (hasMid) ctx.fill();

        ctx.globalAlpha = 0.98;
        ctx.beginPath();
        let hasHigh = false;
        for (let i = 0; i < activeCount; i++) {
          const val = activeVal[i];
          if (val > 0.78) {
            addDotSubpath(ctx, shape, activeX[i], activeY[i], dotR * (0.76 + val * 0.3));
            hasHigh = true;
          }
        }
        if (hasHigh) ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Batched blush / tongue dots
      if (blushCount > 0) {
        ctx.fillStyle = `rgb(${br},${bg},${bb})`;
        if (glowFactor > 0.05) {
          ctx.globalAlpha = 0.2 * glowFactor;
          ctx.beginPath();
          for (let i = 0; i < blushCount; i++) {
            addDotSubpath(ctx, shape, blushX[i], blushY[i], dotR * 1.62);
          }
          ctx.fill();
        }
        ctx.globalAlpha = 0.76;
        ctx.beginPath();
        for (let i = 0; i < blushCount; i++) {
          addDotSubpath(ctx, shape, blushX[i], blushY[i], dotR * 0.84);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    const startLoop = () => {
      if (running || document.hidden || stateRef.current.paused) return;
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
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [width, height, paused]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      onClick={onClick}
      aria-label="چهره رباتی نقطه‌ای"
      className={`select-none ${onClick ? "cursor-pointer" : ""} ${className}`}
    />
  );
});
