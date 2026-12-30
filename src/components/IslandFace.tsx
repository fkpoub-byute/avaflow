import { memo, useEffect, useState } from "react";
import {
  LED_PALETTES,
  type DotShape,
  type EyeStyle,
  type FaceEmotion,
  type LedColorId,
  type MatrixDensity,
} from "../types/app";
import { DotMatrixFace } from "./DotMatrixFace";

interface IslandFaceProps {
  emotion: FaceEmotion;
  eyeStyle: EyeStyle;
  dotShape?: DotShape;
  ledColor: LedColorId;
  density: MatrixDensity;
  blushEnabled?: boolean;
  blushColor?: string;
  glowIntensity?: number;
  audioLevel?: number;
  frequencyBins?: number[];
  followCursor?: boolean;
  ecoMode?: boolean;
  width?: number;
  height?: number;
  paused?: boolean;
  inkColor?: string;
  isLightSurface?: boolean;
  forceStatic?: boolean;
  className?: string;
}

const BLUSH_EMOTIONS = new Set<FaceEmotion>([
  "happy",
  "laugh",
  "excited",
  "love",
  "shy",
  "starry",
  "proud",
  "wink",
]);

function heartPath(cx: number, cy: number, s: number): string {
  return `M ${cx} ${cy + s * 0.72} C ${cx - s * 1.15} ${cy + s * 0.02}, ${cx - s * 1.12} ${cy - s * 0.85}, ${cx - s * 0.42} ${cy - s * 0.85} C ${cx - s * 0.1} ${cy - s * 0.85}, ${cx} ${cy - s * 0.52}, ${cx} ${cy - s * 0.42} C ${cx} ${cy - s * 0.52}, ${cx + s * 0.1} ${cy - s * 0.85}, ${cx + s * 0.42} ${cy - s * 0.85} C ${cx + s * 1.12} ${cy - s * 0.85}, ${cx + s * 1.15} ${cy + s * 0.02}, ${cx} ${cy + s * 0.72} Z`;
}

