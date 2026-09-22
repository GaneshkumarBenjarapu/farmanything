"""
Structured JSON logger implementation for Observability & Distributed Tracing.
"""

import json
import logging
import sys
from datetime import datetime, timezone
from typing import Any, Dict


class JSONFormatter(logging.Formatter):
    """
    Custom log formatter outputting single-line structured JSON logs.
    """

    def format(self, record: logging.LogRecord) -> str:
        log_object: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        }

        # Inject correlation_id if present in log record
        if hasattr(record, "correlation_id"):
            log_object["correlation_id"] = getattr(record, "correlation_id")

        # Inject extra parameters passed in log calls
        if hasattr(record, "extra_data") and isinstance(record.extra_data, dict):
            log_object["details"] = record.extra_data

        # Include exception tracebacks if present
        if record.exc_info:
            log_object["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_object, ensure_ascii=False)


def get_logger(name: str = "sampurn_kisan") -> logging.Logger:
    """
    Returns a configured logger instance producing structured JSON output.
    """
    logger = logging.getLogger(name)

    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(JSONFormatter())
        logger.addHandler(handler)
        logger.propagate = False

    from src.core.config import settings

    log_level = getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO)
    logger.setLevel(log_level)

    return logger
