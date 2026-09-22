"""
Disease Detection Vision Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.disease_client import DiseaseAPIClient
from src.tools.base import BaseTool, ToolResult


class DiseaseDetectionTool(BaseTool):
    name = "disease_detection"
    description = "Analyzes leaf image URLs to diagnose plant diseases and severity."
    parameters_schema = {
        "type": "object",
        "properties": {
            "image_url": {"type": "string", "description": "URL of affected leaf image"}
        },
        "required": ["image_url"],
    }

    def __init__(self, client: Optional[DiseaseAPIClient] = None):
        self.client = client or DiseaseAPIClient()

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        image_url = kwargs.get("image_url")
        if not image_url:
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=["Missing required parameter 'image_url'"],
            )

        try:
            data = await self.client.predict_disease(image_url=image_url)
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=data.get("confidence", 0.92),
                latency_ms=latency,
                source="disease_cv_ml_service",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
