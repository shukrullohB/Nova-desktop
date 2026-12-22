# NOVA Backend

FastAPI service for NOVA. The frontend uses port `1420`; the backend listens on
`127.0.0.1:8000` by default.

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

## AI provider and runtime settings

NOVA supports the deterministic `mock` provider and a local `ollama` provider.
Mock is the default and does not require Ollama. Startup defaults come from:

- `NOVA_AI_PROVIDER` (`mock` by default)
- `NOVA_OLLAMA_BASE_URL` (`http://127.0.0.1:11434` by default)
- `NOVA_OLLAMA_MODEL` (`qwen3:1.7b` by default)
- `NOVA_OLLAMA_TIMEOUT_SECONDS` (`120` by default)

Ollama model discovery uses its local `GET /api/tags` and `GET /api/ps`
endpoints. NOVA only lists installed models; it does not download, delete, or
preload them. The configured Ollama URL is backend-owned and is not accepted
from frontend settings requests.

### Settings endpoints

`GET /api/v1/settings/ai` returns the active provider/model and generation
settings, plus Ollama availability, installed model metadata, and currently
running model names. The response remains useful while Ollama is offline so
that Mock can still be selected.

`PUT /api/v1/settings/ai` accepts:

```json
{
  "provider": "ollama",
  "model": "qwen3:1.7b",
  "temperature": null,
  "max_output_tokens": null
}
```

`provider` must be `mock` or `ollama`. Ollama model names must exactly match
an installed model. `temperature` may be `null` (Ollama model default) or a
number from `0.0` to `1.0`. `max_output_tokens` may be `null` (model default),
`128`, `256`, `512`, or `1024`. Ollama receives these as its documented
`temperature` and `num_predict` options. NOVA keeps `num_ctx` fixed at 4096.
Mock accepts no model or generation settings.

Switching to Mock does not require Ollama. Activating Ollama checks availability
and the exact installed model first; failure leaves the current provider
unchanged. Chat requests capture the active provider/model/settings snapshot
when they begin. Applying new settings affects subsequent requests while
in-flight requests finish with their original snapshot.

Settings changed through the UI are held in backend memory only. They do not
modify environment variables or write local settings files. Restarting FastAPI
restores the startup environment defaults.

Conversation context remains in the running frontend session. The backend
retains at most the newest 8 previous messages and 6000 total history
characters per request; context is not persisted after the application closes.
