import { useRef, useState } from "react";

interface ComposerProps {
  disabled?: boolean;
  provider: "mock" | "ollama";
  onSend: (text: string) => void;
}

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12h12m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Composer({ disabled = false, provider, onSend }: ComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    const next = Math.min(el.scrollHeight, 120);
    el.style.height = `${next}px`;
  };

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.style.height = "0px";
        el.style.height = "40px";
      }
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="shrink-0 border-t border-nova-border/70 px-4 pb-3 pt-3">
      <div className="flex items-end gap-2 rounded-xl border border-nova-border/80 bg-nova-surface2/70 px-3 py-2 focus-within:border-nova-accent/40 focus-within:ring-1 focus-within:ring-nova-accent/20">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            resize();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Tell NOVA what to do..."
          rows={1}
          className="max-h-[120px] min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-relaxed text-nova-text placeholder:text-nova-dim focus:outline-none"
          aria-label="Message NOVA"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!canSend}
          aria-label="Send message"
          title="Send (Enter)"
          className={[
            "mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-150",
            "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60",
            canSend
              ? "bg-nova-accent/20 text-nova-accent hover:bg-nova-accent/30"
              : "cursor-default bg-white/[0.03] text-nova-dim",
          ].join(" ")}
        >
          <SendIcon />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-nova-dim">
        <span>{disabled ? "Sending to NOVA…" : provider === "ollama" ? "Local AI · Ollama" : "Local mode · No AI connected"}</span>
        <span className="hidden sm:inline">Enter to send · Shift+Enter for new line</span>
        <span className="sm:hidden">Enter to send</span>
      </div>
    </div>
  );
}
