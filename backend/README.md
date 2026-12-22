# NOVA Backend

Minimal FastAPI service for NOVA. The Vite/Tauri frontend uses port `1420`, so
the backend listens on port `8000` by default.

## Manual setup (PowerShell)

From `D:\NOVA`:

```powershell
py -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Check `GET http://127.0.0.1:8000/health`. It returns:

```json
{"status":"ok","app":"NOVA"}
```

Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

## AI provider

The backend uses the deterministic Mock Provider by default and requires no AI
runtime or API key:

```powershell
$env:NOVA_AI_PROVIDER = "mock"
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

To use a local Ollama installation, start Ollama separately and ensure the
`qwen3:1.7b` model is already available. NOVA does not download models. Then
start the backend with:

```powershell
$env:NOVA_AI_PROVIDER = "ollama"
$env:NOVA_OLLAMA_BASE_URL = "http://127.0.0.1:11434"
$env:NOVA_OLLAMA_MODEL = "qwen3:1.7b"
$env:NOVA_OLLAMA_TIMEOUT_SECONDS = "120"
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

The Ollama settings default to those values. To switch back to mock mode, stop
the backend and start it with `NOVA_AI_PROVIDER` set to `mock` (or remove that
environment variable).

Conversation context is kept only in the running NOVA frontend session. The
backend retains at most the newest 8 previous messages and 6000 total history
characters per request. Each history entry is limited to 4000 characters;
older complete messages are dropped first. Context is not persisted after the
application closes.
