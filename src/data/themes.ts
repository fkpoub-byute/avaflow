import type { DotShape, LedColorId, SeasonalThemeId } from "../types/app";

export type ParticleKind =
  | "none"
  | "snow"
  | "christmas"
  | "yalda"
  | "blossom"
  | "rain"
  | "embers"
  | "leaves"
  | "fireflies"
  | "lanterns"
  | "bubbles"
  | "motes"
  | "aurora"
  | "scan";

export interface SeasonalThemeSpec {
  id: SeasonalThemeId;
  name: string;
  subtitle: string;
  islandBg: string;
  islandBorder: string;
  islandTopGlow: string;
  desktopDarkBg: string;
  desktopLightBg: string;
  defaultLed: LedColorId;
  defaultDotShape: DotShape;
  accentHex: string;
  accentSecondary: string;
  blushColor: string;
  particleKind: ParticleKind;
  particleColors: string[];
  swatch: string[];
  ornament?:
    | "none"
    | "snowcap"
    | "christmas"
    | "yalda"
    | "nowruz"
    | "springRain"
    | "chaharshanbe"
    | "autumn"
    | "summer"
    | "ramadan"
    | "ocean";
}

export const SEASONAL_THEMES: Record<SeasonalThemeId, SeasonalThemeSpec> = {
  obsidian: {
    id: "obsidian",
    name: "مینیمال ابسیدین",
    subtitle: "ساده، سریع و کلاسیک",
    islandBg: "#06070A",
    islandBorder: "rgba(255, 255, 255, 0.12)",
    islandTopGlow: "rgba(148, 163, 184, 0.12)",
    desktopDarkBg: "radial-gradient(ellipse 80% 42% at 50% 0%, rgba(148,163,184,0.12), transparent 72%), #0B0D12",
    desktopLightBg: "radial-gradient(ellipse 80% 42% at 50% 0%, rgba(15,23,42,0.06), transparent 70%), #EDF0F5",
    defaultLed: "ice",
    defaultDotShape: "circle",
    accentHex: "#F4F7FB",
    accentSecondary: "#94A3B8",
    blushColor: "#FB7185",
    particleKind: "none",
    particleColors: ["#ffffff"],
    swatch: ["#06070A", "#F4F7FB", "#64748B"],
    ornament: "none",
  },
  snow: {
    id: "snow",
    name: "زمستانی برفی",
    subtitle: "دانه‌های کریستالی برف و قندیل یخی",
    islandBg: "#070B12",
    islandBorder: "rgba(186, 230, 253, 0.30)",
    islandTopGlow: "rgba(125, 211, 252, 0.24)",
    desktopDarkBg: "radial-gradient(ellipse 85% 48% at 50% 0%, rgba(125,211,252,0.18), transparent 72%), linear-gradient(180deg, #09111E 0%, #070B12 100%)",
    desktopLightBg: "radial-gradient(ellipse 85% 48% at 50% 0%, rgba(14,165,233,0.15), transparent 72%), linear-gradient(180deg, #E0F2FE 0%, #F1F5F9 100%)",
    defaultLed: "nordic",
    defaultDotShape: "circle",
    accentHex: "#7DD3FC",
    accentSecondary: "#E0F2FE",
    blushColor: "#93C5FD",
    particleKind: "snow",
    particleColors: ["#FFFFFF", "#E0F2FE", "#BAE6FD"],
    swatch: ["#071220", "#7DD3FC", "#E0F2FE"],
    ornament: "snowcap",
  },
  christmas: {
    id: "christmas",
    name: "کریسمسی",
    subtitle: "ریسه چراغانی، کاج و ستاره طلایی",
    islandBg: "#06110D",
    islandBorder: "rgba(251, 191, 36, 0.34)",
    islandTopGlow: "rgba(239, 68, 68, 0.2)",
    desktopDarkBg: "radial-gradient(ellipse 75% 44% at 28% 0%, rgba(220,38,38,0.16), transparent 65%), radial-gradient(ellipse 75% 44% at 72% 0%, rgba(16,185,129,0.18), transparent 65%), #07120E",
    desktopLightBg: "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(22,163,74,0.13), transparent 70%), linear-gradient(180deg, #F0FDF4 0%, #FEF2F2 100%)",
    defaultLed: "amber",
    defaultDotShape: "squircle",
    accentHex: "#FBBF24",
    accentSecondary: "#EF4444",
    blushColor: "#F87171",
    particleKind: "christmas",
    particleColors: ["#FFFFFF", "#FDE68A", "#FCA5A5", "#6EE7B7"],
    swatch: ["#064E3B", "#DC2626", "#FBBF24"],
    ornament: "christmas",
  },
  yalda: {
    id: "yalda",
    name: "شب یلدا",
    subtitle: "انار یاقوتی، قاچ هندوانه و نور شمع",
    islandBg: "#12070C",
    islandBorder: "rgba(244, 63, 94, 0.34)",
    islandTopGlow: "rgba(244, 63, 94, 0.24)",
    desktopDarkBg: "radial-gradient(ellipse 80% 48% at 50% 0%, rgba(225,29,72,0.22), transparent 70%), radial-gradient(ellipse 65% 40% at 85% 100%, rgba(16,185,129,0.14), transparent 65%), #10060B",
    desktopLightBg: "radial-gradient(ellipse 80% 48% at 50% 0%, rgba(244,63,94,0.15), transparent 72%), linear-gradient(180deg, #FFF1F2 0%, #ECFDF5 100%)",
    defaultLed: "crimson",
    defaultDotShape: "diamond",
    accentHex: "#F43F5E",
    accentSecondary: "#34D399",
    blushColor: "#FB7185",
    particleKind: "yalda",
    particleColors: ["#E11D48", "#FB7185", "#FDE047", "#10B981"],
    swatch: ["#1F0712", "#E11D48", "#10B981"],
    ornament: "yalda",
  },
  nowruz: {
    id: "nowruz",
    name: "نوروز بهاری",
    subtitle: "شاخه شکوفه بادام، سبزه و فیروزه",
    islandBg: "#061010",
    islandBorder: "rgba(45, 212, 191, 0.34)",
    islandTopGlow: "rgba(253, 164, 175, 0.24)",
    desktopDarkBg: "radial-gradient(ellipse 75% 46% at 25% 0%, rgba(45,212,191,0.18), transparent 68%), radial-gradient(ellipse 75% 46% at 75% 0%, rgba(251,113,133,0.14), transparent 68%), #071211",
    desktopLightBg: "radial-gradient(ellipse 80% 48% at 50% 0%, rgba(20,184,166,0.15), transparent 72%), linear-gradient(180deg, #ECFEFF 0%, #FFF1F2 100%)",
    defaultLed: "turquoise",
    defaultDotShape: "circle",
    accentHex: "#2DD4BF",
    accentSecondary: "#FDA4AF",
    blushColor: "#FDA4AF",
    particleKind: "blossom",
    particleColors: ["#FECDD3", "#FDA4AF", "#FFF1F2", "#86EFAC"],
    swatch: ["#0D9488", "#FDA4AF", "#86EFAC"],
    ornament: "nowruz",
  },
  springRain: {
    id: "springRain",
    name: "باران بهاری",
    subtitle: "قطره‌های باران و موج‌های ظریف",
    islandBg: "#060D14",
    islandBorder: "rgba(125, 211, 252, 0.28)",
    islandTopGlow: "rgba(56, 189, 248, 0.2)",
    desktopDarkBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(56,189,248,0.16), transparent 70%), radial-gradient(ellipse 70% 40% at 80% 100%, rgba(45,212,191,0.1), transparent 65%), #070E16",
    desktopLightBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(14,165,233,0.14), transparent 72%), linear-gradient(180deg, #E0F2FE 0%, #F0FDFA 100%)",
    defaultLed: "nordic",
    defaultDotShape: "circle",
    accentHex: "#38BDF8",
    accentSecondary: "#6EE7B7",
    blushColor: "#7DD3FC",
    particleKind: "rain",
    particleColors: ["#BAE6FD", "#7DD3FC", "#A7F3D0"],
    swatch: ["#0C4A6E", "#38BDF8", "#6EE7B7"],
    ornament: "springRain",
  },
  chaharshanbe: {
    id: "chaharshanbe",
    name: "چهارشنبه‌سوری",
    subtitle: "شعله‌های طلایی، اخگر و شب آبی",
    islandBg: "#120806",
    islandBorder: "rgba(251, 146, 60, 0.36)",
    islandTopGlow: "rgba(249, 115, 22, 0.26)",
    desktopDarkBg: "radial-gradient(ellipse 75% 44% at 50% 100%, rgba(234,88,12,0.22), transparent 68%), radial-gradient(ellipse 80% 44% at 50% 0%, rgba(30,58,138,0.24), transparent 70%), #0A0812",
    desktopLightBg: "radial-gradient(ellipse 80% 44% at 50% 0%, rgba(249,115,22,0.16), transparent 72%), linear-gradient(180deg, #FFF7ED 0%, #FEF2F2 100%)",
    defaultLed: "amber",
    defaultDotShape: "diamond",
    accentHex: "#F97316",
    accentSecondary: "#FDE047",
    blushColor: "#FB923C",
    particleKind: "embers",
    particleColors: ["#FDE047", "#FBBF24", "#F97316", "#EF4444"],
    swatch: ["#1E1B4B", "#EA580C", "#FDE047"],
    ornament: "chaharshanbe",
  },
  autumn: {
    id: "autumn",
    name: "پاییز برگ‌ریز",
    subtitle: "برگ‌های افرا، کهربا و باد پاییزی",
    islandBg: "#120A06",
    islandBorder: "rgba(234, 88, 12, 0.34)",
    islandTopGlow: "rgba(249, 115, 22, 0.24)",
    desktopDarkBg: "radial-gradient(ellipse 80% 46% at 25% 0%, rgba(234,88,12,0.20), transparent 68%), radial-gradient(ellipse 70% 44% at 80% 100%, rgba(180,83,9,0.16), transparent 65%), #0F0805",
    desktopLightBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(249,115,22,0.15), transparent 72%), linear-gradient(180deg, #FFF7ED 0%, #FEE2E2 100%)",
    defaultLed: "amber",
    defaultDotShape: "squircle",
    accentHex: "#F97316",
    accentSecondary: "#DC2626",
    blushColor: "#FB923C",
    particleKind: "leaves",
    particleColors: ["#F97316", "#D97706", "#EA580C", "#B91C1C", "#FACC15"],
    swatch: ["#431407", "#EA580C", "#F59E0B"],
    ornament: "autumn",
  },
  summer: {
    id: "summer",
    name: "شب تابستانی",
    subtitle: "کرم‌های شب‌تاب و نسیم سبز گرم",
    islandBg: "#060F0D",
    islandBorder: "rgba(163, 230, 53, 0.26)",
    islandTopGlow: "rgba(250, 204, 21, 0.16)",
    desktopDarkBg: "radial-gradient(ellipse 78% 46% at 30% 0%, rgba(16,185,129,0.16), transparent 68%), radial-gradient(ellipse 72% 40% at 75% 100%, rgba(163,230,53,0.1), transparent 65%), #050C0B",
    desktopLightBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(132,204,22,0.14), transparent 72%), linear-gradient(180deg, #F7FEE7 0%, #ECFDF5 100%)",
    defaultLed: "emerald",
    defaultDotShape: "circle",
    accentHex: "#BEF264",
    accentSecondary: "#FDE047",
    blushColor: "#A3E635",
    particleKind: "fireflies",
    particleColors: ["#FEF08A", "#BEF264", "#FDE047", "#6EE7B7"],
    swatch: ["#052E16", "#84CC16", "#FDE047"],
    ornament: "summer",
  },
  ramadan: {
    id: "ramadan",
    name: "مهتاب و فانوس",
    subtitle: "هلال طلایی، فانوس شب و آسمان لاجوردی",
    islandBg: "#070914",
    islandBorder: "rgba(251, 191, 36, 0.30)",
    islandTopGlow: "rgba(251, 191, 36, 0.18)",
    desktopDarkBg: "radial-gradient(ellipse 78% 44% at 50% 0%, rgba(251,191,36,0.14), transparent 68%), radial-gradient(ellipse 80% 48% at 50% 100%, rgba(55,48,163,0.2), transparent 70%), #070A16",
    desktopLightBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(245,158,11,0.14), transparent 72%), linear-gradient(180deg, #EEF2FF 0%, #FFFBEB 100%)",
    defaultLed: "amber",
    defaultDotShape: "diamond",
    accentHex: "#FCD34D",
    accentSecondary: "#818CF8",
    blushColor: "#FBBF24",
    particleKind: "lanterns",
    particleColors: ["#FDE68A", "#FBBF24", "#C7D2FE"],
    swatch: ["#1E1B4B", "#FBBF24", "#818CF8"],
    ornament: "ramadan",
  },
  ocean: {
    id: "ocean",
    name: "شب‌تاب اقیانوسی",
    subtitle: "آرامش عمیق آبی و حباب‌های نورانی",
    islandBg: "#040B11",
    islandBorder: "rgba(56, 189, 248, 0.28)",
    islandTopGlow: "rgba(34, 211, 238, 0.20)",
    desktopDarkBg: "radial-gradient(ellipse 78% 48% at 50% 0%, rgba(14,165,233,0.18), transparent 70%), radial-gradient(ellipse 65% 42% at 20% 100%, rgba(45,212,191,0.12), transparent 65%), #03090E",
    desktopLightBg: "radial-gradient(ellipse 80% 46% at 50% 0%, rgba(6,182,212,0.14), transparent 72%), linear-gradient(180deg, #ECFEFF 0%, #E0F2FE 100%)",
    defaultLed: "turquoise",
    defaultDotShape: "circle",
    accentHex: "#22D3EE",
    accentSecondary: "#38BDF8",
    blushColor: "#67E8F9",
    particleKind: "bubbles",
    particleColors: ["#67E8F9", "#38BDF8", "#2DD4BF", "#BAE6FD"],
    swatch: ["#082F49", "#0284C7", "#22D3EE"],
    ornament: "ocean",
  },
  sunset: {
    id: "sunset",
    name: "غروب طلایی",
    subtitle: "گرمای مس، کهربا و آرامش عصر",
    islandBg: "#120A07",
    islandBorder: "rgba(251, 146, 60, 0.28)",
    islandTopGlow: "rgba(251, 146, 60, 0.18)",
    desktopDarkBg: "radial-gradient(ellipse 85% 48% at 50% 0%, rgba(249,115,22,0.16), transparent 72%), #110A07",
    desktopLightBg: "radial-gradient(ellipse 85% 48% at 50% 0%, rgba(251,146,60,0.16), transparent 72%), linear-gradient(180deg, #FFF7ED 0%, #FEF3C7 100%)",
    defaultLed: "amber",
    defaultDotShape: "squircle",
    accentHex: "#FB923C",
    accentSecondary: "#FDE047",
    blushColor: "#FB923C",
    particleKind: "motes",
    particleColors: ["#FDE68A", "#FDBA74", "#FB923C"],
    swatch: ["#1C0F0A", "#F97316", "#FDE047"],
    ornament: "none",
  },
  aurora: {
    id: "aurora",
    name: "شفق قطبی",
    subtitle: "سبز شمالی، بنفش شب و درخشش نرم",
    islandBg: "#060B11",
    islandBorder: "rgba(52, 211, 153, 0.28)",
    islandTopGlow: "rgba(139, 92, 246, 0.2)",
    desktopDarkBg: "radial-gradient(ellipse 80% 45% at 30% 0%, rgba(16,185,129,0.16), transparent 66%), radial-gradient(ellipse 80% 45% at 75% 0%, rgba(139,92,246,0.16), transparent 66%), #050911",
    desktopLightBg: "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(16,185,129,0.14), transparent 70%), linear-gradient(180deg, #ECFDF5 0%, #F5F3FF 100%)",
    defaultLed: "emerald",
    defaultDotShape: "circle",
    accentHex: "#34D399",
    accentSecondary: "#A78BFA",
    blushColor: "#C4B5FD",
    particleKind: "aurora",
    particleColors: ["#6EE7B7", "#A78BFA", "#7DD3FC"],
    swatch: ["#052E16", "#34D399", "#A78BFA"],
    ornament: "none",
  },
  retro: {
    id: "retro",
    name: "رترو ترمینال",
    subtitle: "حس مانیتور نقطه‌ای کلاسیک",
    islandBg: "#050A06",
    islandBorder: "rgba(74, 222, 128, 0.28)",
    islandTopGlow: "rgba(74, 222, 128, 0.14)",
    desktopDarkBg: "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(34,197,94,0.12), transparent 70%), #050906",
    desktopLightBg: "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(34,197,94,0.1), transparent 70%), #F0FDF4",
    defaultLed: "emerald",
    defaultDotShape: "squircle",
    accentHex: "#4ADE80",
    accentSecondary: "#86EFAC",
    blushColor: "#4ADE80",
    particleKind: "scan",
    particleColors: ["#4ADE80", "#86EFAC"],
    swatch: ["#050A06", "#22C55E", "#86EFAC"],
    ornament: "none",
  },
};

export const THEME_LIST: SeasonalThemeSpec[] = Object.values(SEASONAL_THEMES);
