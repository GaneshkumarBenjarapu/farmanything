"""
Weather Forecast REST API Client.
"""

from typing import Any, Dict, Optional
from src.core.config import settings
from src.integrations.base_client import BaseAPIClient


class WeatherAPIClient(BaseAPIClient):
    def __init__(self, base_url: Optional[str] = None):
        super().__init__(
            service_name="WeatherAPI",
            base_url=base_url or settings.WEATHER_API_URL,
        )

    async def get_forecast(self, district: str, state: str) -> Dict[str, Any]:
        params = {
            "q": f"{district},{state},IN",
            "appid": settings.WEATHER_API_KEY,
            "units": "metric",
        }
        return await self.get("/weather", params=params)
