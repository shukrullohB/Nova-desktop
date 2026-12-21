import type { AssistantStatus } from "@/types/chat";

export const STATUS_LABELS: Record<AssistantStatus, string> = {
  idle: "Idle",
  thinking: "Thinking",
  working: "Working",
  waiting: "Waiting for approval",
  error: "Error",
};

export const STATUS_DOT_CLASS: Record<AssistantStatus, string> = {
  idle: "bg-nova-accent",
  thinking: "bg-amber-400",
  working: "bg-sky-400",
  waiting: "bg-orange-400",
  error: "bg-nova-danger",
};

export function createLocalPlaceholderReply(userText: string): string {
  const trimmed = userText.trim();
  const preview = trimmed.length > 90 ? `${trimmed.slice(0, 90)}…` : trimmed;
  return `Local mode (no AI connected). I received: "${preview}". AI providers and desktop actions will be available in a future stage.`;
}
