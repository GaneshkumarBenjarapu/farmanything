"""
V1 Health Check and Diagnostics API Router.
"""

from fastapi import APIRouter, Depends, Request
from src.api.dependencies import get_health_monitor
from src.api.middleware import create_standard_response
from src.integrations.health import IntegrationHealthMonitor

router = APIRouter(prefix="/health", tags=["Health & Diagnostics"])


@router.get("", summary="Microservice Health Probe", description="Returns liveness and readiness status of the AI Assistant microservice.")
async def health_check(request: Request):
    request_id = getattr(request.state, "request_id", "req_default")
    return create_standard_response(
        data={"status": "UP", "service": "sampurn-kisan-ai-assistant", "version": "1.0.0"},
        request_id=request_id,
        success=True,
    )


@router.get("/integrations", summary="External API Integrations Health", description="Probes all external ML REST endpoints and circuit breakers.")
async def integrations_health(
    request: Request,
    monitor: IntegrationHealthMonitor = Depends(get_health_monitor),
):
    request_id = getattr(request.state, "request_id", "req_default")
    health_data = await monitor.check_all_services()
    return create_standard_response(
        data=health_data,
        request_id=request_id,
        success=True,
    )
