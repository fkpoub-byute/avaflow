/**
 * Core lightweight Persian/English text-polishing utilities tailored to Ava Flow's
 * voice-to-text & dictation workflow. Zero dependencies, pure client-side.
 */

const EN_TO_FA_KEYMAP: Record<string, string> = {
  q: "ض", w: "ص", e: "ث", r: "ق", t: "ف", y: "غ", u: "ع", i: "ه", o: "خ", p: "ح",
  "[": "ج", "]": "چ", "\\": "پ",
  a: "ش", s: "س", d: "ی", f: "ب", g: "ل", h: "ا", j: "ت", k: "ن", l: "م", ";": "ک", "'": "گ",
  z: "ظ", x: "ط", c: "ز", v: "ر", b: "ذ", n: "د", m: "ئ", ",": "و", ".": ".", "/": "/",
  H: "آ", C: "ژ",
};

const FA_TO_EN_KEYMAP: Record<string, string> = {};
for (const [en, fa] of Object.entries(EN_TO_FA_KEYMAP)) {
  if (!FA_TO_EN_KEYMAP[fa]) FA_TO_EN_KEYMAP[fa] = en;
}

const EN_DIGITS = "0123456789";
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Detect whether input text is mostly Persian/Arabic script vs Latin. */
export function isMostlyPersian(text: string): boolean {
  const fa = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  return fa >= en;
}

/** Fix accidentally typed wrong keyboard layout (e.g. "sghl" ⇄ "سلام"). */
export function fixKeyboardLayout(input: string): { output: string; direction: "en-to-fa" | "fa-to-en" } {
  const toEnglish = isMostlyPersian(input);
  const map = toEnglish ? FA_TO_EN_KEYMAP : EN_TO_FA_KEYMAP;
  let output = "";
  for (const ch of input) {
    output += map[ch] ?? ch;
  }
  return {
    output,
    direction: toEnglish ? "fa-to-en" : "en-to-fa",
  };
}

/** Normalize Arabic ي / ك / ة forms to standard Persian ی / ک / ه. */
export function normalizePersianLetters(input: string): string {
  return input
    .replace(/\u064A/g, "ی") // Arabic Yeh -> Persian Yeh
    .replace(/\u0649/g, "ی") // Alef Maksura -> Persian Yeh
    .replace(/\u0643/g, "ک") // Arabic Kaf -> Persian Kaf
    .replace(/\u0629/g, "ه") // Teh Marbuta -> Heh
    .replace(/\u06C0/g, "ه\u200Cی");
}

/** Apply clean Persian ZWNJ (نیم‌فاصله) rules to common prefixes/suffixes. */
export function fixPersianHalfSpaces(input: string): string {
  const zwnj = "\u200C";
  return input
    // Verb prefixes: می / نمی
    .replace(/(^|\s)(ن?می)\s+(?=[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])/g, `$1$2${zwnj}`)
    // Plural suffix: ها / های / هایم / هایت / هایش / هایمان / هایتان / هایشان
    .replace(/([آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])\s+(ها(?:ی(?:م|ت|ش|مان|تان|شان)?)?)(?=[\s.,،؛:!?؟)\]]|$)/g, `$1${zwnj}$2`)
    // Comparative suffixes: تر / ترین
    .replace(/([آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])\s+(ترین?)(?=[\s.,،؛:!?؟)\]]|$)/g, `$1${zwnj}$2`)
    // Common short suffixes after vowels/consonants: ای / ام / ات / اش
    .replace(/([ه])\s+(ای|ام|ات|اش|اند)(?=[\s.,،؛:!?؟)\]]|$)/g, `$1${zwnj}$2`)
    // Remove duplicate ZWNJs or spaces around ZWNJ
    .replace(/\u200C{2,}/g, zwnj)
    .replace(/\s*\u200C\s*/g, zwnj);
}

/** Convert digits to Persian (۰-۹) or English (0-9). */
export function convertDigits(input: string, target: "fa" | "en"): string {
  if (target === "fa") {
    return input
      .replace(/[0-9]/g, (d) => FA_DIGITS[EN_DIGITS.indexOf(d)] ?? d)
      .replace(/[٠-٩]/g, (d) => FA_DIGITS[AR_DIGITS.indexOf(d)] ?? d);
  }
  return input
    .replace(/[۰-۹]/g, (d) => EN_DIGITS[FA_DIGITS.indexOf(d)] ?? d)
    .replace(/[٠-٩]/g, (d) => EN_DIGITS[AR_DIGITS.indexOf(d)] ?? d);
}

/** Collapse duplicate spaces, normalize line breaks, and tidy punctuation spacing. */
export function cleanWhitespaceAndPunctuation(input: string): string {
  return input
    .replace(/[ \t]+/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/ +([.,،؛:!?؟])/g, "$1")
    .replace(/([.,،؛:!?؟])(?=[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیA-Za-z])/g, "$1 ")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim();
}

/** One-click full Persian dictation polish pipeline. */
export function polishPersianText(input: string): string {
  return cleanWhitespaceAndPunctuation(
    fixPersianHalfSpaces(convertDigits(normalizePersianLetters(input), "fa")),
  );
}

/** Lightweight text stats for dictation editing. */
export function getTextStats(input: string): { words: number; chars: number; readSec: number } {
  const trimmed = input.trim();
  if (!trimmed) return { words: 0, chars: 0, readSec: 0 };
  const words = trimmed.split(/\s+/).length;
  return {
    words,
    chars: input.length,
    readSec: Math.max(1, Math.round((words / 160) * 60)),
  };
}

export interface VocabularyRule {
  id: string;
  from: string;
  to: string;
  enabled: boolean;
}

/**
 * Apply personal auto-replace dictionary rules (literal, longest-first)
 * so repeated speech-to-text misrecognitions are fixed in one pass.
 */
export function applyVocabularyRules(input: string, rules: VocabularyRule[]): string {
  if (!input || !rules.length) return input;
  const active = rules
    .filter((r) => r.enabled && r.from.trim().length > 0)
    .sort((a, b) => b.from.trim().length - a.from.trim().length);
  let output = input;
  for (const rule of active) {
    const needle = rule.from.trim();
    if (!needle || needle === rule.to) continue;
    output = output.split(needle).join(rule.to);
  }
  return output;
}

