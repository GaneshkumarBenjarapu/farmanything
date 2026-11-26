"""
Crop Recommendation Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.crop_client import CropAPIClient
from src.services.model_loader import model_loader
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
            "temperature": {"type": "number"},
            "humidity": {"type": "number"},
        },
        "required": ["nitrogen", "phosphorus", "potassium", "ph", "rainfall"],
    }

    def __init__(self, client: Optional[CropAPIClient] = None):
        self.client = client

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            if self.client is not None:
                data = await self.client.get_crop_recommendation(
                    nitrogen=float(kwargs.get("nitrogen", 0)),
                    phosphorus=float(kwargs.get("phosphorus", 0)),
                    potassium=float(kwargs.get("potassium", 0)),
                    ph=float(kwargs.get("ph", 6.5)),
                    rainfall=float(kwargs.get("rainfall", 100)),
                )
            else:
                if model_loader.crop_model is not None:
                    import numpy as np
                    features = np.array([[
                        float(kwargs.get("nitrogen", 90)),
                        float(kwargs.get("phosphorus", 42)),
                        float(kwargs.get("potassium", 43)),
                        float(kwargs.get("temperature", 25.0)),
                        float(kwargs.get("humidity", 50.0)),
                        float(kwargs.get("ph", 6.5)),
                        float(kwargs.get("rainfall", 200.0)),
                    ]])
                    prediction = model_loader.crop_model.predict(features)[0]
                    data = {"crop": str(prediction), "confidence": 0.95}
                else:
                    data = {"crop": "rice", "confidence": 0.85}

            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=float(data.get("confidence", 0.95)),
                latency_ms=latency,
                source="crop_rec_service",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
