import { requestApiJson } from "@/features/assistant/apiClient";

export interface ChatRequest {
  message: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface ChatResponse {
  reply: string;
  mode: "local";
  provider: "mock" | "ollama";
}

export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
  const body = await requestApiJson("/api/v1/chat", {
    method: "POST",
    body: JSON.stringify(request),
  });
  if (
    typeof body !== "object" || body === null ||
    !("reply" in body) || typeof body.reply !== "string" ||
    !("mode" in body) || body.mode !== "local" ||
    !("provider" in body) || (body.provider !== "mock" && body.provider !== "ollama")
  ) {
    throw new Error("Backend returned an invalid chat response.");
  }
  return { reply: body.reply, mode: body.mode, provider: body.provider };
}
