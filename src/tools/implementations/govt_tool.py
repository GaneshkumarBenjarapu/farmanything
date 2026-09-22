"""
Government Agricultural Schemes Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.govt_scheme_client import GovtSchemeAPIClient
from src.tools.base import BaseTool, ToolResult


class GovernmentSchemesTool(BaseTool):
    name = "government_schemes"
    description = "Searches government agricultural subsidy and welfare schemes."
    parameters_schema = {
        "type": "object",
        "properties": {
            "crop": {"type": "string"},
            "category": {"type": "string"},
        },
    }

    def __init__(self, client: Optional[GovtSchemeAPIClient] = None):
        self.client = client or GovtSchemeAPIClient()

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            data = await self.client.search_schemes(
                crop=kwargs.get("crop"),
                category=kwargs.get("category"),
            )
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=1.0,
                latency_ms=latency,
                source="govt_schemes_db",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
