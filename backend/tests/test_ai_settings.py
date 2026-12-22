import asyncio
import json
import os
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace
from unittest.mock import patch

from pydantic import ValidationError

from app.ai.router import AIRouter
from app.ai.runtime_settings import (
    OllamaModelNotInstalledError,
    OllamaUnavailableError,
    RuntimeAISettings,
    RuntimeAISettingsManager,
    RuntimeSnapshot,
    discover_ollama_sync,
)
from app.ai.provider import ConversationMessage
from app.api.routes.chat import chat
from app.api.routes.health import health
from app.api.routes.settings import get_ai_settings, update_ai_settings
from app.schemas.ai_settings import AISettingsUpdate
from app.schemas.chat import ChatRequest


class DiscoveryHandler(BaseHTTPRequestHandler):
    tags_body = json.dumps({"models": [{
        "name": "qwen3:1.7b",
        "size": 1_234_567_890,
        "details": {"parameter_size": "1.7B", "quantization_level": "Q4_K_M"},
    }]}).encode()
    ps_body = json.dumps({"models": [{"name": "qwen3:1.7b", "size_vram": 1}]}).encode()
    status = 200
    delay = 0.0
    paths: list[str] = []

    def do_GET(self) -> None:
        import time

        type(self).paths.append(self.path)
        if self.delay:
            time.sleep(self.delay)
        body = self.tags_body if self.path == "/api/tags" else self.ps_body
        self.send_response(self.status)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        try:
            self.wfile.write(body)
        except OSError:
            pass

    def log_message(self, format: str, *args: object) -> None:
        del format, args


class SettingsCORSTests(unittest.TestCase):
    def test_explicit_frontend_origins_allow_settings_put(self) -> None:
        from app.main import app
        from fastapi.middleware.cors import CORSMiddleware

        middleware = next(item for item in app.user_middleware if item.cls is CORSMiddleware)
        self.assertEqual(middleware.kwargs["allow_origins"], ["http://localhost:1420", "http://tauri.localhost"])
        self.assertIn("PUT", middleware.kwargs["allow_methods"])
        self.assertNotIn("*", middleware.kwargs["allow_origins"])

class SettingsSchemaTests(unittest.TestCase):
    def test_valid_mock_and_ollama_configuration(self) -> None:
        self.assertEqual(AISettingsUpdate(provider="mock"), AISettingsUpdate(
            provider="mock", model=None, temperature=None, max_output_tokens=None,
        ))
        settings = AISettingsUpdate(provider="ollama", model="qwen3:1.7b", temperature=0.6, max_output_tokens=512)
        self.assertEqual(settings.temperature, 0.6)
        self.assertEqual(settings.max_output_tokens, 512)

    def test_provider_model_and_generation_validation(self) -> None:
        invalid = [
            {"provider": "unknown"},
            {"provider": "ollama"},
            {"provider": "ollama", "model": "  "},
            {"provider": "mock", "model": "qwen3:1.7b"},
            {"provider": "mock", "temperature": 0.4},
            {"provider": "ollama", "model": "m", "temperature": -0.1},
            {"provider": "ollama", "model": "m", "temperature": 1.1},
            {"provider": "ollama", "model": "m", "max_output_tokens": 300},
            {"provider": "mock", "unexpected": True},
        ]
        for payload in invalid:
            with self.subTest(payload=payload):
                with self.assertRaises(ValidationError):
                    AISettingsUpdate.model_validate(payload)

    def test_model_defaults_remain_none(self) -> None:
        settings = AISettingsUpdate(provider="ollama", model="qwen3:1.7b")
        self.assertIsNone(settings.temperature)
        self.assertIsNone(settings.max_output_tokens)


class OllamaDiscoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), DiscoveryHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self) -> None:
        DiscoveryHandler.tags_body = json.dumps({"models": [{
            "name": "qwen3:1.7b", "size": 1_234_567_890,
            "details": {"parameter_size": "1.7B", "quantization_level": "Q4_K_M"},
        }]}).encode()
        DiscoveryHandler.ps_body = json.dumps({"models": [{"name": "qwen3:1.7b"}]}).encode()
        DiscoveryHandler.status = 200
        DiscoveryHandler.delay = 0
        DiscoveryHandler.paths = []

    def test_reads_installed_and_running_models_from_native_endpoints(self) -> None:
        status = discover_ollama_sync(self.base_url)
        self.assertTrue(status.available)
        self.assertEqual([item.name for item in status.installed_models], ["qwen3:1.7b"])
        self.assertEqual(status.installed_models[0].parameter_size, "1.7B")
        self.assertEqual(status.installed_models[0].quantization_level, "Q4_K_M")
        self.assertIn("qwen3:1.7b", status.running_models)
        self.assertEqual(DiscoveryHandler.paths, ["/api/tags", "/api/ps"])

    def test_empty_models_are_a_valid_connected_response(self) -> None:
        DiscoveryHandler.tags_body = b'{"models":[]}'
        DiscoveryHandler.ps_body = b'{"models":[]}'
        status = discover_ollama_sync(self.base_url)
        self.assertTrue(status.available)
        self.assertEqual(status.installed_models, ())
        self.assertEqual(status.running_models, ())

    def test_malformed_tag_or_process_payload_is_safe(self) -> None:
        DiscoveryHandler.tags_body = b"not-json"
        status = discover_ollama_sync(self.base_url)
        self.assertFalse(status.available)
        self.assertIn("invalid model list", status.error or "")
        self.assertNotIn("Traceback", status.error or "")
        DiscoveryHandler.tags_body = b'{"models":[]}'
        DiscoveryHandler.ps_body = b'{"models":"bad"}'
        status = discover_ollama_sync(self.base_url)
        self.assertTrue(status.available)
        self.assertEqual(status.running_models, ())
        self.assertIsNotNone(status.error)

    def test_connection_errors_and_invalid_url_are_safe(self) -> None:
        status = discover_ollama_sync("http://127.0.0.1:1")
        self.assertFalse(status.available)
        self.assertIn("offline", status.error or "")
        from app.ai.runtime_settings import discover_ollama
        invalid = asyncio.run(discover_ollama("file:///tmp/nope"))
        self.assertFalse(invalid.available)
        self.assertIn("invalid", invalid.error or "")

    def test_timeout_is_safe(self) -> None:
        with patch("app.ai.runtime_settings.urlopen", side_effect=TimeoutError):
            status = discover_ollama_sync(self.base_url)
        self.assertFalse(status.available)
        self.assertIn("Timed out", status.error or "")


