"""
Fertilizer Recommendation REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class FertilizerAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="FertilizerRecommendationAPI",
            base_url=base_url or settings.FERTILIZER_REC_ML_API_URL,
        )

    async def calculate_dosage(
        self, crop_name: str, soil_type: str, nitrogen: float, phosphorus: float, potassium: float
    ) -> Dict[str, Any]:
        payload = {
            "crop_name": crop_name,
            "soil_type": soil_type,
            "soil_npk": {"n": nitrogen, "p": phosphorus, "k": potassium},
        }
        return await self.post("/calculate-dosage", payload=payload)
