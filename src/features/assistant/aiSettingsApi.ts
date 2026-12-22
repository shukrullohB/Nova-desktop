import { requestApiJson } from "@/features/assistant/apiClient";

export type AIProviderName = "mock" | "ollama";

export interface AISettingsUpdate {
  provider: AIProviderName;
  model: string | null;
  temperature: number | null;
  max_output_tokens: 128 | 256 | 512 | 1024 | null;
}

export interface InstalledAIModel {
  name: string;
  parameter_size: string | null;
  quantization_level: string | null;
  size_bytes: number | null;
  loaded: boolean;
}

export interface AISettingsResponse {
  active: AISettingsUpdate;
  ollama: {
    available: boolean;
    error: string | null;
    installed_models: InstalledAIModel[];
    running_models: string[];
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSettings(value: unknown): AISettingsResponse {
  if (!isRecord(value) || !isRecord(value.active) || !isRecord(value.ollama)) {
    throw new Error("Backend returned invalid AI settings.");
  }
  const active = value.active;
  const ollama = value.ollama;
  if (
    (active.provider !== "mock" && active.provider !== "ollama") ||
    !(active.model === null || typeof active.model === "string") ||
    !(active.temperature === null || (typeof active.temperature === "number" && Number.isFinite(active.temperature) && active.temperature >= 0 && active.temperature <= 1)) ||
    !(active.max_output_tokens === null || [128, 256, 512, 1024].includes(active.max_output_tokens as number)) ||
    typeof ollama.available !== "boolean" ||
    !(ollama.error === null || typeof ollama.error === "string") ||
    !Array.isArray(ollama.installed_models) || !Array.isArray(ollama.running_models)
  ) {
    throw new Error("Backend returned invalid AI settings.");
  }
  const models: InstalledAIModel[] = [];
  for (const item of ollama.installed_models) {
    if (
      !isRecord(item) || typeof item.name !== "string" || typeof item.loaded !== "boolean" ||
      !(item.parameter_size === null || typeof item.parameter_size === "string") ||
      !(item.quantization_level === null || typeof item.quantization_level === "string") ||
      !(item.size_bytes === null || (typeof item.size_bytes === "number" && Number.isInteger(item.size_bytes) && item.size_bytes >= 0))
    ) throw new Error("Backend returned invalid model information.");
    models.push({
      name: item.name,
      loaded: item.loaded,
      parameter_size: item.parameter_size,
      quantization_level: item.quantization_level,
      size_bytes: item.size_bytes,
    });
  }
  if (!ollama.running_models.every((model) => typeof model === "string")) {
    throw new Error("Backend returned invalid running model information.");
  }
  return {
    active: {
      provider: active.provider,
      model: active.model,
      temperature: active.temperature,
      max_output_tokens: active.max_output_tokens as AISettingsUpdate["max_output_tokens"],
    },
    ollama: {
      available: ollama.available,
      error: ollama.error,
      installed_models: models,
      running_models: ollama.running_models as string[],
    },
  };
}

export async function getAISettings(): Promise<AISettingsResponse> {
  return parseSettings(await requestApiJson("/api/v1/settings/ai"));
}

export async function updateAISettings(settings: AISettingsUpdate): Promise<AISettingsResponse> {
  return parseSettings(await requestApiJson("/api/v1/settings/ai", {
    method: "PUT",
    body: JSON.stringify(settings),
  }));
}
