import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  BookOpen,
  Check,
  Copy,
  Eraser,
  FileText,
  Pin,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { copyToClipboard } from "../../utils/clipboard";
import {
  applyVocabularyRules,
  cleanWhitespaceAndPunctuation,
  convertDigits,
  fixKeyboardLayout,
  fixPersianHalfSpaces,
  getTextStats,
  normalizePersianLetters,
  polishPersianText,
  type VocabularyRule,
} from "../../utils/textPolish";

type TextLabSection = "polish" | "snippets" | "vocab";

interface SnippetItem {
  id: string;
  title: string;
  body: string;
  pinned?: boolean;
}

interface ToolsTabProps {
  currentText: string;
  onApplyText: (text: string) => void;
  onNotify: (msg: string) => void;
  isLightSurface?: boolean;
}

const SNIPPETS_KEY = "ava_snippets_v1";
const VOCAB_KEY = "ava_vocab_v1";

const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: "snip-greet",
    title: "شروع ایمیل رسمی",
    body: "سلام و وقت بخیر،\nامیدوارم حال شما خوب باشد. در خصوص موضوع مطرح‌شده:",
    pinned: true,
  },
  {
    id: "snip-thanks",
    title: "تشکر و پایان پیام",
    body: "ممنون از همراهی و پاسخگویی سریع شما. در صورت نیاز به اطلاعات بیشتر در خدمتم.",
  },
  {
    id: "snip-summary",
    title: "دستور خلاصه‌سازی",
    body: "لطفاً متن زیر را به صورت خلاصه، شفاف و در چند نکته کلیدی بازنویسی کن:\n",
  },
];

const DEFAULT_VOCAB: VocabularyRule[] = [
  { id: "voc-avaflow", from: "اوا فلو", to: "آوا فلو", enabled: true },
  { id: "voc-github", from: "گیت هاب", to: "GitHub", enabled: true },
  { id: "voc-gpt", from: "جی پی تی", to: "GPT", enabled: true },
  { id: "voc-tgweb", from: "تلگرام وب", to: "Telegram Web", enabled: true },
];

function loadSnippets(): SnippetItem[] {
  try {
    const raw = window.localStorage.getItem(SNIPPETS_KEY);
    if (!raw) return DEFAULT_SNIPPETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SNIPPETS;
  } catch {
    return DEFAULT_SNIPPETS;
  }
}

function loadVocab(): VocabularyRule[] {
  try {
    const raw = window.localStorage.getItem(VOCAB_KEY);
    if (!raw) return DEFAULT_VOCAB;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_VOCAB;
  } catch {
    return DEFAULT_VOCAB;
  }
}

