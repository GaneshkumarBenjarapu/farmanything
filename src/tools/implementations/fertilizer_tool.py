"""
Fertilizer Recommendation Tool wrapper.
"""

import time
import requests
from src.tools.base import BaseTool, ToolResult

class FertilizerRecommendationTool(BaseTool):
    name = "fertilizer_recommendation"
    description = "Recommends optimal fertilizer based on soil type, crop, and N-P-K."
    parameters_schema = {
        "type": "object",
        "properties": {
            "Crop_Type": {"type": "string"},
            "Soil_Type": {"type": "string"},
            "Nitrogen": {"type": "number"},
            "Phosphorous": {"type": "number"},
            "Potassium": {"type": "number"},
            "Temperature": {"type": "number"},
            "Humidity": {"type": "number"},
            "Moisture": {"type": "number"},
        },
        "required": ["Crop_Type", "Soil_Type", "Nitrogen", "Phosphorous", "Potassium"],
    }

    def __init__(self):
        pass

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            # Ensure defaults for moisture/temp if missing since API expects them
            payload = {
                "Crop_Type": kwargs.get("Crop_Type", "wheat"),
                "Soil_Type": kwargs.get("Soil_Type", "Loamy"),
                "Nitrogen": kwargs.get("Nitrogen", 40),
                "Phosphorous": kwargs.get("Phosphorous", 20),
                "Potassium": kwargs.get("Potassium", 20),
                "Temperature": kwargs.get("Temperature", 25.0),
                "Humidity": kwargs.get("Humidity", 50.0),
                "Moisture": kwargs.get("Moisture", 30.0),
            }
            res = requests.post('http://localhost:8000/api/v1/fertilizer-recommendation', json=payload)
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
