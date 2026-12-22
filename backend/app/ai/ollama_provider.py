import asyncio
import json
from collections.abc import Sequence
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.ai.errors import ProviderError
from app.ai.provider import ConversationMessage


class OllamaProvider:
    def __init__(self, base_url: str, model: str, timeout_seconds: float) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout_seconds = timeout_seconds

    async def generate(self, messages: Sequence[ConversationMessage]) -> str:
        return await asyncio.to_thread(self._generate_sync, messages)

    def _generate_sync(self, messages: Sequence[ConversationMessage]) -> str:
        request_body = {
            "model": self._model,
            "messages": [{"role": entry.role, "content": entry.content} for entry in messages],
            "stream": False,
            "options": {"num_ctx": 4096},
            "keep_alive": "5m",
        }
        request = Request(
            f"{self._base_url}/api/chat",
            data=json.dumps(request_body).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=self._timeout_seconds) as response:
                body = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            error_body = error.read(4096).decode("utf-8", errors="replace").lower()
            if error.code == 404 and "model" in error_body and "not found" in error_body:
                raise ProviderError("Configured local AI model was not found. Check the configured model name.") from error
            raise ProviderError("Local AI service returned an error. Check that Ollama and the configured model are available.") from error
        except URLError as error:
            if isinstance(error.reason, TimeoutError):
                raise ProviderError("Local AI generation timed out. Try again or reduce the request complexity.") from error
            raise ProviderError("Local AI service is unavailable. Make sure Ollama is running.") from error
        except TimeoutError as error:
            raise ProviderError("Local AI generation timed out. Try again or reduce the request complexity.") from error
        except OSError as error:
            raise ProviderError("Local AI service is unavailable. Make sure Ollama is running.") from error
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise ProviderError("Local AI service returned an invalid response.") from error

        if not isinstance(body, dict):
            raise ProviderError("Local AI service returned an invalid response.")
        message_data = body.get("message")
        content = message_data.get("content") if isinstance(message_data, dict) else None
        if not isinstance(content, str) or not content.strip():
            raise ProviderError("Local AI service returned an empty or invalid response.")
        return content.strip()
