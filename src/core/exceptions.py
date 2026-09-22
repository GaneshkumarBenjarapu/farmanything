"""
Domain exception hierarchy and standard error responses.
"""

from datetime import datetime, timezone
from typing import Any, Dict, Optional


class AIAppException(Exception):
    """
    Base Exception class for Sampurn Kisan AI Assistant domain errors.
    """

    def __init__(
        self,
        message: str,
        error_code: str = "INTERNAL_SERVER_ERROR",
        status_code: int = 500,
        details: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.message = message
        self.error_code = error_code
        self.status_code = status_code
        self.details = details or {}

    def to_dict(self, correlation_id: Optional[str] = None) -> Dict[str, Any]:
        return {
            "error": {
                "code": self.error_code,
                "message": self.message,
                "status_code": self.status_code,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "correlation_id": correlation_id,
                "details": self.details,
            }
        }


class UnauthorizedError(AIAppException):
    def __init__(self, message: str = "Invalid or expired authorization token."):
        super().__init__(
            message=message,
            error_code="UNAUTHORIZED",
            status_code=401,
        )


class RateLimitExceededError(AIAppException):
    def __init__(self, message: str = "Rate limit exceeded. Please wait before retrying."):
        super().__init__(
            message=message,
            error_code="RATE_LIMIT_EXCEEDED",
            status_code=429,
        )


class ModelValidationError(AIAppException):
    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            message=message,
            error_code="MODEL_VALIDATION_ERROR",
            status_code=400,
            details=details,
        )


class ExternalAPIError(AIAppException):
    def __init__(
        self,
        message: str,
        service_name: str,
        status_code: int = 502,
        details: Optional[Dict[str, Any]] = None,
    ):
        full_details = details or {}
        full_details["service_name"] = service_name
        super().__init__(
            message=message,
            error_code="EXTERNAL_API_ERROR",
            status_code=status_code,
            details=full_details,
        )


class DatabaseError(AIAppException):
    def __init__(self, message: str, database_name: str = "mongo"):
        super().__init__(
            message=message,
            error_code="DATABASE_ERROR",
            status_code=500,
            details={"database": database_name},
        )
