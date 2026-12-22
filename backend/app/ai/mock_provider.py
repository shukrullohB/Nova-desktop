class MockProvider:
    async def generate(self, message: str) -> str:
        del message  # The initial mock response intentionally remains deterministic.
        return "Local mode: I received your message. AI is not connected yet."
