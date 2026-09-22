"""
Circuit Breaker State Machine for protecting external service REST calls.
States: CLOSED (Normal), OPEN (Tripped/Failing), HALF_OPEN (Trial Recovery).
"""

import time
from enum import Enum
from typing import Dict
from src.core.exceptions import AIAppException
from src.core.logging import get_logger

logger = get_logger("circuit_breaker")


class CircuitState(str, Enum):
    CLOSED = "CLOSED"
    OPEN = "OPEN"
    HALF_OPEN = "HALF_OPEN"


class CircuitBreakerOpenException(AIAppException):
    """
    Raised when a call is attempted while the circuit breaker is OPEN.
    """

    def __init__(self, service_name: str):
        super().__init__(
            message=f"Circuit Breaker for '{service_name}' is OPEN. Requests blocked to prevent cascading failure.",
            status_code=503,
            error_code="CIRCUIT_BREAKER_OPEN",
        )


class CircuitBreaker:
    """
    Circuit Breaker pattern implementation.
    """

    def __init__(
        self,
        service_name: str,
        failure_threshold: int = 3,
        recovery_timeout_seconds: float = 30.0,
    ):
        self.service_name = service_name
        self.failure_threshold = failure_threshold
        self.recovery_timeout_seconds = recovery_timeout_seconds
        self.state = CircuitState.CLOSED
        self.failure_count = 0
        self.last_state_change = time.time()

    def before_call(self) -> None:
        """
        Check state before allowing an external request.
        """
        now = time.time()
        if self.state == CircuitState.OPEN:
            if now - self.last_state_change > self.recovery_timeout_seconds:
                self.state = CircuitState.HALF_OPEN
                self.last_state_change = now
                logger.info(
                    f"Circuit Breaker for '{self.service_name}' transitioning to HALF_OPEN (Trial Mode)."
                )
            else:
                raise CircuitBreakerOpenException(self.service_name)

    def record_success(self) -> None:
        """
        Record a successful request.
        """
        if self.state in (CircuitState.HALF_OPEN, CircuitState.OPEN):
            logger.info(
                f"Circuit Breaker for '{self.service_name}' recovered and reset to CLOSED."
            )
        self.failure_count = 0
        self.state = CircuitState.CLOSED
        self.last_state_change = time.time()

    def record_failure(self) -> None:
        """
        Record a failed request.
        """
        self.failure_count += 1
        logger.warning(
            f"Circuit Breaker failure recorded for '{self.service_name}' ({self.failure_count}/{self.failure_threshold})"
        )

        if self.failure_count >= self.failure_threshold:
            self.state = CircuitState.OPEN
            self.last_state_change = time.time()
            logger.error(
                f"Circuit Breaker for '{self.service_name}' TRIPPED to OPEN state."
            )
