import { AudioLines } from "lucide-react";

/**
 * Intentionally minimal placeholder tab for upcoming Text-to-Speech module.
 */
export function TtsComingSoonTab() {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center text-center px-6 py-12 space-y-4">
      <div className="inline-flex h-16 w-16 items-center justify-center rounded-3xl border border-white/[0.12] bg-white/[0.04]">
        <AudioLines className="h-7 w-7 text-zinc-200" />
      </div>
      <div className="space-y-2">
        <div className="text-xl font-semibold tracking-tight text-zinc-100">
          تبدیل متن به صوت
        </div>
        <div className="inline-flex items-center rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-1 text-xs font-medium text-zinc-200">
          به‌زودی
        </div>
      </div>
    </div>
  );
}
