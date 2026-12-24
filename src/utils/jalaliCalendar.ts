import type { SeasonalThemeId } from "../types/app";

export interface JalaliDateInfo {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  monthName: string;
  weekdayName: string;
  formatted: string; // e.g. «۳ دی ۱۴۰۵»
  season: "spring" | "summer" | "autumn" | "winter";
  seasonLabel: string;
  eventId: "nowruz" | "chaharshanbe" | "yalda" | "christmas" | "ramadan" | null;
  eventLabel: string | null;
  recommendedThemeId: SeasonalThemeId;
  reason: string;
}

const PERSIAN_MONTHS = [
  "",
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function toAsciiDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

function getNumericParts(date: Date, calendar: string): { year: number; month: number; day: number } | null {
  try {
    const parts = new Intl.DateTimeFormat(`en-US-u-ca-${calendar}`, {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const y = Number(toAsciiDigits(parts.find((p) => p.type === "year")?.value || "0"));
    const m = Number(toAsciiDigits(parts.find((p) => p.type === "month")?.value || "0"));
    const d = Number(toAsciiDigits(parts.find((p) => p.type === "day")?.value || "0"));
    if (!y || !m || !d) return null;
    return { year: y, month: m, day: d };
  } catch {
    return null;
  }
}

/**
 * Computes the current Persian (Solar Hijri / Jalali) date, season, and active
 * cultural/holiday event so Ava Flow can automatically adapt its seasonal theme.
 */
export function getJalaliCalendarState(date: Date = new Date()): JalaliDateInfo {
  const j = getNumericParts(date, "persian") || { year: 1405, month: 10, day: 1 };
  const h = getNumericParts(date, "islamic");
  const gMonth = date.getMonth() + 1;
  const gDay = date.getDate();

  let weekdayName = "";
  try {
    weekdayName = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(date);
  } catch {
    weekdayName = "";
  }

  let formatted = `${j.day} ${PERSIAN_MONTHS[j.month] || ""} ${j.year}`;
  try {
    formatted = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    // keep fallback
  }

  // Season determination from Solar Hijri month
  let season: JalaliDateInfo["season"] = "winter";
  let seasonLabel = "زمستان";
  let seasonTheme: SeasonalThemeId = "snow";

  if (j.month >= 1 && j.month <= 3) {
    season = "spring";
    seasonLabel = "بهار";
    seasonTheme = "springRain";
  } else if (j.month >= 4 && j.month <= 6) {
    season = "summer";
    seasonLabel = "تابستان";
    seasonTheme = "summer";
  } else if (j.month >= 7 && j.month <= 9) {
    season = "autumn";
    seasonLabel = "پاییز";
    seasonTheme = "autumn";
  } else {
    season = "winter";
    seasonLabel = "زمستان";
    seasonTheme = "snow";
  }

  // Event detection (takes precedence over season)
  let eventId: JalaliDateInfo["eventId"] = null;
  let eventLabel: string | null = null;
  let recommendedThemeId: SeasonalThemeId = seasonTheme;
  let reason = `فصل ${seasonLabel}`;

  if (j.month === 1 && j.day >= 1 && j.day <= 13) {
    eventId = "nowruz";
    eventLabel = "جشن نوروز";
    recommendedThemeId = "nowruz";
    reason = "نوروز باستانی (۱ تا ۱۳ فروردین)";
  } else if (j.month === 9 && (j.day === 29 || j.day === 30)) {
    eventId = "yalda";
    eventLabel = "شب یلدا";
    recommendedThemeId = "yalda";
    reason = "شب یلدا و بلندترین شب سال";
  } else if (j.month === 12 && j.day >= 22 && j.day <= 29 && date.getDay() === 2) {
    // Last Tuesday evening of Esfand (Chaharshanbe Suri)
    eventId = "chaharshanbe";
    eventLabel = "چهارشنبه‌سوری";
    recommendedThemeId = "chaharshanbe";
    reason = "جشن چهارشنبه‌سوری";
  } else if (gMonth === 12 && gDay >= 23 && gDay <= 26) {
    eventId = "christmas";
    eventLabel = "کریسمس";
    recommendedThemeId = "christmas";
    reason = "ایام کریسمس و سال نو میلادی";
  } else if (h && h.month === 9) {
    eventId = "ramadan";
    eventLabel = "ماه رمضان";
    recommendedThemeId = "ramadan";
    reason = "ماه مبارک رمضان (مهتاب و فانوس)";
  }

  return {
    year: j.year,
    month: j.month,
    day: j.day,
    monthName: PERSIAN_MONTHS[j.month] || "",
    weekdayName,
    formatted,
    season,
    seasonLabel,
    eventId,
    eventLabel,
    recommendedThemeId,
    reason,
  };
}
