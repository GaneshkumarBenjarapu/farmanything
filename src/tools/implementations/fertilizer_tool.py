"""
Fertilizer Recommendation Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.fertilizer_client import FertilizerAPIClient
from src.services.model_loader import model_loader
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

    def __init__(self, client: Optional[FertilizerAPIClient] = None):
        self.client = client

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            if self.client is not None:
                data = await self.client.calculate_dosage(
                    crop_name=kwargs.get("Crop_Type", "wheat"),
                    soil_type=kwargs.get("Soil_Type", "Loamy"),
                    nitrogen=float(kwargs.get("Nitrogen", 40)),
                    phosphorus=float(kwargs.get("Phosphorous", kwargs.get("Phosphorus", 20))),
                    potassium=float(kwargs.get("Potassium", 20)),
                )
            else:
                if model_loader.fertilizer_model is not None:
                    import numpy as np
                    soil_type = kwargs.get("Soil_Type", "Loamy")
                    crop_type = kwargs.get("Crop_Type", "wheat")

                    soil_encoded = 0
                    if model_loader.soil_encoder:
                        try:
                            soil_encoded = model_loader.soil_encoder.transform([soil_type])[0]
                        except Exception:
                            soil_encoded = 0

                    crop_encoded = 0
                    if model_loader.crop_encoder:
                        try:
                            crop_encoded = model_loader.crop_encoder.transform([crop_type])[0]
                        except Exception:
                            crop_encoded = 0

                    features = np.array([[
                        float(kwargs.get("Temperature", 25.0)),
                        float(kwargs.get("Humidity", 50.0)),
                        float(kwargs.get("Moisture", 30.0)),
                        soil_encoded,
                        crop_encoded,
                        float(kwargs.get("Nitrogen", 40)),
                        float(kwargs.get("Potassium", 20)),
                        float(kwargs.get("Phosphorous", kwargs.get("Phosphorus", 20))),
                    ]])
                    prediction = model_loader.fertilizer_model.predict(features)[0]
                    fert = prediction
                    if model_loader.fertilizer_encoder:
                        try:
                            fert = model_loader.fertilizer_encoder.inverse_transform([prediction])[0]
                        except Exception:
                            pass
                    data = {"fertilizer": str(fert), "confidence": 0.95}
                else:
                    data = {"fertilizer": "Urea", "confidence": 0.85}

            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=float(data.get("confidence", 0.95)),
                latency_ms=latency,
                source="fertilizer_rec_service",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
