from typing import Protocol


class AIProvider(Protocol):
    async def generate(self, message: str) -> str:
        """Generate a reply to one user message."""
