"""
Agmarknet Mandi Price REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class MarketPriceAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="MarketPriceAPI",
            base_url=base_url or settings.MANDI_PRICE_API_URL,
        )

    async def get_mandi_prices(
        self, commodity: str, district: Optional[str] = None, state: Optional[str] = None
    ) -> Dict[str, Any]:
        params = {
            "commodity": commodity,
            "district": district,
            "state": state,
        }
        return await self.get("/live-prices", params=params)
