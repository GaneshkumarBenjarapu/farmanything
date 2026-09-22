"""
FastAPI Dependency Injection Container.
"""

from functools import lru_cache
from src.integrations.health import IntegrationHealthMonitor
from src.services.chat_service import ChatOrchestrationService


@lru_cache()
def get_chat_service() -> ChatOrchestrationService:
    """
    Provides singleton ChatOrchestrationService instance.
    """
    return ChatOrchestrationService()


@lru_cache()
def get_health_monitor() -> IntegrationHealthMonitor:
    """
    Provides singleton IntegrationHealthMonitor instance.
    """
    return IntegrationHealthMonitor()
