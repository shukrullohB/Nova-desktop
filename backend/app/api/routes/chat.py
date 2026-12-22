from fastapi import APIRouter, HTTPException

from app.ai.errors import ProviderError
from app.ai.context import prepare_history
from app.ai.provider import ConversationMessage
from app.ai.router import create_ai_router
from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/v1/chat", tags=["chat"])
ai_router = create_ai_router()


@router.post("", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    try:
        history = prepare_history(
            [ConversationMessage(role=item.role, content=item.content) for item in request.history],
            request.message,
        )
        messages = [*history, ConversationMessage(role="user", content=request.message)]
        reply = await ai_router.generate(messages)
    except ProviderError as error:
        raise HTTPException(status_code=503, detail="The configured AI provider is temporarily unavailable.") from error
    return ChatResponse(reply=reply, mode="local", provider=ai_router.provider_name)
