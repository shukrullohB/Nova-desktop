import asyncio
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from app.ai.errors import ProviderError
from app.ai.ollama_provider import OllamaProvider
from app.ai.provider import ConversationMessage


class OllamaHandler(BaseHTTPRequestHandler):
    response_status = 200
    response_body: bytes = b"{}"
    captured_request: dict[str, object] | None = None
    captured_path: str | None = None
    delay_seconds = 0.0

    def do_POST(self) -> None:
        import time

        length = int(self.headers["Content-Length"])
        type(self).captured_request = json.loads(self.rfile.read(length))
        type(self).captured_path = self.path
        if self.delay_seconds:
            time.sleep(self.delay_seconds)
        self.send_response(self.response_status)
        self.end_headers()
        try:
            self.wfile.write(self.response_body)
        except OSError:
            # The timeout test deliberately closes the client before this write.
            pass

    def log_message(self, format: str, *args: object) -> None:
        pass


class OllamaProviderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), OllamaHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self) -> None:
        OllamaHandler.response_status = 200
        OllamaHandler.response_body = json.dumps({"message": {"content": "Generated locally."}}).encode()
        OllamaHandler.captured_request = None
        OllamaHandler.captured_path = None
        OllamaHandler.delay_seconds = 0

    def provider(self, timeout: float = 1) -> OllamaProvider:
        return OllamaProvider(self.base_url, "qwen3:1.7b", timeout)

    def test_request_and_response_contract(self) -> None:
        messages = [
            ConversationMessage("user", "My name is Shukrullo."),
            ConversationMessage("assistant", "Nice to meet you, Shukrullo."),
            ConversationMessage("user", "What is my name?"),
        ]
        result = asyncio.run(self.provider().generate(messages))
        self.assertEqual(result, "Generated locally.")
        self.assertEqual(OllamaHandler.captured_path, "/api/chat")
        captured = OllamaHandler.captured_request
        self.assertEqual(captured["model"], "qwen3:1.7b")
        sent_messages = captured["messages"]
        self.assertEqual(sent_messages[0]["role"], "system")
        self.assertIn("Your permanent name is NOVA", sent_messages[0]["content"])
        self.assertEqual(sent_messages[1:3], [
            {"role": "user", "content": "My name is Shukrullo."},
            {"role": "assistant", "content": "Nice to meet you, Shukrullo."},
        ])
        self.assertIn("respond in English", sent_messages[3]["content"])
        self.assertEqual(sent_messages[4], {"role": "user", "content": "What is my name?"})
        self.assertEqual(captured["stream"], False)
        self.assertEqual(captured["options"], {"num_ctx": 4096})
        self.assertEqual(captured["keep_alive"], "5m")

    def test_cyrillic_transliteration_of_nova_is_normalized(self) -> None:
        OllamaHandler.response_body = json.dumps({"message": {"content": "Меня зовут НОВА."}}, ensure_ascii=False).encode("utf-8")
        result = asyncio.run(self.provider().generate([ConversationMessage("user", "What is your name?")]))
        self.assertEqual(result, "Меня зовут NOVA.")
    def test_generation_options_are_omitted_by_default_and_use_documented_fields(self) -> None:
        configured = OllamaProvider(self.base_url, "qwen3:1.7b", 1, temperature=0.3, max_output_tokens=512)
        asyncio.run(configured.generate([ConversationMessage("user", "hello")]))
        self.assertEqual(OllamaHandler.captured_request["options"], {
            "num_ctx": 4096,
            "temperature": 0.3,
            "num_predict": 512,
        })
        self.assertEqual(self.provider()._generate_sync.__name__, "_generate_sync")
    def test_empty_and_malformed_responses_fail(self) -> None:
        OllamaHandler.response_body = b'{"message":{"content":"  "}}'
        with self.assertRaisesRegex(ProviderError, "empty or invalid"):
            asyncio.run(self.provider().generate([ConversationMessage("user", "hello")]))
        OllamaHandler.response_body = b"not-json"
        with self.assertRaisesRegex(ProviderError, "invalid response"):
            asyncio.run(self.provider().generate([ConversationMessage("user", "hello")]))

    def test_missing_model_is_reported_safely(self) -> None:
        OllamaHandler.response_status = 404
        OllamaHandler.response_body = b'{"error":"model \'qwen3:1.7b\' not found"}'
        with self.assertRaisesRegex(ProviderError, "model was not found"):
            asyncio.run(self.provider().generate([ConversationMessage("user", "hello")]))

    def test_other_http_errors_are_reported_safely(self) -> None:
        OllamaHandler.response_status = 500
        OllamaHandler.response_body = b'{"error":"internal details"}'
        with self.assertRaisesRegex(ProviderError, "service returned an error") as raised:
            asyncio.run(self.provider().generate([ConversationMessage("user", "hello")]))
        self.assertNotIn("internal details", str(raised.exception))

    def test_timeout_is_reported(self) -> None:
        OllamaHandler.delay_seconds = 0.2
        with self.assertRaisesRegex(ProviderError, "timed out"):
            asyncio.run(self.provider(0.05).generate([ConversationMessage("user", "hello")]))

    def test_connection_failure_is_reported(self) -> None:
        port = 1
        with self.assertRaisesRegex(ProviderError, "service is unavailable"):
            asyncio.run(OllamaProvider(f"http://127.0.0.1:{port}", "qwen3:1.7b", 3).generate([ConversationMessage("user", "hello")]))


if __name__ == "__main__":
    unittest.main()
