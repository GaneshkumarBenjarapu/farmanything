"""
Government Agricultural Schemes Tool wrapper.
"""

import time
from typing import Optional
from src.integrations.govt_scheme_client import GovtSchemeAPIClient
from src.tools.base import BaseTool, ToolResult


class GovernmentSchemesTool(BaseTool):
    name = "government_schemes"
    description = "Searches government agricultural subsidy and welfare schemes."
    parameters_schema = {
        "type": "object",
        "properties": {
            "crop": {"type": "string"},
            "category": {"type": "string"},
        },
    }

    def __init__(self, client: Optional[GovtSchemeAPIClient] = None):
        self.client = client or GovtSchemeAPIClient()

    async def execute(self, **kwargs) -> ToolResult:
        start_time = time.time()
        try:
            data = await self.client.search_schemes(
                crop=kwargs.get("crop"),
                category=kwargs.get("category"),
            )
            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=True,
                data=data,
                confidence=1.0,
                latency_ms=latency,
                source="govt_schemes_db",
            )
        except Exception as exc:
            # Fallback to local schemes dataset
            try:
                from src.services.model_loader import model_loader
                if model_loader.schemes_df is not None and not model_loader.schemes_df.empty:
                    df = model_loader.schemes_df
                    crop = kwargs.get("crop")
                    category = kwargs.get("category")
                    state = kwargs.get("state")
                    if state:
                        df = df[df["State"].str.contains(state, case=False, na=False) | (df["State"] == "All")]
                    if crop:
                        df = df[df["Crop"].str.contains(crop, case=False, na=False) | (df["Crop"] == "All Crops")]
                    if category:
                        df = df[df["Scheme_Type"].str.contains(category, case=False, na=False)]

                    records = df.head(10).to_dict(orient="records")
                    latency = int((time.time() - start_time) * 1000)
                    return ToolResult(
                        tool_name=self.name,
                        success=True,
                        data={"schemes": records},
                        confidence=0.95,
                        latency_ms=latency,
                        source="local_schemes_dataset",
                    )
            except Exception:
                pass

            latency = int((time.time() - start_time) * 1000)
            return ToolResult(
                tool_name=self.name,
                success=False,
                errors=[str(exc)],
                latency_ms=latency,
            )
