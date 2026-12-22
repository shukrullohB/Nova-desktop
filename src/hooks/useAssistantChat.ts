import { useCallback, useRef, useState } from "react";
import type { AssistantStatus, ChatMessage } from "@/types/chat";
import { sendChatMessage } from "@/features/assistant/chatApi";

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useAssistantChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<AssistantStatus>("idle");
  const [activeProvider, setActiveProvider] = useState<"mock" | "ollama">("mock");
  const sendingRef = useRef(false);
  const conversationRef = useRef<Array<{ role: "user" | "assistant"; content: string }>>([]);

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sendingRef.current) return;
    sendingRef.current = true;
    const historySnapshot = conversationRef.current.map((entry) => ({ ...entry }));

    setMessages((previous) => [
      ...previous,
      { id: createId(), role: "user", content: text, createdAt: Date.now(), kind: "local" },
    ]);
    setStatus("thinking");

    try {
      const response = await sendChatMessage({ message: text, history: historySnapshot });
      setActiveProvider(response.provider);
      conversationRef.current = [
        ...historySnapshot,
        { role: "user", content: text },
        { role: "assistant", content: response.reply },
      ];
      const assistantMessage: ChatMessage = {
        id: createId(), role: "assistant", content: response.reply, createdAt: Date.now(), kind: "local",
      };
      setMessages((previous) => [...previous, assistantMessage]);
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: createId(),
        role: "assistant",
        content: error instanceof Error ? error.message : "The backend request failed.",
        createdAt: Date.now(),
        kind: "error",
      };
      setMessages((previous) => [...previous, errorMessage]);
    } finally {
      sendingRef.current = false;
      setStatus("idle");
    }
  }, []);

  return { messages, status, activeProvider, sendMessage };
}
