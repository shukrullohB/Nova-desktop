from dataclasses import dataclass
from typing import Literal, Protocol, Sequence


@dataclass(frozen=True)
class ConversationMessage:
    role: Literal["user", "assistant"]
    content: str


class AIProvider(Protocol):
    async def generate(self, messages: Sequence[ConversationMessage]) -> str:
        """Generate a reply from chronological conversation messages."""
