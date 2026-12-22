from fastapi import APIRouter, HTTPException, Request

from app.ai.context import prepare_history
from app.ai.errors import ProviderError
from app.ai.provider import ConversationMessage
from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/v1/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
async def chat(request: ChatRequest, http_request: Request) -> ChatResponse:
    snapshot = http_request.app.state.ai_runtime.snapshot()
    try:
        history = prepare_history(
            [ConversationMessage(role=item.role, content=item.content) for item in request.history],
            request.message,
        )
        messages = [*history, ConversationMessage(role="user", content=request.message)]
        reply = await snapshot.router.generate(messages)
    except ProviderError as error:
        raise HTTPException(status_code=503, detail="The configured AI provider is temporarily unavailable.") from error
    return ChatResponse(reply=reply, mode="local", provider=snapshot.settings.provider)
