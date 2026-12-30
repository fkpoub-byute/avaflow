/**
 * Instant, offline, zero-token Persian typography normalizer & text helpers.
 */
export function normalizePersianText(input: string): string {
  if (!input) return input;

  // Protect URLs, emails, and inline code so punctuation/spacing rules never corrupt them
  const protectedTokens: string[] = [];
  let out = input.replace(
    /https?:\/\/[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    (match) => {
      const token = `\uE000${protectedTokens.length}\uE001`;
      protectedTokens.push(match);
      return token;
    },
  );

  out = out
    // Standardize Arabic letters to Persian
    .replace(/\u064a/g, "ی")
    .replace(/\u0649/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/\u0629/g, "ه")
    .replace(/\u06c0/g, "ه\u200cی")
    // Normalize horizontal spaces & punctuation spacing
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([،؛؟!.])/g, "$1")
    .replace(/([،؛؟!])([^\s\d،؛؟!.)\]"»\uE001])/g, "$1 $2");

  // Half-space (ZWNJ) for verb prefixes: می / نمی
  out = out.replace(
    /(^|[\s\u200c(«])(ن?می)\s+(?=[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])/g,
    "$1$2\u200c",
  );

  // Half-space for plural & comparative suffixes
  out = out.replace(
    /([آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])\s+(ها(?:ی(?:ی|م|ت|ش|مان|تان|شان)?)?|تر(?:ین)?)(?=[\s،؛؟!.)\]»]|$)/g,
    "$1\u200c$2",
  );

  // Half-space for vowel-final clitics after ه (e.g. خانه ام -> خانه‌ام)
  out = out.replace(
    /([ه])\s+(ای|ام|ات|اش|اند)(?=[\s،؛؟!.)\]»]|$)/g,
    "$1\u200c$2",
  );

  // Clean duplicate ZWNJs and spaces adjacent to ZWNJ
  out = out
    .replace(/\u200c{2,}/g, "\u200c")
    .replace(/[ \t]*\u200c[ \t]*/g, "\u200c");

  // Remove stray spaces between Persian and Latin words where needed? Keep single clean space
  out = out
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Restore protected URLs and emails
  if (protectedTokens.length > 0) {
    out = out.replace(/\uE000(\d+)\uE001/g, (_m, idx) => protectedTokens[Number(idx)] ?? "");
  }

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
