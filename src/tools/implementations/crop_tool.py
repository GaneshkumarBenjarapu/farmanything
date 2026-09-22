"""
Crop Recommendation Tool wrapper.
"""

import time
import requests
from src.tools.base import BaseTool, ToolResult

class CropRecommendationTool(BaseTool):
    name = "crop_recommendation"
    description = "Recommends optimal agricultural crops based on soil N-P-K, pH, and rainfall."
    parameters_schema = {
        "type": "object",
        "properties": {
            "nitrogen": {"type": "number"},
            "phosphorus": {"type": "number"},
            "potassium": {"type": "number"},
            "ph": {"type": "number"},
            "rainfall": {"type": "number"},
        },
        "required": ["nitrogen", "phosphorus", "potassium", "ph", "rainfall"],
    }

    def __init__(self):
        pass

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            res = requests.post('http://localhost:8000/api/v1/crop-recommendation', json=kwargs)
            res.raise_for_status()
            data = res.json()
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=0.95,
                latency_ms=latency,
                source="local_ml_model",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
