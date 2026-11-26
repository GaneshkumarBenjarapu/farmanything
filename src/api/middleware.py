"""
FastAPI Middleware for Correlation IDs, Request Logging, and Standardized Envelope Responses.
"""

import time
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Optional
from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from src.core.exceptions import AIAppException
from src.core.logging import get_logger

logger = get_logger("api_middleware")


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        request.state.request_id = request_id

        start_time = time.time()
        response = await call_next(request)
        latency_ms = int((time.time() - start_time) * 1000)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time-MS"] = str(latency_ms)

        logger.info(
            f"HTTP {request.method} {request.url.path} -> {response.status_code} ({latency_ms}ms)",
            extra={"request_id": request_id, "status_code": response.status_code},
        )

        return response


def create_standard_response(
    data: Any,
    request_id: str,
    success: bool = True,
    execution: Optional[Dict] = None,
    status_code: int = 200,
) -> JSONResponse:
    payload = {
        "success": success,
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "data": data,
        "execution": execution or {"latency_ms": 0, "tools_used": [], "rag_used": False, "model": "qwen2.5:7b"},
    }
    return JSONResponse(content=payload, status_code=status_code)


async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))

    if isinstance(exc, AIAppException):
        logger.warning(f"Domain exception: {exc.message}", extra={"request_id": request_id})
        return create_standard_response(
            data={"error": exc.message, "error_code": exc.error_code},
            request_id=request_id,
            success=False,
            status_code=exc.status_code,
        )

    from fastapi import HTTPException
    if isinstance(exc, HTTPException):
        logger.warning(f"HTTP exception: {exc.detail}", extra={"request_id": request_id})
        return create_standard_response(
            data={"error": exc.detail},
            request_id=request_id,
            success=False,
            status_code=exc.status_code,
        )

    logger.error(f"Unhandled server error: {str(exc)}", exc_info=True, extra={"request_id": request_id})
    return create_standard_response(
        data={"error": "An unexpected internal server error occurred.", "details": str(exc)},
        request_id=request_id,
        success=False,
        status_code=500,
    )
