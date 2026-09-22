"""
Disease Detection Vision ML REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class DiseaseAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="DiseaseDetectionCV",
            base_url=base_url or settings.DISEASE_ML_API_URL,
        )

    async def predict_disease(self, image_url: str) -> Dict[str, Any]:
        payload = {"image_url": image_url}
        return await self.post("/analyze-leaf", payload=payload)
