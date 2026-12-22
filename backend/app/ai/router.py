import os
from collections.abc import Sequence
from urllib.parse import urlsplit

from app.ai.errors import ProviderConfigurationError
from app.ai.mock_provider import MockProvider
from app.ai.ollama_provider import OllamaProvider
from app.ai.provider import AIProvider, ConversationMessage


class AIRouter:
    def __init__(self, provider: AIProvider, provider_name: str) -> None:
        self._provider = provider
        self.provider_name = provider_name

    async def generate(self, messages: Sequence[ConversationMessage]) -> str:
        return await self._provider.generate(messages)


def create_ai_router(provider_name: str | None = None) -> AIRouter:
    selected_name = (provider_name if provider_name is not None else os.getenv("NOVA_AI_PROVIDER", "mock")).strip().lower()
    if selected_name == "mock":
        return AIRouter(MockProvider(), "mock")
    if selected_name == "ollama":
        base_url = os.getenv("NOVA_OLLAMA_BASE_URL", "http://127.0.0.1:11434").strip().rstrip("/")
        model = os.getenv("NOVA_OLLAMA_MODEL", "qwen3:1.7b").strip()
        timeout_value = os.getenv("NOVA_OLLAMA_TIMEOUT_SECONDS", "120").strip()
        parsed_url = urlsplit(base_url)
        if (
            parsed_url.scheme not in {"http", "https"}
            or not parsed_url.hostname
            or parsed_url.username is not None
            or parsed_url.password is not None
            or not model
        ):
            raise ProviderConfigurationError("NOVA Ollama base URL and model must be valid and non-empty.")
        try:
            timeout_seconds = float(timeout_value)
            if not 1 <= timeout_seconds <= 600:
                raise ValueError
        except ValueError as error:
            raise ProviderConfigurationError("NOVA_OLLAMA_TIMEOUT_SECONDS must be between 1 and 600.") from error
        return AIRouter(OllamaProvider(base_url, model, timeout_seconds), "ollama")
    raise ProviderConfigurationError(
        f"Unsupported NOVA_AI_PROVIDER '{selected_name}'. Supported providers: mock, ollama."
    )
