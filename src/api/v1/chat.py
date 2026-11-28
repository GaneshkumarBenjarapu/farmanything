"""
V1 Chat API Router supporting Synchronous and Typed SSE Token Streaming endpoints.
"""

import json
import time
from typing import AsyncGenerator, Optional, Dict, Any
from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request
from fastapi.responses import StreamingResponse
from src.api.dependencies import get_chat_service
from src.api.middleware import create_standard_response
from src.api.v1.auth import get_current_user_optional
from src.schemas.chat import ChatRequest
from src.services.chat_service import ChatOrchestrationService

router = APIRouter(prefix="/chat", tags=["Chat Assistant"])


@router.post("", summary="Synchronous Chat Completion", description="Executes end-to-end reasoning and returns structured response envelope.")
async def chat_completion(
    request_body: ChatRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
    x_user_id: str = Header("farmer_default", alias="X-User-ID"),
    x_language: str = Header("hi-IN", alias="X-Language"),
    service: ChatOrchestrationService = Depends(get_chat_service),
):
    request_id = getattr(request.state, "request_id", "req_default")
    start_time = time.time()

    # Prioritize verified authenticated farmer identity from JWT
    effective_farmer_id = (current_user.get("id") or current_user.get("farmer_id")) if current_user else x_user_id

    chat_resp = await service.process_chat_request(
        request=request_body,
        farmer_id=effective_farmer_id,
        preferred_language=x_language,
        background_tasks=background_tasks,
    )

    latency_ms = int((time.time() - start_time) * 1000)
    execution_info = {
        "latency_ms": latency_ms,
        "tools_used": [t.title for t in chat_resp.response.sources if t.type == "external_api"],
        "rag_used": any(t.type == "rag_document" for t in chat_resp.response.sources),
        "model": "qwen2.5:7b",
    }

    return create_standard_response(
        data=chat_resp.model_dump(),
        request_id=request_id,
        success=True,
        execution=execution_info,
    )


@router.post("/stream", summary="Typed SSE Token Stream", description="Delivers real-time typed Server-Sent Events (SSE).")
async def chat_completion_stream(
    request_body: ChatRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
    x_user_id: str = Header("farmer_default", alias="X-User-ID"),
    x_language: str = Header("hi-IN", alias="X-Language"),
    service: ChatOrchestrationService = Depends(get_chat_service),
):
    request_id = getattr(request.state, "request_id", "req_default")
    effective_farmer_id = (current_user.get("id") or current_user.get("farmer_id")) if current_user else x_user_id

    async def event_generator() -> AsyncGenerator[str, None]:
        # 1. event: start
        yield f"event: start\ndata: {json.dumps({'request_id': request_id, 'session_id': request_body.conversation_id})}\n\n"

        # 2. event: rag_started
        yield f"event: rag_started\ndata: {json.dumps({'status': 'Retrieving knowledge base documents...'})}\n\n"

        # 3. Stream real tokens from LLM generate_stream
        async for token in service.process_chat_stream(
            request=request_body,
            farmer_id=effective_farmer_id,
            preferred_language=x_language,
        ):
            yield f"event: token\ndata: {json.dumps({'chunk': token})}\n\n"

        # 4. event: done
        yield "event: done\ndata: {}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
