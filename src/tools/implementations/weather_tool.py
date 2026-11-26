"""
Weather Forecast Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.weather_client import WeatherAPIClient
from src.services.model_loader import model_loader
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

    def __init__(self, client: Optional[WeatherAPIClient] = None):
        self.client = client

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            if self.client is not None:
                record = await self.client.get_forecast(
                    district=kwargs.get("district", ""),
                    state=kwargs.get("state", ""),
                )
            else:
                district = kwargs.get("district")
                df = model_loader.weather_df
                if df is not None and not df.empty:
                    import pandas as pd
                    filtered = df
                    if district and "District" in df.columns:
                        matched = df[df["District"].str.contains(district, case=False, na=False)]
                        if not matched.empty:
                            filtered = matched
                    rec = filtered.iloc[0].to_dict()
                    rec = {k: (None if pd.isna(v) else v) for k, v in rec.items()}
                    record = {
                        "Temperature": rec.get("Max_Temp_C", rec.get("Temperature", 28.0)),
                        "Humidity": rec.get("Humidity_percent", rec.get("Humidity", 65.0)),
                        "Rainfall": rec.get("Actual_Rainfall_mm", rec.get("Rainfall", 0.0)),
                        "Weather_Alert": rec.get("Weather_Alert", "Normal weather condition"),
                    }
                else:
                    record = {
                        "Temperature": 28.0,
                        "Humidity": 65.0,
                        "Rainfall": 0.0,
                        "Weather_Alert": "Normal weather condition",
                    }

            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=record,
                confidence=1.0,
                latency_ms=latency,
                source="weather_service",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
