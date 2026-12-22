import asyncio
import os
import unittest
from unittest.mock import patch

from app.ai.errors import ProviderConfigurationError, ProviderError
from app.ai.mock_provider import MockProvider
from app.ai.ollama_provider import OllamaProvider
from app.ai.provider import AIProvider, ConversationMessage
from app.ai.router import AIRouter, create_ai_router


class RecordingProvider:
    def __init__(self) -> None:
        self.received: str | None = None

    async def generate(self, messages: list[ConversationMessage]) -> str:
        self.received = messages[-1].content
        return "recorded reply"


class FailingProvider:
    async def generate(self, messages: list[ConversationMessage]) -> str:
        del messages
        raise ProviderError("provider unavailable")


class AIProviderTests(unittest.TestCase):
    def test_mock_implements_async_provider_contract(self) -> None:
        provider: AIProvider = MockProvider()
        result = asyncio.run(provider.generate([ConversationMessage("user", "Hello NOVA")]))
        self.assertEqual(result, "Local mode: I received your message. AI is not connected yet.")
        self.assertIsInstance(result, str)

    def test_mock_is_default_and_explicit_provider_selection(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            self.assertIsInstance(create_ai_router(), AIRouter)
        self.assertIsInstance(create_ai_router("mock"), AIRouter)

    def test_environment_selects_ollama_and_configures_provider(self) -> None:
        settings = {
            "NOVA_AI_PROVIDER": "ollama",
            "NOVA_OLLAMA_BASE_URL": "http://127.0.0.1:11434/",
            "NOVA_OLLAMA_MODEL": "qwen3:1.7b",
            "NOVA_OLLAMA_TIMEOUT_SECONDS": "120",
        }
        with patch.dict(os.environ, settings, clear=True):
            router = create_ai_router()
        self.assertEqual(router.provider_name, "ollama")
        self.assertIsInstance(router._provider, OllamaProvider)

    def test_unknown_provider_fails_without_fallback(self) -> None:
        with self.assertRaisesRegex(ProviderConfigurationError, "Unsupported NOVA_AI_PROVIDER"):
            create_ai_router("unknown")

    def test_invalid_ollama_settings_fail_explicitly(self) -> None:
        settings = {"NOVA_AI_PROVIDER": "ollama", "NOVA_OLLAMA_BASE_URL": "file:///tmp/ollama"}
        with patch.dict(os.environ, settings, clear=True):
            with self.assertRaisesRegex(ProviderConfigurationError, "base URL and model"):
                create_ai_router()

    def test_router_delegates_generation(self) -> None:
        provider = RecordingProvider()
        router = AIRouter(provider, "test")
        self.assertEqual(asyncio.run(router.generate([ConversationMessage("user", "hello")])), "recorded reply")
        self.assertEqual(provider.received, "hello")

    def test_router_propagates_provider_errors(self) -> None:
        router = AIRouter(FailingProvider(), "test")
        with self.assertRaisesRegex(ProviderError, "provider unavailable"):
            asyncio.run(router.generate([ConversationMessage("user", "hello")]))


if __name__ == "__main__":
    unittest.main()
