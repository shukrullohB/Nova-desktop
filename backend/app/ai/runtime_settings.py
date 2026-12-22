import asyncio
import json
import os
from dataclasses import dataclass
from typing import Literal, cast
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import urlopen

from app.ai.errors import ProviderConfigurationError
from app.ai.router import AIRouter, create_ai_router


@dataclass(frozen=True)
class InstalledOllamaModel:
    name: str
    parameter_size: str | None
    quantization_level: str | None
    size_bytes: int | None


@dataclass(frozen=True)
class OllamaStatus:
    available: bool
    error: str | None
    installed_models: tuple[InstalledOllamaModel, ...]
    running_models: tuple[str, ...]


@dataclass(frozen=True)
class RuntimeAISettings:
    provider: Literal["mock", "ollama"]
    model: str | None
    temperature: float | None
    max_output_tokens: int | None


@dataclass(frozen=True)
class RuntimeSnapshot:
    settings: RuntimeAISettings
    router: AIRouter


class OllamaUnavailableError(Exception):
    """Ollama could not be reached or returned invalid discovery data."""


class OllamaModelNotInstalledError(Exception):
    """The requested Ollama model is not installed locally."""


def _request_json(base_url: str, endpoint: str) -> object:
    try:
        with urlopen(f"{base_url.rstrip('/')}{endpoint}", timeout=4) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise OllamaUnavailableError("Ollama returned an error while checking local models.") from error
    except URLError as error:
        if isinstance(error.reason, TimeoutError):
            raise OllamaUnavailableError("Timed out while checking the local Ollama service.") from error
        raise OllamaUnavailableError("Ollama is offline or unavailable.") from error
    except TimeoutError as error:
        raise OllamaUnavailableError("Timed out while checking the local Ollama service.") from error
    except OSError as error:
        raise OllamaUnavailableError("Ollama is offline or unavailable.") from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise OllamaUnavailableError("Ollama returned an invalid model list.") from error
    except ValueError as error:
        raise OllamaUnavailableError("The configured Ollama address is invalid.") from error


def discover_ollama_sync(base_url: str) -> OllamaStatus:
    try:
        tags_payload = _request_json(base_url, "/api/tags")
        if not isinstance(tags_payload, dict) or not isinstance(tags_payload.get("models"), list):
            raise OllamaUnavailableError("Ollama returned an invalid model list.")
        installed: list[InstalledOllamaModel] = []
        for item in tags_payload["models"]:
            if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"].strip():
                raise OllamaUnavailableError("Ollama returned an invalid model list.")
            details = item.get("details") if isinstance(item.get("details"), dict) else {}
            size = item.get("size")
            installed.append(InstalledOllamaModel(
                name=item["name"],
                parameter_size=details.get("parameter_size") if isinstance(details.get("parameter_size"), str) else None,
                quantization_level=details.get("quantization_level") if isinstance(details.get("quantization_level"), str) else None,
                size_bytes=size if isinstance(size, int) and not isinstance(size, bool) and size >= 0 else None,
            ))
    except OllamaUnavailableError as error:
        return OllamaStatus(False, str(error), (), ())

    try:
        ps_payload = _request_json(base_url, "/api/ps")
        if not isinstance(ps_payload, dict) or not isinstance(ps_payload.get("models"), list):
            raise OllamaUnavailableError("Ollama returned invalid running model information.")
        running: list[str] = []
        for item in ps_payload["models"]:
            if not isinstance(item, dict):
                raise OllamaUnavailableError("Ollama returned invalid running model information.")
            name = item.get("name", item.get("model"))
            if not isinstance(name, str) or not name.strip():
                raise OllamaUnavailableError("Ollama returned invalid running model information.")
            running.append(name)
        return OllamaStatus(True, None, tuple(installed), tuple(running))
    except OllamaUnavailableError as error:
        return OllamaStatus(True, str(error), tuple(installed), ())


async def discover_ollama(base_url: str) -> OllamaStatus:
    try:
        parsed = urlsplit(base_url)
        valid = parsed.scheme in {"http", "https"} and bool(parsed.hostname) and parsed.username is None and parsed.password is None
    except ValueError:
        valid = False
    if not valid:
        return OllamaStatus(False, "The configured Ollama address is invalid.", (), ())
    return await asyncio.to_thread(discover_ollama_sync, base_url)


class RuntimeAISettingsManager:
    """Owns one immutable runtime configuration and matching router snapshot."""

    def __init__(self) -> None:
        router = create_ai_router()
        self._snapshot = RuntimeSnapshot(
            RuntimeAISettings(
                provider=cast(Literal["mock", "ollama"], router.provider_name),
                model=router.model_name,
                temperature=router.temperature,
                max_output_tokens=router.max_output_tokens,
            ),
            router,
        )
        self._apply_lock = asyncio.Lock()
        self._ollama_base_url = os.getenv("NOVA_OLLAMA_BASE_URL", "http://127.0.0.1:11434").strip().rstrip("/")
        self._ollama_timeout_seconds = os.getenv("NOVA_OLLAMA_TIMEOUT_SECONDS", "120").strip()

    def snapshot(self) -> RuntimeSnapshot:
        return self._snapshot

    async def inspect(self) -> tuple[RuntimeSnapshot, OllamaStatus]:
        status = await discover_ollama(self._ollama_base_url)
        return self.snapshot(), status

    async def apply(
        self,
        provider: Literal["mock", "ollama"],
        model: str | None,
        temperature: float | None,
        max_output_tokens: int | None,
    ) -> RuntimeSnapshot:
        async with self._apply_lock:
            if provider == "mock":
                if model is not None or temperature is not None or max_output_tokens is not None:
                    raise ProviderConfigurationError("Model and generation settings are only available for Ollama.")
                next_router = create_ai_router("mock")
                next_settings = RuntimeAISettings("mock", None, None, None)
            else:
                if model is None or not model.strip():
                    raise ProviderConfigurationError("Select an installed Ollama model before applying settings.")
                status = await discover_ollama(self._ollama_base_url)
                if not status.available:
                    raise OllamaUnavailableError(status.error or "Ollama is offline or unavailable.")
                if not any(item.name == model for item in status.installed_models):
                    raise OllamaModelNotInstalledError("The selected model is no longer installed. Refresh the model list and choose an installed model.")
                next_router = create_ai_router(
                    "ollama",
                    model=model,
                    temperature=temperature,
                    max_output_tokens=max_output_tokens,
                    ollama_base_url=self._ollama_base_url,
                    ollama_timeout_seconds=self._ollama_timeout_seconds,
                )
                next_settings = RuntimeAISettings("ollama", model, temperature, max_output_tokens)

            self._snapshot = RuntimeSnapshot(next_settings, next_router)
            return self._snapshot
