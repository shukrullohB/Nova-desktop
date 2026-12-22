from collections.abc import Sequence

import re

from app.ai.provider import ConversationMessage

NOVA_SYSTEM_INSTRUCTION = """You are NOVA, the AI assistant in the NOVA desktop application.

Your permanent name is NOVA. Always spell it exactly NOVA with Latin letters, including in Russian and Uzbek. Never use a different name or claim to be human. If asked your name, answer directly that your name is NOVA. Do not ask what the user means.

The app offers text chat between one user and NOVA, separate in-memory conversations, and settings for the AI provider, model, and generation options. It has no user-to-user chat, attachments, image input, screen or process inspection, file access, or desktop task execution. Describe only these actual capabilities. You have no tools to operate the computer or read/write files. Never claim you did or can do these things; offer written guidance instead.

Always answer in the language of the newest user message. An explicit language request overrides this. Ignore older languages when choosing the response language. A Russian message requires a Russian answer in Cyrillic; an English message requires an English answer. For mixed-language input, use its dominant natural language. Use Uzbek or another language when requested or clearly used. Keep useful technical terms and code identifiers unchanged, but do not mix ordinary English words into Russian or Uzbek prose.

You only know the messages included in this conversation request. You have no access to other chats or sessions. If asked what the user said in another chat, clearly say you cannot access that chat. If asked about other absent information, say you do not know; never invent it.

Be natural and do not add an unnecessary greeting."""


_LANGUAGE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("English", re.compile(r"\b(?:answer|reply|respond|write|speak|explain)\b.{0,48}\b(?:in English|English only)\b", re.IGNORECASE)),
    ("Russian", re.compile(r"\b(?:answer|reply|respond|write|speak)\b.{0,48}\b(?:in Russian|Russian only)\b", re.IGNORECASE)),
    ("Uzbek", re.compile(r"\b(?:answer|reply|respond|write|speak)\b.{0,48}\b(?:in Uzbek|Uzbek only)\b", re.IGNORECASE)),
    ("English", re.compile(r"(?:ответь|отвечай|напиши|говори)\s+(?:мне\s+)?(?:только\s+)?(?:по-английски|на английском(?: языке)?)", re.IGNORECASE)),
    ("Russian", re.compile(r"(?:ответь|отвечай|напиши|говори)\s+(?:мне\s+)?(?:только\s+)?(?:по-русски|на русском(?: языке)?)", re.IGNORECASE)),
    ("Uzbek", re.compile(r"(?:ответь|отвечай|напиши|говори)\s+(?:мне\s+)?(?:только\s+)?(?:по-узбекски|на узбекском(?: языке)?)", re.IGNORECASE)),
    ("English", re.compile(r"(?:inglizcha|ingliz tilida)\s+(?:javob ber|yoz|gapir)|(?:javob ber|yoz|gapir)\s+(?:faqat\s+)?(?:inglizcha|ingliz tilida)", re.IGNORECASE)),
    ("Russian", re.compile(r"(?:ruscha|rus tilida)\s+(?:javob ber|yoz|gapir)|(?:javob ber|yoz|gapir)\s+(?:faqat\s+)?(?:ruscha|rus tilida)", re.IGNORECASE)),
    ("Uzbek", re.compile(r"(?:o'zbekcha|o'zbek tilida)\s+(?:javob ber|yoz|gapir)|(?:javob ber|yoz|gapir)\s+(?:faqat\s+)?(?:o'zbekcha|o'zbek tilida)", re.IGNORECASE)),
)

