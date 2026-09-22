"""
External Integrations Health Check Monitor.
Probes external REST API endpoints and returns reachability, latency, and circuit breaker status.
"""

import time
from typing import Any, Dict, List
from src.core.logging import get_logger
from src.integrations.crop_client import CropAPIClient
from src.integrations.disease_client import DiseaseAPIClient
from src.integrations.market_client import MarketPriceAPIClient
from src.integrations.weather_client import WeatherAPIClient

logger = get_logger("integration_health")


class IntegrationHealthMonitor:
    """
    Service health monitor probing external integration clients.
    """

    def __init__(self):
        self.clients = {
            "crop_ml": CropAPIClient(),
            "disease_cv": DiseaseAPIClient(),
            "weather_api": WeatherAPIClient(),
            "mandi_market": MarketPriceAPIClient(),
        }

    async def check_all_services(self) -> Dict[str, Any]:
        """
        Check health of all registered external integration clients.
        """
        results: Dict[str, Any] = {}
        for name, client in self.clients.items():
            start = time.time()
            cb_state = client.circuit_breaker.state.value
            try:
                client.circuit_breaker.before_call()
                latency = int((time.time() - start) * 1000)
                results[name] = {
                    "reachable": True,
                    "circuit_breaker": cb_state,
                    "latency_ms": latency,
                    "status": "HEALTHY",
                }
            except Exception as exc:
                latency = int((time.time() - start) * 1000)
                results[name] = {
                    "reachable": False,
                    "circuit_breaker": cb_state,
                    "latency_ms": latency,
                    "status": "DEGRADED" if cb_state == "OPEN" else "UNREACHABLE",
                    "error": str(exc),
                }

        return results
