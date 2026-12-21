export type MessageRole = "user" | "assistant";

export type AssistantStatus = "idle" | "thinking" | "working" | "waiting" | "error";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  kind?: "placeholder" | "local" | "error";
}
