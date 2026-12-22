const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 20_000;

export async function requestApiJson(path: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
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
    try {
      return await response.json();
    } catch {
      throw new Error("Backend returned invalid JSON.");
    }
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
