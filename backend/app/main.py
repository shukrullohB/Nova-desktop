from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.ai.runtime_settings import RuntimeAISettingsManager
from app.api.routes.chat import router as chat_router
from app.api.routes.health import router as health_router
from app.api.routes.settings import router as settings_router

app = FastAPI(title="NOVA Backend", version="0.1.0")
app.state.ai_runtime = RuntimeAISettingsManager()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:1420", "http://tauri.localhost"],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type"],
)
app.include_router(health_router)
app.include_router(chat_router)
app.include_router(settings_router)
