export interface ChatRequest {
  message: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface ChatResponse {
  reply: string;
  mode: "local";
  provider: "mock" | "ollama";
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 20_000;

export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    if (!response.ok) {
      let message = `Backend returned HTTP ${response.status}.`;
      try {
        const body: unknown = await response.json();
        if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
          message = body.detail;
        }
      } catch {
        // Keep the status-based message when no JSON error detail is available.
      }
      throw new Error(message);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new Error("Backend returned invalid JSON.");
    }
    if (
      typeof body !== "object" || body === null ||
      !("reply" in body) || typeof body.reply !== "string" ||
      !("mode" in body) || body.mode !== "local" ||
      !("provider" in body) || (body.provider !== "mock" && body.provider !== "ollama")
    ) {
      throw new Error("Backend returned an invalid chat response.");
    }
    return { reply: body.reply, mode: body.mode, provider: body.provider };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The backend request timed out. Check that NOVA's backend is running.");
    }
    if (error instanceof TypeError) {
      throw new Error("Could not connect to NOVA's backend. Check that it is running at the configured address.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
