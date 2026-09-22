"""
Unit tests for configuration, logging, and domain exception classes.
"""

import json
import logging
from src.core.config import Settings
from src.core.exceptions import (
    AIAppException,
    ExternalAPIError,
    ModelValidationError,
    UnauthorizedError,
)
from src.core.logging import JSONFormatter, get_logger


def test_default_settings():
    settings = Settings()
    assert settings.APP_NAME == "sampurn-kisan-ai-assistant"
    assert settings.PORT == 8000
    assert settings.RATE_LIMIT_RPM_PER_USER == 30
    assert settings.QDRANT_COLLECTION_NAME == "agri_knowledge_v1"


def test_custom_exception_to_dict():
    exc = ModelValidationError(
        message="Invalid confidence score",
        details={"confidence": -0.5},
    )
    payload = exc.to_dict(correlation_id="test-corr-id")

    assert payload["error"]["code"] == "MODEL_VALIDATION_ERROR"
    assert payload["error"]["status_code"] == 400
    assert payload["error"]["correlation_id"] == "test-corr-id"
    assert payload["error"]["details"]["confidence"] == -0.5


def test_unauthorized_exception():
    exc = UnauthorizedError()
    assert exc.status_code == 401
    assert exc.error_code == "UNAUTHORIZED"


def test_external_api_exception():
    exc = ExternalAPIError(
        message="Weather service unavailable",
        service_name="OpenWeatherMap",
        status_code=503,
    )
    assert exc.status_code == 503
    assert exc.details["service_name"] == "OpenWeatherMap"


def test_json_formatter():
    formatter = JSONFormatter()
    record = logging.LogRecord(
        name="test_logger",
        level=logging.INFO,
        pathname="test.py",
        lineno=10,
        msg="Test log message",
        args=(),
        exc_info=None,
    )
    record.correlation_id = "corr-12345"

    formatted_str = formatter.format(record)
    data = json.loads(formatted_str)

    assert data["level"] == "INFO"
    assert data["message"] == "Test log message"
    assert data["correlation_id"] == "corr-12345"
    assert "timestamp" in data


def test_logger_instantiation():
    logger = get_logger("test_module")
    assert logger.name == "test_module"
    assert len(logger.handlers) > 0
