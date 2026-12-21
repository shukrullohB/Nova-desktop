import type { ChatMessage } from "@/types/chat";

interface MessageBubbleProps {
  message: ChatMessage;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[84%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div
          className={[
            "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
            isUser
              ? "rounded-br-md bg-[#2f4a43] text-[#eef4f2] ring-1 ring-[#5f8f80]/30"
              : message.kind === "error"
                ? "rounded-bl-md border border-[#8c5555] bg-[#472c30]/95 text-[#ffe8e8]"
                : "rounded-bl-md border border-[#53616D] bg-[#384653]/95 text-[#F4F7FA]",
          ].join(" ")}
        >
          {message.content}
        </div>
        <div className="flex items-center gap-2 px-1 text-[10px] text-nova-dim">
          <span>{isUser ? "You" : "NOVA"}</span>
          {message.kind === "placeholder" && !isUser && (
            <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] tracking-wide text-nova-muted ring-1 ring-white/[0.05]">
              Local placeholder
            </span>
          )}
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
