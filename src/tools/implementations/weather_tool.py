"""
Weather Forecast Tool wrapper.
"""

import time
import requests
from src.tools.base import BaseTool, ToolResult

class WeatherTool(BaseTool):
    name = "weather_forecast"
    description = "Fetches temperature, humidity, rainfall, and wind forecast for a district."
    parameters_schema = {
        "type": "object",
        "properties": {
            "district": {"type": "string"},
            "state": {"type": "string"},
        },
        "required": ["district"],
    }

    def __init__(self):
        pass

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            res = requests.get('http://localhost:8000/api/v1/weather', params=kwargs)
            res.raise_for_status()
            record = res.json()
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=record,
                confidence=1.0,
                latency_ms=latency,
                source="local_dataset",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