class RuntimeSettingsTests(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), DiscoveryHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def manager(self) -> RuntimeAISettingsManager:
        with patch.dict(os.environ, {"NOVA_OLLAMA_BASE_URL": self.base_url}, clear=True):
            return RuntimeAISettingsManager()

    async def test_mock_is_default_and_switches_both_ways(self) -> None:
        manager = self.manager()
        self.assertEqual(manager.snapshot().settings.provider, "mock")
        active = await manager.apply("ollama", "qwen3:1.7b", 0.4, 256)
        self.assertEqual(active.settings.provider, "ollama")
        self.assertEqual(active.settings.model, "qwen3:1.7b")
        self.assertEqual(active.settings.temperature, 0.4)
        fallback = await manager.apply("mock", None, None, None)
        self.assertEqual(fallback.settings.provider, "mock")
        self.assertIsNone(fallback.settings.model)

    async def test_missing_model_or_offline_ollama_preserves_previous_settings(self) -> None:
        manager = self.manager()
        before = manager.snapshot()
        with self.assertRaises(OllamaModelNotInstalledError):
            await manager.apply("ollama", "missing:model", None, None)
        self.assertIs(manager.snapshot(), before)
        manager._ollama_base_url = "http://127.0.0.1:1"
        with self.assertRaises(OllamaUnavailableError):
            await manager.apply("ollama", "qwen3:1.7b", None, None)
        self.assertIs(manager.snapshot(), before)

    async def test_offline_get_and_failed_api_update_keep_mock_available(self) -> None:
        from fastapi import HTTPException

        manager = self.manager()
        manager._ollama_base_url = "http://127.0.0.1:1"
        request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(ai_runtime=manager)))
        before = await get_ai_settings(request)  # type: ignore[arg-type]
        self.assertEqual(before.active.provider, "mock")
        self.assertFalse(before.ollama.available)
        mock = await update_ai_settings(AISettingsUpdate(provider="mock"), request)  # type: ignore[arg-type]
        self.assertEqual(mock.active.provider, "mock")
        with self.assertRaises(HTTPException) as raised:
            await update_ai_settings(
                AISettingsUpdate(provider="ollama", model="qwen3:1.7b"), request,  # type: ignore[arg-type]
            )
        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(manager.snapshot().settings.provider, "mock")

    async def test_uninstalled_model_api_error_does_not_switch_provider(self) -> None:
        from fastapi import HTTPException

        manager = self.manager()
        request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(ai_runtime=manager)))
        with self.assertRaises(HTTPException) as raised:
            await update_ai_settings(
                AISettingsUpdate(provider="ollama", model="not-installed:latest"), request,  # type: ignore[arg-type]
            )
        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(manager.snapshot().settings.provider, "mock")
    async def test_snapshot_keeps_inflight_router_after_runtime_switch(self) -> None:
        manager = self.manager()
        started = asyncio.Event()
        release = asyncio.Event()

        class SlowRouter:
            provider_name = "ollama"
            model_name = "qwen3:1.7b"
            temperature = None
            max_output_tokens = None

            async def generate(self, messages):
                del messages
                started.set()
                await release.wait()
                return "reply from initial provider"

        initial = RuntimeSnapshot(RuntimeAISettings("ollama", "qwen3:1.7b", None, None), SlowRouter())  # type: ignore[arg-type]
        manager._snapshot = initial
        task = asyncio.create_task(initial.router.generate([ConversationMessage("user", "hello")]))
        await started.wait()
        await manager.apply("mock", None, None, None)
        release.set()
        self.assertEqual(await task, "reply from initial provider")
        self.assertIs(manager.snapshot(), not_initial := manager.snapshot())
        self.assertEqual(not_initial.settings.provider, "mock")
        self.assertIsNot(manager.snapshot(), initial)

    async def test_settings_routes_and_chat_use_runtime_manager(self) -> None:
        manager = self.manager()
        request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(ai_runtime=manager)))
        offline_or_online = await get_ai_settings(request)  # type: ignore[arg-type]
        self.assertEqual(offline_or_online.active.provider, "mock")
        applied = await update_ai_settings(
            AISettingsUpdate(provider="ollama", model="qwen3:1.7b", temperature=0.3, max_output_tokens=128),
            request,  # type: ignore[arg-type]
        )
        self.assertEqual(applied.active.provider, "ollama")
        self.assertEqual(applied.active.temperature, 0.3)
        await manager.apply("mock", None, None, None)
        result = await chat(ChatRequest(message="hello"), request)  # type: ignore[arg-type]
        self.assertEqual(result.provider, "mock")
        self.assertEqual(health(), {"status": "ok", "app": "NOVA"})


if __name__ == "__main__":
    unittest.main()
