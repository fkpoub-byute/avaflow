/**
 * Instant, offline, zero-token Persian typography normalizer & text helpers.
 */
export function normalizePersianText(input: string): string {
  if (!input) return input;
  let out = input
    // Standardize Arabic letters to Persian
    .replace(/\u064a/g, "ی")
    .replace(/\u0649/g, "ی")
    .replace(/\u0643/g, "ک")
    // Normalize Arabic punctuation spaces
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([،؛؟!.])/g, "$1")
    .replace(/([،؛؟!])([^\s\d،؛؟!.)\]"»])/g, "$1 $2");

  // Half-space (ZWNJ) for common prefixes: می / نمی
  out = out.replace(/(^|[\s\u200c(«])(ن?می)\s+([آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])/g, "$1$2\u200c$3");

  // Half-space for common suffixes: ها / های / هایی / هایم / هایت / هایش / تر / ترین
  out = out.replace(
    /([آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])\s+(ها(?:ی(?:ی|م|ت|ش|مان|تان|شان)?)?|تر(?:ین)?)(?=[\s،؛؟!.)\]»]|$)/g,
    "$1\u200c$2",
  );

  // Clean stray spaces around newlines and trim lines
  out = out
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return out;
}

export function estimateReadingTimeLabel(wordCount: number): string {
  if (wordCount <= 0) return "";
  const mins = Math.max(1, Math.round(wordCount / 180));
  return wordCount < 45 ? "کمتر از ۱ دقیقه" : `~${mins} دقیقه مطالعه`;
}

/**
 * Removes stray ASR metadata tags such as `language Persian<asr_text>`,
 * Whisper tokens `<|fa|>`, `[BLANK_AUDIO]`, and leading language headers.
 */
export function cleanTranscriptText(raw: string): string {
  let out = String(raw || "");
  if (!out) return "";

  const asrIdx = out.toLowerCase().lastIndexOf("<asr_text>");
  if (asrIdx !== -1) {
    out = out.slice(asrIdx + "<asr_text>".length);
  }

  out = out
    .replace(/<\/?asr_text>/gi, "")
    .replace(/<\|[^|]*\|>/g, "")
    .replace(/^\s*(?:detected\s+)?language\s*[:=]?\s*[A-Za-z_-]+\s*(?:<[^>]+>)?\s*[:\-]?\s*/i, "")
    .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER|NOISE)\]/gi, "")
    .replace(/\((?:music|silence|applause|laughter|noise)\)/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  return out;
}

/**
 * Optional spoken punctuation converter for Persian and English dictation.
 */
export function applyVoicePunctuation(input: string): string {
  if (!input) return input;
  return input
    .replace(/\s+(?:خط\s+جدید|خط\s+بعدی|سر\s+خط|new\s+line)\s*/gi, "\n")
    .replace(/\s+(?:پاراگراف\s+جدید|new\s+paragraph)\s*/gi, "\n\n")
    .replace(/\s+(?:علامت\s+س[ؤو]ال|question\s+mark)(?=\s|$)/gi, "؟")
    .replace(/\s+(?:علامت\s+تعجب|exclamation\s+mark)(?=\s|$)/gi, "!")
    .replace(/\s+(?:دو\s+نقطه|colon)(?=\s|$)/gi, ":")
    .replace(/\s+(?:نقطه\s+ویرگول|semicolon)(?=\s|$)/gi, "؛")
    .replace(/\s+(?:ویرگول|کاما|comma)(?=\s|$)/gi, "،")
    .replace(/\s+(?:نقطه|period|full\s+stop)(?=\s|$)/gi, ".")
    .replace(/[ \t]+([،؛؟!.])/g, "$1")
    .replace(/([،؛؟!])([^\s\d،؛؟!.\n])/g, "$1 $2")
    .trim();
}
