import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AssistantStatus, ChatMessage, Conversation, ConversationContextMessage } from "@/types/chat";
import { sendChatMessage } from "@/features/assistant/chatApi";
import { getAISettings, updateAISettings, type AISettingsResponse, type AISettingsUpdate } from "@/features/assistant/aiSettingsApi";

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createConversation(): Conversation {
  const now = Date.now();
  return { id: createId(), title: "New chat", createdAt: now, updatedAt: now, messages: [], context: [] };
}

function titleFromMessage(message: string): string {
  const compact = message.trim().replace(/\s+/g, " ");
  return compact.length > 42 ? `${compact.slice(0, 41).trimEnd()}\u2026` : compact || "New chat";
}

function retainRecentContext(context: ConversationContextMessage[]): ConversationContextMessage[] {
  const retained: ConversationContextMessage[] = [];
  let characters = 0;
  for (const entry of [...context].reverse()) {
    if (retained.length >= 8 || characters + entry.content.length > 6000) break;
    retained.push(entry);
    characters += entry.content.length;
  }
  return retained.reverse();
}

export function useAssistantChat() {
  const [initialConversation] = useState(createConversation);
  const [conversations, setConversations] = useState<Conversation[]>([initialConversation]);
  const [activeConversationId, setActiveConversationId] = useState(initialConversation.id);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [lastProvider, setLastProvider] = useState<"mock" | "ollama">("mock");
  const [aiSettings, setAiSettings] = useState<AISettingsResponse | null>(null);
  const [aiSettingsLoading, setAiSettingsLoading] = useState(false);
  const [aiSettingsSaving, setAiSettingsSaving] = useState(false);
  const [aiSettingsError, setAiSettingsError] = useState<string | null>(null);
  const settingsLoadSequence = useRef(0);
  const pendingRef = useRef(new Set<string>());

  const activeConversation = conversations.find((item) => item.id === activeConversationId) ?? conversations[0];
  const isSending = pendingIds.includes(activeConversationId);
  const status: AssistantStatus = isSending ? "thinking" : "idle";
  const orderedConversations = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)),
    [conversations],
  );

  const loadAISettings = useCallback(async () => {
    const sequence = ++settingsLoadSequence.current;
    setAiSettingsLoading(true);
    setAiSettingsError(null);
    try {
      const response = await getAISettings();
      if (sequence === settingsLoadSequence.current) setAiSettings(response);
    } catch (error) {
      if (sequence === settingsLoadSequence.current) {
        setAiSettingsError(error instanceof Error ? error.message : "Could not load AI settings.");
      }
    } finally {
      if (sequence === settingsLoadSequence.current) setAiSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAISettings();
  }, [loadAISettings]);

  const applyAISettings = useCallback(async (settings: AISettingsUpdate): Promise<boolean> => {
    settingsLoadSequence.current += 1;
    setAiSettingsLoading(false);
    setAiSettingsSaving(true);
    setAiSettingsError(null);
    try {
      const response = await updateAISettings(settings);
      setAiSettings(response);
      return true;
    } catch (error) {
      setAiSettingsError(error instanceof Error ? error.message : "Could not apply AI settings.");
      return false;
    } finally {
      setAiSettingsSaving(false);
    }
  }, []);

  const createNewConversation = useCallback(() => {
    const conversation = createConversation();
    setConversations((previous) => [conversation, ...previous]);
    setActiveConversationId(conversation.id);
  }, []);

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const clearConversation = useCallback((id: string) => {
    if (pendingRef.current.has(id)) return false;
    setConversations((previous) => previous.map((item) => item.id === id
      ? { ...item, title: "New chat", updatedAt: Date.now(), messages: [], context: [] }
      : item));
    return true;
  }, []);

  const deleteConversation = useCallback((id: string) => {
    const remaining = conversations.filter((item) => item.id !== id);
    if (remaining.length === 0) {
      const replacement = createConversation();
      setConversations([replacement]);
      setActiveConversationId(replacement.id);
    } else {
      setConversations(remaining);
      if (activeConversationId === id) setActiveConversationId(remaining[0].id);
    }
    return true;
  }, [activeConversationId, conversations]);

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    const conversationId = activeConversationId;
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!text || !conversation || pendingRef.current.has(conversationId)) return;

    const historySnapshot: ConversationContextMessage[] = conversation.context.map((entry) => ({ ...entry }));
    const userMessage: ChatMessage = {
      id: createId(), role: "user", content: text, createdAt: Date.now(), kind: "local",
    };
    pendingRef.current.add(conversationId);
    setPendingIds((previous) => [...previous, conversationId]);
    setConversations((previous) => previous.map((item) => item.id === conversationId
      ? {
          ...item,
          title: item.title === "New chat" ? titleFromMessage(text) : item.title,
          updatedAt: userMessage.createdAt,
          messages: [...item.messages, userMessage],
        }
      : item));

    try {
      const response = await sendChatMessage({ message: text, history: historySnapshot });
      setLastProvider(response.provider);
      const assistantMessage: ChatMessage = {
        id: createId(), role: "assistant", content: response.reply, createdAt: Date.now(), kind: "local",
      };
      setConversations((previous) => previous.map((item) => item.id === conversationId
        ? {
            ...item,
            updatedAt: assistantMessage.createdAt,
            messages: [...item.messages, assistantMessage],
            context: retainRecentContext([
              ...historySnapshot,
              { role: "user", content: text },
              { role: "assistant", content: response.reply },
            ]),
          }
        : item));
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: createId(), role: "assistant",
        content: error instanceof Error ? error.message : "The backend request failed.",
        createdAt: Date.now(), kind: "error",
      };
      setConversations((previous) => previous.map((item) => item.id === conversationId
        ? { ...item, updatedAt: errorMessage.createdAt, messages: [...item.messages, errorMessage] }
        : item));
    } finally {
      pendingRef.current.delete(conversationId);
      setPendingIds((previous) => previous.filter((id) => id !== conversationId));
    }
  }, [activeConversationId, conversations]);

  const providerStatus = aiSettings
    ? aiSettings.active.provider === "mock"
      ? "Mock provider \u00b7 Local testing"
      : aiSettings.ollama.available
        ? `Ollama \u00b7 ${aiSettings.active.model ?? "model not selected"}`
        : "Ollama offline"
    : aiSettingsLoading
      ? "Checking AI provider\u2026"
      : aiSettingsError
        ? "AI provider status unavailable"
        : lastProvider === "ollama" ? "Ollama \u00b7 status unknown" : "Mock provider \u00b7 Local testing";

  return {
    conversations: orderedConversations,
    activeConversation,
    activeConversationId,
    messages: activeConversation?.messages ?? [],
    status,
    isSending,
    providerStatus,
    aiSettings,
    aiSettingsLoading,
    aiSettingsSaving,
    aiSettingsError,
    loadAISettings,
    applyAISettings,
    createNewConversation,
    selectConversation,
    clearConversation,
    deleteConversation,
    sendMessage,
  };
}
