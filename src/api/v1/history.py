"""
V1 Conversation History API Router.
"""

from fastapi import APIRouter, Depends, Header, Query, Request
from src.api.dependencies import get_chat_service
from src.api.middleware import create_standard_response
from src.services.chat_service import ChatOrchestrationService

router = APIRouter(prefix="/history", tags=["Conversation History"])


@router.get("", summary="Get Conversation History", description="Retrieves recent sliding window turns for session.")
async def get_history(
    session_id: str = Query(..., description="Unique conversation session identifier"),
    request: Request = None,
    x_user_id: str = Header("farmer_default", alias="X-User-ID"),
    service: ChatOrchestrationService = Depends(get_chat_service),
):
    request_id = getattr(request.state, "request_id", "req_default") if request else "req_default"
    turns = await service.memory.st.get_recent_history(session_id)

    return create_standard_response(
        data={"session_id": session_id, "turns": turns},
        request_id=request_id,
        success=True,
    )
