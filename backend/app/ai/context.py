from collections.abc import Sequence

from app.ai.provider import ConversationMessage

MAX_HISTORY_MESSAGES = 8
MAX_HISTORY_CHARACTERS = 6000


def prepare_history(
    history: Sequence[ConversationMessage], current_message: str
) -> list[ConversationMessage]:
    candidates = list(history)
    if candidates and candidates[-1].role == "user" and candidates[-1].content == current_message:
        candidates.pop()

    retained: list[ConversationMessage] = []
    character_count = 0
    for entry in reversed(candidates):
        if len(retained) >= MAX_HISTORY_MESSAGES:
            break
        if character_count + len(entry.content) > MAX_HISTORY_CHARACTERS:
            break
        retained.append(entry)
        character_count += len(entry.content)
    retained.reverse()
    return retained
