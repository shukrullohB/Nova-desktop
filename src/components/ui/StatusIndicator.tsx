import type { AssistantStatus } from "@/types/chat";
import { STATUS_DOT_CLASS, STATUS_LABELS } from "@/features/assistant/assistantState";

interface StatusIndicatorProps {
  status: AssistantStatus;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const isPulsing = status === "thinking" || status === "working";

  return (
    <div className="inline-flex items-center gap-2 text-[11px] text-nova-muted" aria-live="polite">
      <span className="relative inline-flex h-2 w-2">
        {isPulsing && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${STATUS_DOT_CLASS[status]}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${STATUS_DOT_CLASS[status]}`} />
      </span>
      <span className="tracking-wide">{STATUS_LABELS[status]}</span>
    </div>
  );
}
