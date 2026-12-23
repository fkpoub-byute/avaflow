import type { SeasonalThemeSpec } from "../data/themes";

interface SeasonalOrnamentProps {
  ornament: SeasonalThemeSpec["ornament"];
}

/**
 * Detailed miniature SVG seasonal accents anchored cleanly to the Dynamic Island top edge.
 */
export function SeasonalOrnament({ ornament }: SeasonalOrnamentProps) {
  if (!ornament || ornament === "none") return null;

  if (ornament === "snowcap") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 220 22"
        className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-[84%] max-w-[320px] h-5 overflow-visible"
      >
        {/* Frosted snow blanket with soft icicles */}
        <path
          d="M12,11 Q34,2 62,7 T112,4 T162,7 Q188,2 208,11 Q202,13 196,11 L192,16 L188,11 Q170,14 156,11 L153,18 L150,11 Q124,14 102,11 L98,17 L94,11 Q68,14 48,11 L45,15 L42,11 Q25,13 12,11 Z"
          fill="#E0F2FE"
          fillOpacity="0.92"
        />
        <path
          d="M22,8 Q50,3 82,6 T142,5 T196,8"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Tiny crystalline snowflake charm */}
        <g transform="translate(182 2) scale(0.75)" stroke="#BAE6FD" strokeWidth="1.4" strokeLinecap="round">
          <line x1="0" y1="-6" x2="0" y2="6" />
          <line x1="-5.2" y1="-3" x2="5.2" y2="3" />
          <line x1="-5.2" y1="3" x2="5.2" y2="-3" />
        </g>
      </svg>
    );
  }

  if (ornament === "christmas") {
    const bulbs = [
      { x: 24, y: 12, c: "#EF4444", glow: "rgba(239,68,68,0.85)", cls: "animate-bulb-a" },
      { x: 52, y: 15, c: "#FBBF24", glow: "rgba(251,191,36,0.9)", cls: "animate-bulb-b" },
      { x: 82, y: 13, c: "#10B981", glow: "rgba(16,185,129,0.85)", cls: "animate-bulb-c" },
      { x: 110, y: 16, c: "#FEF3C7", glow: "rgba(254,243,199,0.95)", cls: "animate-bulb-a" },
      { x: 138, y: 13, c: "#EF4444", glow: "rgba(239,68,68,0.85)", cls: "animate-bulb-b" },
      { x: 168, y: 15, c: "#FBBF24", glow: "rgba(251,191,36,0.9)", cls: "animate-bulb-c" },
      { x: 196, y: 12, c: "#10B981", glow: "rgba(16,185,129,0.85)", cls: "animate-bulb-a" },
    ];
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 220 26"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[88%] max-w-[360px] h-6 overflow-visible"
      >
        {/* Dark green scalloped pine wire garland */}
        <path
          d="M6,9 Q24,15 44,9 Q66,16 86,9 Q110,17 134,9 Q154,16 176,9 Q196,15 214,9"
          fill="none"
          stroke="#14532D"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M6,9 Q24,15 44,9 Q66,16 86,9 Q110,17 134,9 Q154,16 176,9 Q196,15 214,9"
          fill="none"
          stroke="#22C55E"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />

        {/* Left & Right Holly Leaf Sprigs with Ruby Berries */}
        <g transform="translate(18 8)">
          <ellipse cx="-4" cy="-2" rx="5" ry="2.6" transform="rotate(-24)" fill="#15803D" />
          <ellipse cx="4" cy="-2" rx="5" ry="2.6" transform="rotate(24)" fill="#16A34A" />
          <circle cx="0" cy="0" r="2.2" fill="#DC2626" />
          <circle cx="-2.2" cy="1.8" r="1.7" fill="#EF4444" />
        </g>
        <g transform="translate(202 8)">
          <ellipse cx="-4" cy="-2" rx="5" ry="2.6" transform="rotate(-24)" fill="#16A34A" />
          <ellipse cx="4" cy="-2" rx="5" ry="2.6" transform="rotate(24)" fill="#15803D" />
          <circle cx="0" cy="0" r="2.2" fill="#DC2626" />
          <circle cx="2.2" cy="1.8" r="1.7" fill="#EF4444" />
        </g>

        {/* Center golden Bethlehem star */}
        <g transform="translate(110 4)">
          <polygon
            points="0,-5.5 1.4,-1.6 5.5,0 1.4,1.6 0,5.5 -1.4,1.6 -5.5,0 -1.4,-1.6"
            fill="#FDE047"
            className="animate-bulb-b"
            style={{ filter: "drop-shadow(0 0 5px rgba(253,224,71,0.9))" }}
          />
        </g>

        {/* Glowing multicolor fairy light bulbs with miniature brass sockets */}
        {bulbs.map((b) => (
          <g key={b.x} transform={`translate(${b.x} ${b.y})`}>
            <rect x="-1.8" y="-3.2" width="3.6" height="2.8" rx="0.7" fill="#92400E" />
            <ellipse
              cx="0"
              cy="1.8"
              rx="3"
              ry="3.8"
              fill={b.c}
              className={b.cls}
              style={{ filter: `drop-shadow(0 0 6px ${b.glow})` }}
            />
            <circle cx="-0.9" cy="0.8" r="0.9" fill="#FFFFFF" fillOpacity="0.7" />
          </g>
        ))}
      </svg>
    );
  }

  if (ornament === "yalda") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 200 22"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[72%] max-w-[260px] h-5 overflow-visible"
      >
        {/* Subtle ruby garland line */}
        <path
          d="M28,11 Q100,14 172,11"
          fill="none"
          stroke="rgba(244,63,94,0.45)"
          strokeWidth="1.2"
        />
        {/* Left pomegranate cluster */}
        <g transform="translate(64 11)">
          <circle cx="-4" cy="0" r="3" fill="#BE123C" />
          <circle cx="1" cy="-2.2" r="2.7" fill="#E11D48" />
          <circle cx="2" cy="1.8" r="2.5" fill="#F43F5E" />
          <circle cx="-4.8" cy="-1" r="0.7" fill="#FFE4E6" />
          <circle cx="0.3" cy="-3" r="0.7" fill="#FFE4E6" />
        </g>
        {/* Center miniature watermelon wedge */}
        <g transform="translate(100 8)">
          <path d="M-13,2 A13,13 0 0,0 13,2 Z" fill="#10B981" />
          <path d="M-10.8,2 A10.8,10.8 0 0,0 10.8,2 Z" fill="#ECFDF5" />
          <path d="M-9.2,2 A9.2,9.2 0 0,0 9.2,2 Z" fill="#E11D48" />
          <circle cx="-3.6" cy="5.8" r="0.9" fill="#1F0712" />
          <circle cx="0" cy="7.2" r="0.9" fill="#1F0712" />
          <circle cx="3.6" cy="5.8" r="0.9" fill="#1F0712" />
        </g>
        {/* Right pomegranate cluster */}
        <g transform="translate(136 11)">
          <circle cx="4" cy="0" r="3" fill="#BE123C" />
          <circle cx="-1" cy="-2.2" r="2.7" fill="#E11D48" />
          <circle cx="-2" cy="1.8" r="2.5" fill="#F43F5E" />
          <circle cx="3.2" cy="-1" r="0.7" fill="#FFE4E6" />
          <circle cx="-1.7" cy="-3" r="0.7" fill="#FFE4E6" />
        </g>
      </svg>
    );
  }

  if (ornament === "nowruz") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 210 22"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[78%] max-w-[290px] h-5 overflow-visible"
      >
        {/* Delicate spring blossom branch */}
        <path
          d="M24,13 Q68,5 105,10 T186,12"
          fill="none"
          stroke="#78350F"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Tender sprouting green sabzeh blades */}
        <path d="M52,10 Q48,2 45,1 M56,9 Q58,2 62,1 M154,10 Q152,2 148,1 M158,10 Q162,3 166,2" fill="none" stroke="#4ADE80" strokeWidth="1.4" strokeLinecap="round" />
        {/* 5-petal almond/cherry blossoms */}
        {[
          { x: 74, y: 8, s: 0.9, c: "#FECDD3" },
          { x: 105, y: 9, s: 1.15, c: "#FFF1F2" },
          { x: 136, y: 10, s: 0.88, c: "#FDA4AF" },
        ].map((f) => (
          <g key={f.x} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-3.6"
                rx="2.3"
                ry="3.1"
                fill={f.c}
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="1.5" fill="#FDE047" />
          </g>
        ))}
      </svg>
    );
  }

  if (ornament === "autumn") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 200 22"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[74%] max-w-[270px] h-5 overflow-visible"
      >
        {[
          { x: 64, y: 10, r: -18, c: "#F59E0B" },
          { x: 100, y: 9, r: 6, c: "#EA580C" },
          { x: 136, y: 10, r: 22, c: "#DC2626" },
        ].map((l) => (
          <g key={l.x} transform={`translate(${l.x} ${l.y}) rotate(${l.r})`}>
            <polygon
              points="0,-7.5 2,-3 6,-4.5 4,-0.5 7,1 3,3.5 3.8,5.5 0,4 -3.8,5.5 -3,3.5 -7,1 -4,-0.5 -6,-4.5 -2,-3"
              fill={l.c}
              style={{ filter: `drop-shadow(0 1px 4px rgba(0,0,0,0.45))` }}
            />
            <line x1="0" y1="-4" x2="0" y2="7.5" stroke="#431407" strokeWidth="0.9" />
          </g>
        ))}
      </svg>
    );
  }

  if (ornament === "springRain") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 18"
        className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 w-[70%] max-w-[240px] h-4 overflow-visible"
      >
        <path
          d="M20,9 Q55,3 90,7 T160,9"
          fill="none"
          stroke="rgba(125,211,252,0.55)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {[46, 76, 108, 134].map((x, idx) => (
          <path
            key={x}
            d={`M${x},${idx % 2 === 0 ? 7 : 6} Q${x + 2.5},${idx % 2 === 0 ? 12 : 11} ${x},${idx % 2 === 0 ? 14 : 13} Q${x - 2.5},${idx % 2 === 0 ? 12 : 11} ${x},${idx % 2 === 0 ? 7 : 6} Z`}
            fill="#BAE6FD"
            fillOpacity="0.9"
          />
        ))}
      </svg>
    );
  }

  if (ornament === "chaharshanbe") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 22"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[70%] max-w-[240px] h-5 overflow-visible"
      >
        <path
          d="M40,14 Q90,17 140,14"
          fill="none"
          stroke="rgba(249,115,22,0.5)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {[66, 90, 114].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? 10 : 12}) scale(${i === 1 ? 1.15 : 0.85})`} className="animate-ember-flicker">
            <path d="M0,-9 C4,-3 5,1 0,4 C-5,1 -4,-3 0,-9 Z" fill="#F97316" style={{ filter: "drop-shadow(0 0 6px rgba(249,115,22,0.9))" }} />
            <path d="M0,-5.5 C2.2,-1.8 2.6,0.6 0,2.4 C-2.6,0.6 -2.2,-1.8 0,-5.5 Z" fill="#FDE047" />
          </g>
        ))}
      </svg>
    );
  }

  if (ornament === "ramadan") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 200 24"
        className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-[76%] max-w-[260px] h-6 overflow-visible"
      >
        {/* Left & right gently swaying lanterns */}
        {[50, 150].map((x) => (
          <g key={x} transform={`translate(${x} 6)`}>
            <g className="animate-lantern-sway">
              <line x1="0" y1="0" x2="0" y2="5" stroke="#FBBF24" strokeWidth="1" />
              <path d="M-3.5,5 L3.5,5 L4.5,10 L0,14 L-4.5,10 Z" fill="#F59E0B" style={{ filter: "drop-shadow(0 0 5px rgba(251,191,36,0.85))" }} />
              <ellipse cx="0" cy="8.5" rx="1.6" ry="2.2" fill="#FEF3C7" />
            </g>
          </g>
        ))}
        {/* Center golden crescent */}
        <g transform="translate(100 6)">
          <path
            d="M2,-6 A6.5,6.5 0 1,0 2,7 A5.2,5.2 0 1,1 2,-6 Z"
            fill="#FCD34D"
            style={{ filter: "drop-shadow(0 0 6px rgba(252,211,77,0.85))" }}
          />
        </g>
      </svg>
    );
  }

  if (ornament === "summer") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 flex items-center gap-4"
      >
        <span className="h-2 w-2 rounded-full bg-lime-300 animate-bulb-a shadow-[0_0_10px_rgba(190,242,100,0.95)]" />
        <span className="h-1.5 w-8 rounded-full bg-gradient-to-r from-emerald-400/50 via-yellow-200/80 to-lime-400/50" />
        <span className="h-2 w-2 rounded-full bg-yellow-300 animate-bulb-c shadow-[0_0_10px_rgba(253,224,71,0.95)]" />
      </div>
    );
  }

  if (ornament === "ocean") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 flex items-center gap-2"
      >
        <span className="h-1.5 w-1.5 rounded-full border border-cyan-300/90 shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
        <span className="h-1 w-12 rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-teal-400 opacity-90 shadow-[0_0_10px_rgba(34,211,238,0.75)]" />
        <span className="h-2 w-2 rounded-full border border-sky-200/90 shadow-[0_0_6px_rgba(125,211,252,0.8)]" />
      </div>
    );
  }

  return null;
}
