from fastapi import APIRouter, HTTPException, Request

from app.ai.errors import ProviderConfigurationError
from app.ai.runtime_settings import OllamaModelNotInstalledError, OllamaStatus, OllamaUnavailableError, RuntimeAISettingsManager, RuntimeSnapshot
from app.schemas.ai_settings import (
    AISettingsResponse,
    ActiveAISettings,
    InstalledModelInfo,
    OllamaConnectionInfo,
    AISettingsUpdate,
)

router = APIRouter(prefix="/api/v1/settings/ai", tags=["settings"])


def _manager(request: Request) -> RuntimeAISettingsManager:
    return request.app.state.ai_runtime


def _to_response(snapshot: RuntimeSnapshot, status: OllamaStatus) -> AISettingsResponse:
    return AISettingsResponse(
        active=ActiveAISettings(
            provider=snapshot.settings.provider,
            model=snapshot.settings.model,
            temperature=snapshot.settings.temperature,
            max_output_tokens=snapshot.settings.max_output_tokens,
        ),
        ollama=OllamaConnectionInfo(
            available=status.available,
            error=status.error,
            installed_models=[
                InstalledModelInfo(
                    name=model.name,
                    parameter_size=model.parameter_size,
                    quantization_level=model.quantization_level,
                    size_bytes=model.size_bytes,
                    loaded=model.name in status.running_models,
                )
                for model in status.installed_models
            ],
            running_models=list(status.running_models),
        ),
    )


@router.get("", response_model=AISettingsResponse)
async def get_ai_settings(request: Request) -> AISettingsResponse:
    snapshot, status = await _manager(request).inspect()
    return _to_response(snapshot, status)


@router.put("", response_model=AISettingsResponse)
async def update_ai_settings(body: AISettingsUpdate, request: Request) -> AISettingsResponse:
    try:
        await _manager(request).apply(
            body.provider,
            body.model,
            body.temperature,
            body.max_output_tokens,
        )
    except OllamaUnavailableError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except OllamaModelNotInstalledError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ProviderConfigurationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    snapshot, status = await _manager(request).inspect()
    return _to_response(snapshot, status)
