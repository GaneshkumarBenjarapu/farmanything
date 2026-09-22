"""
Integrations REST API Client Package Index.
"""

from src.integrations.base_client import BaseAPIClient
from src.integrations.crop_client import CropAPIClient
from src.integrations.disease_client import DiseaseAPIClient
from src.integrations.fertilizer_client import FertilizerAPIClient
from src.integrations.govt_scheme_client import GovtSchemeAPIClient
from src.integrations.market_client import MarketPriceAPIClient
from src.integrations.weather_client import WeatherAPIClient

__all__ = [
    "BaseAPIClient",
    "CropAPIClient",
    "DiseaseAPIClient",
    "FertilizerAPIClient",
    "WeatherAPIClient",
    "MarketPriceAPIClient",
    "GovtSchemeAPIClient",
]
