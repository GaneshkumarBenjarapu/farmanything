"""
Government Agricultural Schemes REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class GovtSchemeAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="GovtSchemesAPI",
            base_url=base_url or "https://api.agri-schemes.gov.in/v1",
        )

    async def search_schemes(self, crop: Optional[str] = None, category: Optional[str] = None) -> Dict[str, Any]:
        params = {"crop": crop, "category": category}
        return await self.get("/search", params=params)