function starPath(cx: number, cy: number, rOuter: number, rInner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

export const IslandFace = memo(function IslandFace({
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
  width = 128,
  height = 36,
  paused = false,
  inkColor,
  isLightSurface = false,
  forceStatic = false,
  className = "",
}: IslandFaceProps) {
  const [gaze, setGaze] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [clock, setClock] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });

  const normalizedStyle: "dots" | "pixel" | "clock" =
    eyeStyle === "pixel" ? "pixel" : eyeStyle === "clock" ? "clock" : "dots";

  useEffect(() => {
    if (normalizedStyle !== "clock") return;
    const update = () => {
      const d = new Date();
      setClock(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
    };
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, [normalizedStyle]);

  useEffect(() => {
    if (
      !followCursor ||
      forceStatic ||
      paused ||
      normalizedStyle === "dots" ||
      normalizedStyle === "clock"
    ) {
      setGaze({ x: 0, y: 0 });
      return;
    }
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
        setGaze({
          x: Math.max(-1, Math.min(1, nx)),
          y: Math.max(-1, Math.min(1, ny)),
        });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [followCursor, forceStatic, paused, normalizedStyle]);

  // Matrix style delegates cleanly to Ava Flow's full 21-emotion dot-matrix engine
  if (normalizedStyle === "dots") {
    return (
      <DotMatrixFace
        emotion={emotion}
        eyeStyle="dual"
        dotShape={dotShape}
        ledColor={ledColor}
        density={density}
        blushEnabled={blushEnabled}
        blushColor={blushColor}
        glowIntensity={glowIntensity}
        audioLevel={audioLevel}
        frequencyBins={frequencyBins}
        followCursor={followCursor}
        ecoMode={ecoMode}
        paused={paused}
        inkColor={inkColor}
        isLightSurface={isLightSurface}
        width={width}
        height={height}
      />
    );
  }

  const palette = LED_PALETTES[ledColor] || LED_PALETTES.ice;
  const baseInk =
    emotion === "error"
      ? "#F87171"
      : emotion === "offline"
        ? "#FBBF24"
        : emotion === "online"
          ? "#34D399"
          : emotion === "listening" && !isLightSurface
            ? "#FFFFFF"
            : inkColor || (isLightSurface ? "#18181B" : palette.primary);

  const animate = !ecoMode && !paused && !forceStatic;
  const glowFilter =
    !isLightSurface && glowIntensity > 18 && !ecoMode
      ? `drop-shadow(0 0 ${Math.round((glowIntensity / 100) * 6)}px ${
          emotion === "error"
            ? "rgba(248,113,113,0.65)"
            : emotion === "offline"
              ? "rgba(251,191,36,0.55)"
              : emotion === "online"
                ? "rgba(52,211,153,0.55)"
                : palette.glow
        })`
      : "none";

  // Clean tabular clock mode with subtle emotion/system status accent
  if (normalizedStyle === "clock") {
    const statusDotColor =
      emotion === "listening"
        ? "#F43F5E"
        : emotion === "music"
          ? "#A78BFA"
          : emotion === "offline"
            ? "#F59E0B"
            : emotion === "online"
              ? "#34D399"
              : emotion === "error"
                ? "#EF4444"
                : null;
    return (
      <div
        className={`flex items-center justify-center gap-2 select-none ${className}`}
        style={{ width, height, color: baseInk, filter: glowFilter }}
      >
        {statusDotColor && (
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: statusDotColor }}
          />
        )}
        <span
          className="font-mono font-semibold tabular-nums tracking-[0.06em]"
          style={{ fontSize: Math.max(13, Math.round(height * 0.56)) }}
        >
          {clock}
        </span>
      </div>
    );
  }

  // Unified coordinate space: 120 × 44
  const gx =
    emotion === "thinking"
      ? 4.2
      : emotion === "shy"
        ? -3.5
        : gaze.x * 5.2;
  const gy =
    emotion === "thinking"
      ? -2.8
      : emotion === "shy"
        ? 2.2
        : gaze.y * 3.1;

  const lx = 40 + gx * 0.65;
  const rx = 80 + gx * 0.65;
  const cy = 20 + gy * 0.65;

  const showBlush = blushEnabled && BLUSH_EMOTIONS.has(emotion);
  const canBlink =
    animate &&
    (emotion === "idle" ||
      emotion === "online" ||
      emotion === "listening" ||
      emotion === "curious");
  const audioBoost = Math.max(0, Math.min(1, audioLevel));

  // Pixel-style crisp dimensions (classic/lines/robot/googly/cat/visor removed)
  const dims = { w: 12.5, h: 14.5, rx: 1.4 };

  const renderSingleNeutralEye = (x: number, y: number, _side: "l" | "r", hScale = 1, wScale = 1) => {
    const ew = dims.w * wScale;
    const eh = dims.h * hScale;
    return (
      <g>
        <rect x={x - ew / 2} y={y - eh / 2} width={ew} height={eh} rx={1.4} fill={baseInk} />
        <rect x={x - ew / 2 + 2} y={y - eh / 2 + 2} width={3} height={3} fill={isLightSurface ? "#FFFFFF" : "#050608"} opacity={0.28} />
      </g>
    );
  };

  const renderHappyArc = (x: number, y: number, tight = false) => {
    const dy = tight ? 1 : 0;
    return (
      <g fill={baseInk}>
        <rect x={x - 7} y={y + 1 - dy} width={3.2} height={3.2} />
        <rect x={x - 4} y={y - 2 - dy} width={3.2} height={3.2} />
        <rect x={x - 1} y={y - 4 - dy} width={3.2} height={3.2} />
        <rect x={x + 2} y={y - 2 - dy} width={3.2} height={3.2} />
        <rect x={x + 5} y={y + 1 - dy} width={3.2} height={3.2} />
      </g>
    );
  };

  const renderXEye = (x: number, y: number) => (
    <g stroke={baseInk} strokeWidth={3.2} strokeLinecap="round">
      <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
      <line x1={x + 6} y1={y - 6} x2={x - 6} y2={y + 6} />
    </g>
  );

  const renderEyes = () => {
    switch (emotion) {
      case "happy":
        return (
          <>
            {renderHappyArc(lx, cy)}
            {renderHappyArc(rx, cy)}
          </>
        );
      case "laugh":
        return (
          <g className={animate ? "ava-float" : ""}>
            {renderHappyArc(lx, cy - 1, true)}
            {renderHappyArc(rx, cy - 1, true)}
          </g>
        );
      case "love":
        return (
          <>
            <path
              d={heartPath(lx, cy + 0.5, 8.2)}
              fill="#FB7185"
              className={animate ? "ava-heart-beat" : ""}
            />
            <path
              d={heartPath(rx, cy + 0.5, 8.2)}
              fill="#FB7185"
              className={animate ? "ava-heart-beat" : ""}
            />
          </>
        );
      case "starry":
        return (
          <>
            <path
              d={starPath(lx, cy, 9.5, 3.8)}
              fill={isLightSurface ? "#D97706" : "#FDE047"}
              className={animate ? "ava-star-twinkle" : ""}
            />
            <path
              d={starPath(rx, cy, 9.5, 3.8)}
              fill={isLightSurface ? "#D97706" : "#FDE047"}
              className={animate ? "ava-star-twinkle" : ""}
            />
          </>
        );
      case "wink":
        return (
          <>
            {renderSingleNeutralEye(lx, cy, "l", 1.05, 1)}
            {renderHappyArc(rx, cy)}
          </>
        );
      case "excited":
        return (
          <g className={animate ? "ava-float" : ""}>
            {renderSingleNeutralEye(lx, cy - 1, "l", 1.24 + audioBoost * 0.1, 1.15)}
            {renderSingleNeutralEye(rx, cy - 1, "r", 1.24 + audioBoost * 0.1, 1.15)}
          </g>
        );
      case "surprised":
        return (
          <>
            {renderSingleNeutralEye(lx, cy - 1, "l", 1.3, 1.18)}
            {renderSingleNeutralEye(rx, cy - 1, "r", 1.3, 1.18)}
          </>
        );
      case "sleepy":
        return (
          <>
            <path d={`M ${lx - 8} ${cy + 1} Q ${lx} ${cy + 5} ${lx + 8} ${cy + 1}`} fill="none" stroke={baseInk} strokeWidth={2.8} strokeLinecap="round" opacity={0.82} />
            <path d={`M ${rx - 8} ${cy + 1} Q ${rx} ${cy + 5} ${rx + 8} ${cy + 1}`} fill="none" stroke={baseInk} strokeWidth={2.8} strokeLinecap="round" opacity={0.82} />
            {animate && (
              <text x={96} y={13} fill={baseInk} fontSize={7.5} opacity={0.6} className="ava-float">
                z
              </text>
            )}
          </>
        );
      case "curious":
        return (
          <>
            {renderSingleNeutralEye(lx, cy - 2, "l", 1.18, 1.08)}
            {renderSingleNeutralEye(rx, cy + 1, "r", 0.78, 0.94)}
          </>
        );
      case "proud":
        return (
          <>
            <path d={`M ${lx - 8} ${cy + 1} Q ${lx} ${cy - 4.5} ${lx + 8} ${cy + 1}`} fill="none" stroke={baseInk} strokeWidth={3.2} strokeLinecap="round" />
            <path d={`M ${rx - 8} ${cy + 1} Q ${rx} ${cy - 4.5} ${rx + 8} ${cy + 1}`} fill="none" stroke={baseInk} strokeWidth={3.2} strokeLinecap="round" />
          </>
        );
      case "pout":
        return (
          <>
            <line x1={lx - 7} y1={cy - 8.5} x2={lx + 6} y2={cy - 4.5} stroke={baseInk} strokeWidth={2.4} strokeLinecap="round" />
            <line x1={rx + 7} y1={cy - 8.5} x2={rx - 6} y2={cy - 4.5} stroke={baseInk} strokeWidth={2.4} strokeLinecap="round" />
            {renderSingleNeutralEye(lx, cy + 1, "l", 0.72, 1)}
            {renderSingleNeutralEye(rx, cy + 1, "r", 0.72, 1)}
          </>
        );
      case "shy":
        return (
          <>
            {renderSingleNeutralEye(lx, cy + 1, "l", 0.78, 0.94)}
            {renderSingleNeutralEye(rx, cy + 1, "r", 0.78, 0.94)}
          </>
        );
      case "silly":
        return (
          <>
            {renderSingleNeutralEye(lx, cy - 1.5, "l", 1.18, 1.1)}
            {renderSingleNeutralEye(rx, cy + 1.5, "r", 0.72, 0.9)}
          </>
        );
      case "error":
        return (
          <>
            {renderXEye(lx, cy)}
            {renderXEye(rx, cy)}
          </>
        );
      case "thinking":
        return (
          <>
            {renderSingleNeutralEye(lx, cy - 1, "l", 0.92, 0.98)}
            {renderSingleNeutralEye(rx, cy - 1, "r", 0.92, 0.98)}
            <circle cx={96} cy={12} r={1.8} fill={baseInk} className={animate ? "ava-dot-1" : ""} />
            <circle cx={102} cy={12} r={1.8} fill={baseInk} className={animate ? "ava-dot-2" : ""} />
            <circle cx={108} cy={12} r={1.8} fill={baseInk} className={animate ? "ava-dot-3" : ""} />
          </>
        );
      case "listening": {
        const pulse = 1 + audioBoost * 0.24;
        return (
          <>
            {renderSingleNeutralEye(lx, cy, "l", 1.12 * pulse, 1.05)}
            {renderSingleNeutralEye(rx, cy, "r", 1.12 * pulse, 1.05)}
          </>
        );
      }
      case "speaking":
        return (
          <>
            {renderSingleNeutralEye(lx, cy - 1, "l", 1, 1)}
            {renderSingleNeutralEye(rx, cy - 1, "r", 1, 1)}
          </>
        );
      case "music":
        return (
          <g className={animate ? "ava-float" : ""}>
            {renderHappyArc(lx, cy - 0.5)}
            {renderHappyArc(rx, cy - 0.5)}
          </g>
        );
      case "offline":
        return (
          <>
            {renderSingleNeutralEye(lx, cy + 1, "l", 0.72, 0.96)}
            {renderSingleNeutralEye(rx, cy + 1, "r", 0.72, 0.96)}
          </>
        );
      case "online":
        return (
          <>
            {renderSingleNeutralEye(lx, cy, "l", 1.06, 1.04)}
            {renderSingleNeutralEye(rx, cy, "r", 1.06, 1.04)}
          </>
        );
      case "idle":
      default:
        return (
          <>
            {renderSingleNeutralEye(lx, cy, "l")}
            {renderSingleNeutralEye(rx, cy, "r")}
          </>
        );
    }
  };

  const renderMouth = () => {
    const mx = 60 + gx * 0.4;
    const my = 33.5 + gy * 0.2;
    switch (emotion) {
      case "happy":
      case "proud":
        return <path d={`M ${mx - 7} ${my - 1.5} Q ${mx} ${my + 4.5} ${mx + 7} ${my - 1.5}`} fill="none" stroke={baseInk} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />;
      case "laugh":
      case "excited":
        return <path d={`M ${mx - 8} ${my - 2.5} Q ${mx} ${my + 6.5} ${mx + 8} ${my - 2.5} Z`} fill={baseInk} opacity={0.9} />;
      case "wink":
        return <path d={`M ${mx - 5} ${my - 0.5} Q ${mx + 2} ${my + 4} ${mx + 7} ${my - 2}`} fill="none" stroke={baseInk} strokeWidth={2.1} strokeLinecap="round" />;
      case "surprised":
        return <ellipse cx={mx} cy={my + 0.5} rx={3.6} ry={4.2} fill="none" stroke={baseInk} strokeWidth={2.2} />;
      case "pout":
        return <path d={`M ${mx - 5} ${my + 2} Q ${mx} ${my - 2.5} ${mx + 5} ${my + 2}`} fill="none" stroke={baseInk} strokeWidth={2.1} strokeLinecap="round" />;
      case "silly":
        return (
          <g>
            <path d={`M ${mx - 6} ${my - 1} Q ${mx} ${my + 4} ${mx + 6} ${my - 1}`} fill="none" stroke={baseInk} strokeWidth={2.1} strokeLinecap="round" />
            <ellipse cx={mx + 2.5} cy={my + 2.5} rx={2.4} ry={3} fill="#FB7185" />
          </g>
        );
      case "speaking": {
        const mh = 2.6 + audioBoost * 4.5;
        return <rect x={mx - 7} y={my - mh / 2} width={14} height={mh} rx={mh / 2} fill={baseInk} opacity={0.9} />;
      }
      case "shy":
        return <path d={`M ${mx - 4} ${my} Q ${mx - 1.5} ${my + 2.2} ${mx + 1} ${my} Q ${mx + 2.5} ${my + 2.2} ${mx + 4} ${my}`} fill="none" stroke={baseInk} strokeWidth={1.7} strokeLinecap="round" opacity={0.8} />;
      case "error":
        return <path d={`M ${mx - 6} ${my + 2} Q ${mx} ${my - 2.5} ${mx + 6} ${my + 2}`} fill="none" stroke={baseInk} strokeWidth={2.1} strokeLinecap="round" />;
      default:
        return null;
    }
  };

  // Side equalizer bars for music mode (uses live frequencyBins if available)
  const renderMusicEqualizer = () => {
    if (emotion !== "music") return null;
    const heights = [0.45, 0.9, 0.62];
    const barColor = isLightSurface ? "#6D28D9" : "#C4B5FD";
    return (
      <g>
        {heights.map((baseH, idx) => {
          const liveBin = frequencyBins?.[idx * 2] ?? 0;
          const h = Math.max(6, Math.min(22, (baseH + liveBin * 0.5) * 18));
          const delay = `${idx * 0.16}s`;
          return (
            <g key={idx}>
              <rect
                x={8 + idx * 5.2}
                y={22 - h / 2}
                width={3}
                height={h}
                rx={1.5}
                fill={barColor}
                className={animate ? "ava-eq-bar" : ""}
                style={{ animationDelay: delay }}
              />
              <rect
                x={101 + idx * 5.2}
                y={22 - h / 2}
                width={3}
                height={h}
                rx={1.5}
                fill={barColor}
                className={animate ? "ava-eq-bar" : ""}
                style={{ animationDelay: delay }}
              />
            </g>
          );
        })}
      </g>
    );
  };

  // Clear network status badge for online / offline
  const renderNetworkBadge = () => {
    if (emotion !== "offline" && emotion !== "online") return null;
    const col = emotion === "offline" ? "#F59E0B" : "#34D399";
    return (
      <g transform="translate(97, 13)" stroke={col} strokeWidth={1.9} strokeLinecap="round" fill="none">
        <path d="M 1 6 Q 8 0 15 6" opacity={emotion === "offline" ? 0.5 : 1} />
        <path d="M 4 9.5 Q 8 6 12 9.5" opacity={emotion === "offline" ? 0.5 : 1} />
        <circle cx={8} cy={13} r={1.2} fill={col} stroke="none" />
        {emotion === "offline" && <line x1={2} y1={14} x2={14} y2={2} stroke={col} strokeWidth={2} />}
      </g>
    );
  };

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 44"
      className={`select-none overflow-visible ${className}`}
      style={{ filter: glowFilter }}
      aria-hidden="true"
    >
      {renderMusicEqualizer()}
      {renderNetworkBadge()}

      {showBlush && (
        <g opacity={emotion === "shy" ? 0.65 : 0.42}>
          <ellipse cx={lx - 9} cy={cy + 9} rx={5.2} ry={2.8} fill={blushColor} />
          <ellipse cx={rx + 9} cy={cy + 9} rx={5.2} ry={2.8} fill={blushColor} />
        </g>
      )}

      <g className={canBlink ? "ava-blink" : ""}>{renderEyes()}</g>
      {renderMouth()}
    </svg>
  );
});
