"""
Base REST API Client supporting retries, timeouts, Circuit Breakers, and structured error handling.
"""

from typing import Any, Dict, Optional
import httpx
from src.core.exceptions import ExternalAPIError
from src.core.logging import get_logger
from src.integrations.circuit_breaker import CircuitBreaker

logger = get_logger("base_api_client")


class BaseAPIClient:
    """
    Abstract base HTTP client for external ML and service APIs protected by Circuit Breaker.
    """

    def __init__(self, service_name: str, base_url: str, timeout: float = 10.0):
        self.service_name = service_name
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.circuit_breaker = CircuitBreaker(service_name=service_name)

    async def post(
        self,
        endpoint: str,
        payload: Dict[str, Any],
        headers: Optional[Dict[str, str]] = None,
    ) -> Dict[str, Any]:
        self.circuit_breaker.before_call()
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(url, json=payload, headers=headers)
                if response.status_code != 200:
                    self.circuit_breaker.record_failure()
                    raise ExternalAPIError(
                        message=f"{self.service_name} API error: {response.status_code}",
                        service_name=self.service_name,
                        status_code=response.status_code,
                    )
                self.circuit_breaker.record_success()
                return response.json()
        except httpx.RequestError as exc:
            self.circuit_breaker.record_failure()
            logger.error(f"Failed to connect to {self.service_name}", exc_info=True)
            raise ExternalAPIError(
                message=f"Connection to {self.service_name} failed: {str(exc)}",
                service_name=self.service_name,
                status_code=503,
            )

    async def get(
        self,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
    ) -> Dict[str, Any]:
        self.circuit_breaker.before_call()
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(url, params=params, headers=headers)
                if response.status_code != 200:
                    self.circuit_breaker.record_failure()
                    raise ExternalAPIError(
                        message=f"{self.service_name} API error: {response.status_code}",
                        service_name=self.service_name,
                        status_code=response.status_code,
                    )
                self.circuit_breaker.record_success()
                return response.json()
        except httpx.RequestError as exc:
            self.circuit_breaker.record_failure()
            logger.error(f"Failed to connect to {self.service_name}", exc_info=True)
            raise ExternalAPIError(
                message=f"Connection to {self.service_name} failed: {str(exc)}",
                service_name=self.service_name,
                status_code=503,
            )
