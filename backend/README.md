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
