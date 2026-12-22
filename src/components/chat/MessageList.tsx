import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/types/chat";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: ChatMessage[];
}

function EmptyState() {
  return (
    <div className="flex h-full items-center justify-center px-8 text-center">
      <div className="rounded-xl bg-[#141518]/85 px-5 py-4">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-nova-border/80 bg-white/[0.03] text-sm font-semibold tracking-[0.12em] text-nova-accent">
          N
        </div>
        <p className="text-[14px] font-medium text-nova-text">Hello. I'm NOVA.</p>
        <p className="mt-2 max-w-[240px] text-[12px] leading-relaxed text-nova-muted">
          What would you like to talk about?
        </p>
        <p className="mt-5 text-[10px] tracking-wide text-nova-dim">
          Start a conversation
        </p>
      </div>
    </div>
  );
}

export function MessageList({ messages }: MessageListProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      {messages.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="flex flex-col gap-4">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
