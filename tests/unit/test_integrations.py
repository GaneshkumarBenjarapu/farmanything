"""
Unit tests for Circuit Breaker state transitions, Health Monitor probes, and Integration Clients.
"""

import pytest
from src.core.exceptions import ExternalAPIError
from src.integrations.circuit_breaker import (
    CircuitBreaker,
    CircuitBreakerOpenException,
    CircuitState,
)
from src.integrations.health import IntegrationHealthMonitor


def test_circuit_breaker_tripping_and_recovery():
    cb = CircuitBreaker(service_name="test_service", failure_threshold=2, recovery_timeout_seconds=0.1)

    assert cb.state == CircuitState.CLOSED

    # Record 1st failure
    cb.record_failure()
    assert cb.state == CircuitState.CLOSED

    # Record 2nd failure => Should trip to OPEN
    cb.record_failure()
    assert cb.state == CircuitState.OPEN

    # Subsequent call before timeout should raise CircuitBreakerOpenException
    with pytest.raises(CircuitBreakerOpenException):
        cb.before_call()

    # Sleep to trigger HALF_OPEN transition
    import time
    time.sleep(0.15)

    # before_call() should transition to HALF_OPEN
    cb.before_call()
    assert cb.state == CircuitState.HALF_OPEN

    # Successful call resets to CLOSED
    cb.record_success()
    assert cb.state == CircuitState.CLOSED
    assert cb.failure_count == 0


@pytest.mark.asyncio
async def test_integration_health_monitor():
    monitor = IntegrationHealthMonitor()
    health_data = await monitor.check_all_services()

    assert "crop_ml" in health_data
    assert "disease_cv" in health_data
    assert "weather_api" in health_data
    assert "mandi_market" in health_data
    assert health_data["crop_ml"]["circuit_breaker"] == "CLOSED"
