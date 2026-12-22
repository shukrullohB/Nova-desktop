export type MessageRole = "user" | "assistant";

export type AssistantStatus = "idle" | "thinking" | "working" | "waiting" | "error";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  kind?: "placeholder" | "local" | "error";
}

export interface ConversationContextMessage {
  role: MessageRole;
  content: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  context: ConversationContextMessage[];
}
