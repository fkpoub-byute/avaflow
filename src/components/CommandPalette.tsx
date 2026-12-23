import { useEffect, useMemo, useRef, useState } from "react";
import { Command, Search, X } from "lucide-react";

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint?: string;
  keywords?: string;
  onRun: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}

export function CommandPalette({ open, onClose, items }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords || "").toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      filtered[selectedIdx].onRun();
      onClose();
    }
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-start justify-center rounded-[28px] bg-black/65 backdrop-blur-sm p-4 animate-panel-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.14] bg-[#0B0D13] shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-white/[0.08] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی فرمان، تم، احساس یا ابزار..."
            className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1 text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto py-1.5 island-scroll">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500">فرمانی پیدا نشد</div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    item.onRun();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-right text-xs transition-colors cursor-pointer ${
                    active ? "bg-white/[0.12] text-white" : "text-zinc-300 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-zinc-500 shrink-0">{item.group}</span>
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  {item.hint && (
                    <span dir="ltr" className="text-[10px] font-mono text-zinc-500 shrink-0">
                      {item.hint}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] px-3.5 py-1.5 text-[10px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>جستجوی سریع</span>
          </span>
          <span dir="ltr" className="font-mono">
            ↑↓ · Enter · Esc
          </span>
        </div>
      </div>
    </div>
  );
}
