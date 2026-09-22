"""
Agmarknet Mandi Market Price Tool wrapper.
"""

import time
import requests
from src.tools.base import BaseTool, ToolResult

class MarketPriceTool(BaseTool):
    name = "market_prices"
    description = "Queries real-time Agmarknet mandi market prices for crops by district."
    parameters_schema = {
        "type": "object",
        "properties": {
            "commodity": {"type": "string"},
            "district": {"type": "string"},
            "state": {"type": "string"},
        },
        "required": ["commodity"],
    }

    def __init__(self):
        pass

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            res = requests.post('http://localhost:8000/api/v1/market-price', json=kwargs)
            res.raise_for_status()
            data = res.json()
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=1.0,
                latency_ms=latency,
                source="local_ml_model",
            )
        except Exception as exc:
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
