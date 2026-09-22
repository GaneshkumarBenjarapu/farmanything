"""
Unit tests for Tool Calling Framework, ToolRegistry, REST Client adapters, and ToolResult formatting.
"""

import pytest
from unittest.mock import AsyncMock

from src.tools.implementations import (
    CropRecommendationTool,
    DiseaseDetectionTool,
    FertilizerRecommendationTool,
    GovernmentSchemesTool,
    MarketPriceTool,
    WeatherTool,
)
from src.tools.registry import ToolRegistry


@pytest.mark.asyncio
async def test_disease_detection_tool_execution():
    mock_client = AsyncMock()
    mock_client.predict_disease.return_value = {
        "disease": "Early Blight",
        "confidence": 0.94,
    }

    tool = DiseaseDetectionTool(client=mock_client)
    res = await tool.execute(image_url="https://cdn.platform.com/leaf.jpg")

    assert res.success is True
    assert res.tool_name == "disease_detection"
    assert res.confidence == 0.94
    assert res.data["disease"] == "Early Blight"


@pytest.mark.asyncio
async def test_tool_registry_registration_and_execution():
    registry = ToolRegistry()

    mock_weather_client = AsyncMock()
    mock_weather_client.get_forecast.return_value = {"temp": 28, "humidity": 75}
    weather_tool = WeatherTool(client=mock_weather_client)

    registry.register_tool(weather_tool)
    tools_list = registry.list_tools()
    assert len(tools_list) == 1
    assert tools_list[0]["name"] == "weather_forecast"

    res = await registry.execute_tool("weather_forecast", district="Nashik", state="Maharashtra")
    assert res.success is True
    assert res.data["temp"] == 28


@pytest.mark.asyncio
async def test_market_price_tool():
    mock_client = AsyncMock()
    mock_client.get_mandi_prices.return_value = {"modal_price": 2400}

    tool = MarketPriceTool(client=mock_client)
    res = await tool.execute(commodity="Tomato", district="Nashik")

    assert res.success is True
    assert res.data["modal_price"] == 2400
