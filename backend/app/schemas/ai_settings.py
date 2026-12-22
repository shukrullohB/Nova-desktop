from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class AISettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    provider: Literal["mock", "ollama"]
    model: str | None = Field(default=None, max_length=200)
    temperature: float | None = Field(default=None, ge=0, le=1)
    max_output_tokens: Literal[128, 256, 512, 1024] | None = None

    @model_validator(mode="after")
    def validate_provider_settings(self) -> "AISettingsUpdate":
        if self.provider == "mock" and any(value is not None for value in (self.model, self.temperature, self.max_output_tokens)):
            raise ValueError("Model and generation settings are only available for Ollama.")
        if self.model is not None and not self.model.strip():
            raise ValueError("Model name must not be empty or whitespace only.")
        if self.provider == "ollama" and self.model is None:
            raise ValueError("Select an installed Ollama model before applying settings.")
        return self


class ActiveAISettings(BaseModel):
    provider: Literal["mock", "ollama"]
    model: str | None
    temperature: float | None
    max_output_tokens: int | None


class InstalledModelInfo(BaseModel):
    name: str
    parameter_size: str | None
    quantization_level: str | None
    size_bytes: int | None
    loaded: bool


class OllamaConnectionInfo(BaseModel):
    available: bool
    error: str | None
    installed_models: list[InstalledModelInfo]
    running_models: list[str]


class AISettingsResponse(BaseModel):
    active: ActiveAISettings
    ollama: OllamaConnectionInfo
