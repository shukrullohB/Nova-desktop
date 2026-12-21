import { IconButton } from "@/components/ui/IconButton";
import { StatusIndicator } from "@/components/ui/StatusIndicator";
import { closeWindow, minimizeWindow, startWindowDrag } from "@/features/assistant/windowControls";
import type { AssistantStatus } from "@/types/chat";

interface TitleBarProps {
  status: AssistantStatus;
}

function MinusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function TitleBar({ status }: TitleBarProps) {
  const handleDrag = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;
    void startWindowDrag();
  };

  return (
    <header
      onMouseDown={handleDrag}
      className="flex h-14 shrink-0 select-none items-center justify-between border-b border-nova-border/70 px-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-md border border-nova-border/80 bg-white/[0.03] text-[11px] font-semibold tracking-[0.08em] text-nova-accent">
          N
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-[0.18em] text-nova-text">NOVA</span>
            <span className="text-[10px] tracking-wide text-nova-dim">Desktop Assistant</span>
          </div>
          <div className="mt-0.5">
            <StatusIndicator status={status} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <IconButton label="Minimize" onClick={() => void minimizeWindow()}>
          <MinusIcon />
        </IconButton>
        <IconButton label="Close" onClick={() => void closeWindow()} variant="danger">
          <CloseIcon />
        </IconButton>
      </div>
    </header>
  );
}
