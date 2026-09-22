"""
Crop Recommendation ML REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class CropAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="CropRecommendationML",
            base_url=base_url or settings.CROP_REC_ML_API_URL,
        )

    async def get_crop_recommendation(
        self,
        nitrogen: float,
        phosphorus: float,
        potassium: float,
        ph: float,
        rainfall: float,
    ) -> Dict[str, Any]:
        payload = {
            "nitrogen": nitrogen,
            "phosphorus": phosphorus,
            "potassium": potassium,
            "ph": ph,
            "rainfall": rainfall,
        }
        return await self.post("/predict", payload=payload)
