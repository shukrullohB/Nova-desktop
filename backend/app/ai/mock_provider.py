from collections.abc import Sequence

from app.ai.provider import ConversationMessage


class MockProvider:
    async def generate(self, messages: Sequence[ConversationMessage]) -> str:
        del messages  # The mock deliberately does not simulate memory or model output.
        return "Local mode: I received your message. AI is not connected yet."