export function ToolsTab({
  currentText,
  onApplyText,
  onNotify,
  isLightSurface = false,
}: ToolsTabProps) {
  const [section, setSection] = useState<TextLabSection>("polish");
  const [draft, setDraft] = useState(() => currentText || "");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [snippets, setSnippets] = useState<SnippetItem[]>(loadSnippets);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");

  const [vocab, setVocab] = useState<VocabularyRule[]>(loadVocab);
  const [vocabQuery, setVocabQuery] = useState("");
  const [newFrom, setNewFrom] = useState("");
  const [newTo, setNewTo] = useState("");

  const {
    user,
    profile,
    loadCloudSnippets,
    upsertCloudSnippet,
    removeCloudSnippet,
    loadCloudVocab,
    upsertCloudVocab,
    removeCloudVocab,
  } = useAuth();

  const isDesktop =
    typeof window !== "undefined" && Boolean(window.avaflowDesktop?.typeTextIntoActiveApp);

  const stats = useMemo(() => getTextStats(draft), [draft]);
  const enabledVocabCount = useMemo(() => vocab.filter((v) => v.enabled).length, [vocab]);

  useEffect(() => {
    if (!user || !profile) return;
    let cancelled = false;
    (async () => {
      try {
        const [remoteSnips, remoteVoc] = await Promise.all([
          loadCloudSnippets(),
          loadCloudVocab(),
        ]);
        if (cancelled) return;
        if (remoteSnips && remoteSnips.length > 0) {
          setSnippets(remoteSnips);
          try {
            window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(remoteSnips));
          } catch {
            // ignore
          }
        }
        if (remoteVoc && remoteVoc.length > 0) {
          setVocab(remoteVoc);
          try {
            window.localStorage.setItem(VOCAB_KEY, JSON.stringify(remoteVoc));
          } catch {
            // ignore
          }
        }
      } catch {
        // leave local copy intact on transient error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, profile, loadCloudSnippets, loadCloudVocab]);

  const saveSnippets = (next: SnippetItem[]) => {
    setSnippets(next);
    try {
      window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const saveVocab = (next: VocabularyRule[]) => {
    setVocab(next);
    try {
      window.localStorage.setItem(VOCAB_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const filteredVocab = useMemo(() => {
    const q = vocabQuery.trim().toLowerCase();
    if (!q) return vocab;
    return vocab.filter(
      (v) => v.from.toLowerCase().includes(q) || v.to.toLowerCase().includes(q),
    );
  }, [vocab, vocabQuery]);

  const handleAddVocab = () => {
    const from = newFrom.trim();
    const to = newTo.trim();
    if (!from || !to) {
      onNotify("عبارت اشتباه و جایگزین درست را وارد کنید");
      return;
    }
    if (vocab.some((v) => v.from.trim() === from)) {
      onNotify("این عبارت از قبل در واژه‌نامه ثبت شده است");
      return;
    }
    const created: VocabularyRule = { id: `voc-${Date.now()}`, from, to, enabled: true };
    saveVocab([created, ...vocab]);
    if (user) void upsertCloudVocab(created);
    setNewFrom("");
    setNewTo("");
    onNotify(`قاعده «${from} ← ${to}» اضافه شد`);
  };

  const filteredSnippets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? snippets.filter(
          (s) => s.title.toLowerCase().includes(q) || s.body.toLowerCase().includes(q),
        )
      : snippets;
    return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [query, snippets]);

  const handleCopy = async (text: string, key: string, label?: string) => {
    if (!text.trim()) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      onNotify(label || "متن در کلیپ‌بورد کپی شد");
      window.setTimeout(() => setCopiedKey(null), 1400);
    } else {
      onNotify("کپی خودکار انجام نشد؛ متن را دستی کپی کنید");
    }
  };

  const handleInject = async (text: string) => {
    if (!text.trim()) return;
    const bridge = window.avaflowDesktop;
    if (!bridge?.typeTextIntoActiveApp) {
      await handleCopy(text, "inject", "متن کپی شد (در دسکتاپ مستقیم تزریق می‌شود)");
      return;
    }
    const res = await bridge.typeTextIntoActiveApp(text, {
      restoreClipboard: true,
      trailingSpace: true,
    });
    onNotify(res?.ok ? "متن در برنامه فعال تزریق شد" : res?.error || "متن کپی شد");
  };

  const applyTransform = (fn: (s: string) => string, msg: string) => {
    if (!draft.trim()) {
      onNotify("ابتدا متنی وارد کنید یا از استودیو دریافت کنید");
      return;
    }
    setDraft((prev) => fn(prev));
    onNotify(msg);
  };

  const handleAddSnippet = () => {
    const title = newTitle.trim();
    const body = newBody.trim();
    if (!title || !body) {
      onNotify("عنوان و متن عبارت آماده را وارد کنید");
      return;
    }
    const created: SnippetItem = { id: `snip-${Date.now()}`, title, body, pinned: false };
    saveSnippets([created, ...snippets]);
    if (user) void upsertCloudSnippet({ ...created, pinned: Boolean(created.pinned) });
    setNewTitle("");
    setNewBody("");
    setAdding(false);
    onNotify("عبارت آماده ذخیره شد");
  };

  // High-contrast tokens matching dark and light pill surfaces cleanly
  const textMain = isLightSurface ? "text-zinc-900" : "text-zinc-100";
  const textSub = isLightSurface ? "text-zinc-600" : "text-zinc-400";
  const borderLine = isLightSurface ? "border-zinc-900/[0.1]" : "border-white/[0.08]";
  const segTrack = isLightSurface ? "bg-zinc-900/[0.07]" : "bg-white/[0.05]";
  const segActive = isLightSurface ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-950";
  const segIdle = isLightSurface ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white";
  const fieldCls = isLightSurface
    ? "bg-white/80 border-zinc-900/[0.12] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900/35"
    : "bg-white/[0.03] border-white/[0.1] text-zinc-100 placeholder:text-zinc-500 focus:border-white/30";
  const btnSoft = isLightSurface
    ? "bg-zinc-900/[0.06] text-zinc-800 hover:bg-zinc-900/[0.12]"
    : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]";
  const cardCls = isLightSurface
    ? "bg-white/65 border-zinc-900/[0.1]"
    : "bg-white/[0.025] border-white/[0.08]";

  return (
    <div className="space-y-4">
      {/* Crisp header + 2-mode switch */}
      <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${borderLine}`}>
        <div>
          <h3 className={`text-sm font-semibold ${textMain}`}>پالایش متن و عبارات آماده</h3>
          <p className={`text-[11px] mt-0.5 ${textSub}`}>
            ابزارهای سبک و مستقیم برای اصلاح متن‌های دیکته‌شده و درج سریع قالب‌های پرکاربرد.
          </p>
        </div>

        <div className={`inline-flex items-center gap-1 rounded-xl p-1 ${segTrack}`}>
          <button
            type="button"
            onClick={() => setSection("polish")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              section === "polish" ? segActive : segIdle
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>پالایش متن</span>
          </button>
          <button
            type="button"
            onClick={() => setSection("snippets")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              section === "snippets" ? segActive : segIdle
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>عبارات آماده</span>
          </button>
          <button
            type="button"
            onClick={() => setSection("vocab")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              section === "vocab" ? segActive : segIdle
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>واژه‌نامه</span>
          </button>
        </div>
      </div>

      {/* ===== SECTION 1: TEXT POLISH & KEYBOARD FIXER ===== */}
      {section === "polish" && (
        <div className="space-y-3.5">
          {/* Quick Pull/Primary Polish Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (t) => applyVocabularyRules(polishPersianText(t), vocab),
                    enabledVocabCount > 0
                      ? `پالایش کامل فارسی و ${enabledVocabCount} قاعده واژه‌نامه اعمال شد`
                      : "پالایش کامل فارسی انجام شد",
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${segActive}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>پالایش کامل یک‌کلیکه</span>
              </button>

              {currentText.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(currentText);
                    onNotify("متن فعال از استودیو دریافت شد");
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
                >
                  دریافت از استودیو
                </button>
              )}
            </div>

            {draft && (
              <button
                type="button"
                onClick={() => setDraft("")}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] cursor-pointer whitespace-nowrap ${btnSoft}`}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>پاک کردن</span>
              </button>
            )}
          </div>

          {/* Focused Editor */}
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            dir="auto"
            placeholder="متن دیکته‌شده یا عبارت با کیبورد اشتباه را اینجا بنویسید (مثلاً: sghl من میروم 123 یا عربی: كتاب، ی)..."
            className={`w-full rounded-2xl border p-3.5 text-sm leading-relaxed outline-none transition-colors resize-none ${fieldCls}`}
          />

          {/* Single-row crisp tool chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                applyTransform(
                  (t) => fixKeyboardLayout(t).output,
                  "چیدمان کیبورد فارسی/انگلیسی اصلاح شد",
                )
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              اصلاح کیبورد (sghl ⇄ سلام)
            </button>
            <button
              type="button"
              onClick={() => applyTransform(fixPersianHalfSpaces, "نیم‌فاصله‌های فارسی اصلاح شد")}
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              نیم‌فاصله فارسی
            </button>
            <button
              type="button"
              onClick={() =>
                applyTransform(normalizePersianLetters, "حروف عربی ي و ك به ی و ک تبدیل شد")
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              اصلاح ي / ك
            </button>
            <button
              type="button"
              onClick={() =>
                applyTransform((t) => convertDigits(t, "fa"), "اعداد به فارسی تبدیل شد")
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              اعداد فارسی
            </button>
            <button
              type="button"
              onClick={() =>
                applyTransform((t) => convertDigits(t, "en"), "اعداد به انگلیسی تبدیل شد")
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              اعداد انگلیسی
            </button>
            <button
              type="button"
              onClick={() =>
                applyTransform(cleanWhitespaceAndPunctuation, "فاصله‌ها و نقطه‌گذاری مرتب شد")
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              مرتب‌سازی فاصله‌ها
            </button>
            <button
              type="button"
              onClick={() =>
                applyTransform(
                  (t) => applyVocabularyRules(t, vocab),
                  enabledVocabCount > 0
                    ? `واژه‌نامه شخصی (${enabledVocabCount} قاعده فعال) اعمال شد`
                    : "هیچ قاعده فعالی در واژه‌نامه وجود ندارد",
                )
              }
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${btnSoft}`}
            >
              اعمال واژه‌نامه ({enabledVocabCount})
            </button>
          </div>

          {/* Quiet footer: stats + primary actions */}
          <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${borderLine}`}>
            <div className={`flex items-center gap-3 text-[11px] font-mono tabular-nums ${textSub}`}>
              <span>{stats.words} کلمه</span>
              <span>·</span>
              <span>{stats.chars} حرف</span>
              {stats.readSec > 0 && (
                <>
                  <span>·</span>
                  <span>~{stats.readSec} ثانیه خواندن</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  onApplyText(draft);
                  onNotify("متن اصلاح‌شده به استودیو ارسال شد");
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap ${btnSoft}`}
              >
                <ArrowUpLeft className="h-3.5 w-3.5" />
                <span>ارسال به استودیو</span>
              </button>
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => handleCopy(draft, "draft")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap ${btnSoft}`}
              >
                {copiedKey === "draft" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === "draft" ? "کپی شد" : "کپی"}</span>
              </button>
              {isDesktop && (
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={() => handleInject(draft)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>تزریق مستقیم</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== SECTION 2: REUSABLE VOICE/TEXT SNIPPETS ===== */}
      {section === "snippets" && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className={`h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 ${textSub}`} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در عبارات آماده..."
                className={`w-full rounded-xl border pr-8 pl-3 py-2 text-xs outline-none transition-colors ${fieldCls}`}
              />
            </div>

            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${segActive}`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{adding ? "بستن فرم" : "عبارت جدید"}</span>
            </button>
          </div>

          {adding && (
            <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="عنوان کوتاه (مثلاً: امضای ایمیل یا پاسخ تلگرام)"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${fieldCls}`}
              />
              <textarea
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                rows={3}
                dir="auto"
                placeholder="متن آماده برای کپی یا تزریق یک‌کلیکه..."
                className={`w-full rounded-xl border p-3 text-xs leading-relaxed outline-none resize-none ${fieldCls}`}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className={`rounded-xl px-3 py-1.5 text-xs cursor-pointer ${btnSoft}`}
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleAddSnippet}
                  className={`rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer ${segActive}`}
                >
                  ذخیره عبارت
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {filteredSnippets.length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                عبارتی با این جستجو پیدا نشد.
              </div>
            ) : (
              filteredSnippets.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 space-y-2 transition-colors ${cardCls}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${textMain}`}>
                        {item.title}
                      </div>
                      <p
                        className={`text-[11.5px] leading-relaxed mt-1 whitespace-pre-line line-clamp-2 ${textSub}`}
                        dir="auto"
                      >
                        {item.body}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const toggled = { ...item, pinned: !item.pinned };
                          saveSnippets(
                            snippets.map((s) => (s.id === item.id ? toggled : s)),
                          );
                          if (user) void upsertCloudSnippet(toggled);
                        }}
                        aria-label={item.pinned ? "برداشتن سنجاق" : "سنجاق کردن"}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors ${
                          item.pinned ? segActive : btnSoft
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.body, item.id, `«${item.title}» کپی شد`)}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${btnSoft}`}
                        aria-label="کپی عبارت"
                      >
                        {copiedKey === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {isDesktop && (
                        <button
                          type="button"
                          onClick={() => handleInject(item.body)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                          aria-label="تزریق مستقیم عبارت"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          saveSnippets(snippets.filter((s) => s.id !== item.id));
                          if (user) void removeCloudSnippet(item.id);
                          onNotify("عبارت حذف شد");
                        }}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:text-rose-500 ${btnSoft}`}
                        aria-label="حذف عبارت"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===== SECTION 3: PERSONAL AUTO-REPLACE VOCABULARY ===== */}
      {section === "vocab" && (
        <div className="space-y-3.5">
          <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`}>
            <div className={`text-[11px] leading-relaxed ${textSub}`}>
              کلماتی که موتور تشخیص گفتار معمولاً اشتباه می‌نویسد را اینجا تعریف کنید تا در{" "}
              <span className={`font-semibold ${textMain}`}>پالایش کامل یک‌کلیکه</span> به‌صورت
              خودکار اصلاح شوند.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
              <input
                type="text"
                dir="auto"
                value={newFrom}
                onChange={(e) => setNewFrom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddVocab();
                }}
                placeholder="عبارت اشتباه (مثلاً: اوا فلو)"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none transition-colors ${fieldCls}`}
              />
              <ArrowLeft className={`hidden sm:block h-3.5 w-3.5 shrink-0 ${textSub}`} />
              <input
                type="text"
                dir="auto"
                value={newTo}
                onChange={(e) => setNewTo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddVocab();
                }}
                placeholder="جایگزین درست (مثلاً: آوا فلو)"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none transition-colors ${fieldCls}`}
              />
              <button
                type="button"
                onClick={handleAddVocab}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${segActive}`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن</span>
              </button>
            </div>
          </div>

          {vocab.length > 4 && (
            <div className="relative">
              <Search className={`h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 ${textSub}`} />
              <input
                type="text"
                value={vocabQuery}
                onChange={(e) => setVocabQuery(e.target.value)}
                placeholder="جستجو در قواعد واژه‌نامه..."
                className={`w-full rounded-xl border pr-8 pl-3 py-2 text-xs outline-none transition-colors ${fieldCls}`}
              />
            </div>
          )}

          <div className="space-y-2">
            {filteredVocab.length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-xs ${cardCls} ${textSub}`}>
                {vocab.length === 0
                  ? "هنوز قاعده‌ای در واژه‌نامه ثبت نشده است."
                  : "قاعده‌ای با این جستجو پیدا نشد."}
              </div>
            ) : (
              filteredVocab.map((rule) => (
                <div
                  key={rule.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-opacity ${cardCls} ${
                    rule.enabled ? "opacity-100" : "opacity-55"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      dir="auto"
                      className={`text-xs line-through decoration-rose-500/60 ${textSub}`}
                    >
                      {rule.from}
                    </span>
                    <ArrowLeft className={`h-3.5 w-3.5 shrink-0 ${textSub}`} />
                    <span dir="auto" className={`text-xs font-semibold ${textMain}`}>
                      {rule.to}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const toggled = { ...rule, enabled: !rule.enabled };
                        saveVocab(
                          vocab.map((v) => (v.id === rule.id ? toggled : v)),
                        );
                        if (user) void upsertCloudVocab(toggled);
                      }}
                      aria-label={rule.enabled ? "غیرفعال کردن قاعده" : "فعال کردن قاعده"}
                      className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium cursor-pointer transition-colors ${
                        rule.enabled ? segActive : btnSoft
                      }`}
                    >
                      {rule.enabled && <Check className="h-3 w-3" />}
                      <span>{rule.enabled ? "فعال" : "خاموش"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveVocab(vocab.filter((v) => v.id !== rule.id));
                        if (user) void removeCloudVocab(rule.id);
                        onNotify("قاعده از واژه‌نامه حذف شد");
                      }}
                      aria-label="حذف قاعده"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:text-rose-500 ${btnSoft}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