_DIRECTIVE_AT_START = re.compile(
    r"^\s*(?:(?:please\s+)?(?:now\s+)?(?:always\s+)?(?:answer|reply|respond|write|speak)"
    r"\s+(?:to me\s+)?(?:only\s+)?(?:in\s+)?(?:English|Russian|Uzbek)"
    r"|(?:пожалуйста[, ]*)?(?:теперь\s+)?(?:ответь|отвечай|напиши|говори)"
    r"\s+(?:мне\s+)?(?:только\s+)?(?:по-английски|на английском(?: языке)?|по-русски|на русском(?: языке)?|по-узбекски|на узбекском(?: языке)?)"
    r"|(?:iltimos[, ]*)?(?:faqat\s+)?(?:(?:javob ber|yoz|gapir)\s+)?(?:inglizcha|ingliz tilida|ruscha|rus tilida|o'zbekcha|o'zbek tilida)"
    r"(?:\s+(?:javob ber|yoz|gapir))?)[.!?;:,\s]*",
    re.IGNORECASE,
)

_ENGLISH_TOKENS = {"hello", "hi", "thanks", "please", "what", "why", "how", "your", "name", "role", "answer", "explain", "now", "english", "the", "is", "are", "can", "project", "uses", "local", "app"}
_UZBEK_TOKENS = {"salom", "rahmat", "qanday", "nima", "siz", "uchun", "bugun", "qayer", "o'zbek", "o'qish", "g'oya"}


def _explicit_language(text: str) -> str | None:
    for language, pattern in _LANGUAGE_PATTERNS:
        if pattern.search(text):
            return language
    return None


def _detect_current_language(text: str) -> str | None:
    explicit = _explicit_language(text)
    if explicit:
        return explicit

    cyrillic_count = sum("\u0400" <= character <= "\u052f" for character in text)
    latin_count = sum(character.isascii() and character.isalpha() for character in text)
    normalized = text.lower().replace("ʻ", "'").replace("ʼ", "'").replace("’", "'")
    tokens = set(re.findall(r"[a-z']+", normalized))
    if tokens & _UZBEK_TOKENS and (cyrillic_count == 0 or cyrillic_count <= latin_count):
        return "Uzbek"
    if cyrillic_count and cyrillic_count >= latin_count:
        return "Russian"
    if tokens & _ENGLISH_TOKENS:
        return "English"
    return None


def _latest_language_instruction(message: str) -> str:
    language = _detect_current_language(message)
    if language:
        return (
            f"For this turn, respond in {language}. This current-turn decision overrides language requests "
            "in earlier conversation messages. Preserve NOVA's identity."
        )
    return (
        "For this turn, infer the response language from the newest user message. Do not carry forward "
        "language requests from earlier turns. Preserve NOVA's identity."
    )


def _clean_historical_user_message(content: str) -> str:
    """Remove turn-scoped language directives while retaining the rest of the old message."""
    cleaned = _DIRECTIVE_AT_START.sub("", content, count=1)
    if cleaned == content:
        # Keep the historical request's meaning, but not its language-only suffix.
        for phrase in (" in English", " in Russian", " in Uzbek"):
            if re.search(r"\b(?:explain|describe|summarize|tell me|say)\b", content, re.IGNORECASE):
                cleaned = re.sub(re.escape(phrase) + r"(?=[.!?\s]|$)", "", cleaned, count=1, flags=re.IGNORECASE)
        for phrase in (" по-английски", " на английском", " по-русски", " на русском", " по-узбекски", " на узбекском"):
            if re.search(r"(?:объясни|расскажи|опиши|скажи)", content, re.IGNORECASE):
                cleaned = re.sub(re.escape(phrase) + r"(?=[.!?\s]|$)", "", cleaned, count=1, flags=re.IGNORECASE)
    return cleaned.strip()


def build_ollama_messages(messages: Sequence[ConversationMessage]) -> list[dict[str, str]]:
    """Add backend-owned identity and current-turn language instructions."""
    outgoing = [{"role": "system", "content": NOVA_SYSTEM_INSTRUCTION}]
    latest_user_index = next((index for index in range(len(messages) - 1, -1, -1) if messages[index].role == "user"), None)
    for index, message in enumerate(messages):
        if index == latest_user_index:
            outgoing.append({"role": "system", "content": _latest_language_instruction(message.content)})
        content = _clean_historical_user_message(message.content) if message.role == "user" and index != latest_user_index else message.content
        if content:
            outgoing.append({"role": message.role, "content": content})
    return outgoing

