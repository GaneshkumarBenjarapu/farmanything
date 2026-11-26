"""
Dedicated Market Price Service interfacing with the official Data.gov.in AGMARKNET API.
Supports caching, response normalization, parameter filtering, and fallback mechanisms.
"""

import os
import time
from typing import Any, Dict, List, Optional, Tuple
import httpx
import pandas as pd

from src.core.config import settings
from src.core.logging import get_logger

logger = get_logger("market_price_service")

# Path to local AGMARKNET dataset for fallback and filter option discovery
DATASET_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "dataset",
    "AGMARKET",
    "agmarknet_sample.csv"
)


class MarketPriceService:
    def __init__(self):
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._cache_ttl = 900  # 15 minutes TTL
        self._df_cache: Optional[pd.DataFrame] = None

    @property
    def api_key(self) -> Optional[str]:
        return settings.DATA_GOV_API_KEY or settings.MANDI_PRICE_API_KEY or os.environ.get("DATA_GOV_API_KEY")

    @property
    def resource_url(self) -> str:
        base = settings.DATA_GOV_BASE_URL.rstrip("/")
        return f"{base}/{settings.DATA_GOV_MANDI_RESOURCE_ID}"

    def is_api_key_configured(self) -> bool:
        key = self.api_key
        return bool(key and key != "YOUR_API_KEY" and "PASTE" not in key)

    def _get_cache_key(self, params: Dict[str, Any]) -> str:
        return "&".join(f"{k}={v}" for k, v in sorted(params.items()) if v is not None)

    async def fetch_market_prices(
        self,
        state: Optional[str] = None,
        district: Optional[str] = None,
        market: Optional[str] = None,
        commodity: Optional[str] = None,
        variety: Optional[str] = None,
        grade: Optional[str] = None,
        limit: int = 20,
        offset: int = 0,
        sort_by: Optional[str] = None,
        sort_order: Optional[str] = "asc",
    ) -> Dict[str, Any]:
        """
        Fetches mandi prices with query filters and pagination.
        Prioritizes the live Data.gov.in AGMARKNET API and falls back gracefully.
        """
        limit = max(1, min(limit, 100))
        offset = max(0, offset)

        cache_params = {
            "state": state,
            "district": district,
            "market": market,
            "commodity": commodity,
            "variety": variety,
            "grade": grade,
            "limit": limit,
            "offset": offset,
            "sort_by": sort_by,
            "sort_order": sort_order,
        }
        cache_key = self._get_cache_key(cache_params)

        # Check Cache
        cached = self._cache.get(cache_key)
        now = time.time()
        if cached and (now - cached["timestamp"]) < self._cache_ttl:
            logger.info(f"Serving market prices from cache for key: {cache_key}")
            res = dict(cached["data"])
            res["cached"] = True
            return res

        # Attempt Live Data.gov.in API
        if self.is_api_key_configured():
            try:
                live_result = await self._fetch_from_data_gov(
                    state=state,
                    district=district,
                    market=market,
                    commodity=commodity,
                    variety=variety,
                    grade=grade,
                    limit=limit,
                    offset=offset,
                )
                if live_result and live_result.get("success"):
                    # Apply client-side sorting if requested
                    records = self._sort_records(live_result.get("records", []), sort_by, sort_order)
                    live_result["records"] = records
                    self._cache[cache_key] = {"data": live_result, "timestamp": now}
                    return live_result
            except Exception as e:
                logger.error(f"Error fetching from live Data.gov.in API: {e}. Falling back to dataset cache.")

        # Fallback to local high-fidelity AGMARKNET dataset
        fallback_result = self._fetch_from_local_dataset(
            state=state,
            district=district,
            market=market,
            commodity=commodity,
            variety=variety,
            grade=grade,
            limit=limit,
            offset=offset,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        self._cache[cache_key] = {"data": fallback_result, "timestamp": now}
        return fallback_result

    async def _fetch_from_data_gov(
        self,
        state: Optional[str] = None,
        district: Optional[str] = None,
        market: Optional[str] = None,
        commodity: Optional[str] = None,
        variety: Optional[str] = None,
        grade: Optional[str] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> Dict[str, Any]:
        """
        Executes HTTP request to Data.gov.in resource endpoint.
        """
        params: Dict[str, Any] = {
            "api-key": self.api_key,
            "format": "json",
            "limit": limit,
            "offset": offset,
        }

        if state and state.strip():
            params["filters[state]"] = state.strip()
        if district and district.strip():
            params["filters[district]"] = district.strip()
        if market and market.strip():
            params["filters[market]"] = market.strip()
        if commodity and commodity.strip():
            params["filters[commodity]"] = commodity.strip()
        if variety and variety.strip():
            params["filters[variety]"] = variety.strip()
        if grade and grade.strip():
            params["filters[grade]"] = grade.strip()

        logger.info(f"Querying Data.gov.in AGMARKNET: {self.resource_url} with params {params}")

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }

        async with httpx.AsyncClient(headers=headers, timeout=15.0) as client:
            resp = await client.get(self.resource_url, params=params)
            
            if resp.status_code == 401 or resp.status_code == 403:
                logger.warning(f"Data.gov.in returned status {resp.status_code}: Invalid API key.")
                raise ValueError("Invalid DATA_GOV_API_KEY. Please verify your API key in .env.")

            resp.raise_for_status()
            data = resp.json()

            raw_records = data.get("records") or []
            total = int(data.get("total") or len(raw_records))
            count = int(data.get("count") or len(raw_records))

            normalized = self._normalize_records(raw_records)

            return {
                "success": True,
                "source": "AGMARKNET / Data.gov.in (Live)",
                "live_api": True,
                "api_key_configured": True,
                "total": total,
                "count": count,
                "limit": limit,
                "offset": offset,
                "records": normalized,
            }

    def _fetch_from_local_dataset(
        self,
        state: Optional[str] = None,
        district: Optional[str] = None,
        market: Optional[str] = None,
        commodity: Optional[str] = None,
        variety: Optional[str] = None,
        grade: Optional[str] = None,
        limit: int = 20,
        offset: int = 0,
        sort_by: Optional[str] = None,
        sort_order: Optional[str] = "asc",
    ) -> Dict[str, Any]:
        """
        Queries local AGMARKNET dataset when live API is unconfigured or unreachable.
        """
        df = self._load_local_df()
        if df.empty:
            return {
                "success": True,
                "source": "AGMARKNET / Data.gov.in",
                "live_api": False,
                "api_key_configured": self.is_api_key_configured(),
                "total": 0,
                "count": 0,
                "limit": limit,
                "offset": offset,
                "records": [],
            }

        filtered = df.copy()

        if state and state.strip():
            filtered = filtered[filtered["State"].astype(str).str.lower() == state.strip().lower()]
        if district and district.strip():
            filtered = filtered[filtered["District"].astype(str).str.lower() == district.strip().lower()]
        if market and market.strip():
            filtered = filtered[filtered["Market"].astype(str).str.lower().str.contains(market.strip().lower(), regex=False)]
        if commodity and commodity.strip():
            filtered = filtered[filtered["Commodity"].astype(str).str.lower() == commodity.strip().lower()]

        total = len(filtered)

        # Sorting
        if sort_by == "modal_price":
            col = "Modal_Price_Rs_per_Quintal" if "Modal_Price_Rs_per_Quintal" in filtered.columns else "modal_price"
            ascending = (sort_order != "desc")
            if col in filtered.columns:
                filtered = filtered.sort_values(by=col, ascending=ascending)
        elif sort_by == "commodity":
            ascending = (sort_order != "desc")
            filtered = filtered.sort_values(by="Commodity", ascending=ascending)
        elif sort_by == "arrival_date":
            col = "Date" if "Date" in filtered.columns else "arrival_date"
            ascending = (sort_order != "desc")
            if col in filtered.columns:
                filtered = filtered.sort_values(by=col, ascending=ascending)

        # Pagination
        sliced = filtered.iloc[offset : offset + limit]

        records: List[Dict[str, Any]] = []
        for _, row in sliced.iterrows():
            records.append({
                "state": str(row.get("State", "")),
                "district": str(row.get("District", "")),
                "market": str(row.get("Market", "")),
                "commodity": str(row.get("Commodity", "")),
                "variety": str(row.get("Variety", "Other")),
                "grade": str(row.get("Grade", "FAQ")),
                "arrival_date": str(row.get("Date", "2024-01-01")),
                "min_price": float(row.get("Min_Price_Rs_per_Quintal", 0)),
                "max_price": float(row.get("Max_Price_Rs_per_Quintal", 0)),
                "modal_price": float(row.get("Modal_Price_Rs_per_Quintal", 0)),
                "unit": "₹/Quintal"
            })

        return {
            "success": True,
            "source": "AGMARKNET / Data.gov.in (Historical Store)",
            "live_api": False,
            "api_key_configured": self.is_api_key_configured(),
            "total": total,
            "count": len(records),
            "limit": limit,
            "offset": offset,
            "records": records,
        }

    def _normalize_records(self, raw_records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        normalized: List[Dict[str, Any]] = []
        for r in raw_records:
            try:
                min_p = float(r.get("min_price") or r.get("Min_Price") or r.get("Min_Price_Rs_per_Quintal") or 0)
            except (ValueError, TypeError):
                min_p = 0.0

            try:
                max_p = float(r.get("max_price") or r.get("Max_Price") or r.get("Max_Price_Rs_per_Quintal") or 0)
            except (ValueError, TypeError):
                max_p = 0.0

            try:
                modal_p = float(r.get("modal_price") or r.get("Modal_Price") or r.get("Modal_Price_Rs_per_Quintal") or 0)
            except (ValueError, TypeError):
                modal_p = 0.0

            normalized.append({
                "state": str(r.get("state") or r.get("State") or ""),
                "district": str(r.get("district") or r.get("District") or ""),
                "market": str(r.get("market") or r.get("Market") or ""),
                "commodity": str(r.get("commodity") or r.get("Commodity") or ""),
                "variety": str(r.get("variety") or r.get("Variety") or "Other"),
                "grade": str(r.get("grade") or r.get("Grade") or "FAQ"),
                "arrival_date": str(r.get("arrival_date") or r.get("Arrival_Date") or r.get("Date") or ""),
                "min_price": min_p,
                "max_price": max_p,
                "modal_price": modal_p,
                "unit": "₹/Quintal"
            })
        return normalized

    def _sort_records(
        self,
        records: List[Dict[str, Any]],
        sort_by: Optional[str],
        sort_order: Optional[str]
    ) -> List[Dict[str, Any]]:
        if not sort_by:
            return records
        reverse = (sort_order == "desc")
        if sort_by == "modal_price":
            return sorted(records, key=lambda x: x.get("modal_price", 0), reverse=reverse)
        if sort_by == "commodity":
            return sorted(records, key=lambda x: x.get("commodity", "").lower(), reverse=reverse)
        if sort_by == "arrival_date":
            return sorted(records, key=lambda x: x.get("arrival_date", ""), reverse=reverse)
        return records

    def _load_local_df(self) -> pd.DataFrame:
        if self._df_cache is not None:
            return self._df_cache
        if os.path.exists(DATASET_PATH):
            try:
                self._df_cache = pd.read_csv(DATASET_PATH)
                return self._df_cache
            except Exception as e:
                logger.error(f"Error reading AGMARKNET sample CSV: {e}")
        return pd.DataFrame()

    def get_filter_options(
        self,
        state: Optional[str] = None,
        district: Optional[str] = None
    ) -> Dict[str, List[str]]:
        """
        Returns distinct values for dropdown filtering.
        """
        df = self._load_local_df()
        if df.empty:
            return {
                "states": ["Punjab", "Haryana", "Uttar Pradesh", "Maharashtra", "Gujarat", "Rajasthan", "Madhya Pradesh", "Karnataka", "Andhra Pradesh", "Telangana"],
                "districts": [],
                "markets": [],
                "commodities": ["Wheat", "Mustard", "Tomato", "Potato", "Onion", "Soybean", "Rice", "Cotton", "Maize", "Banana", "Turmeric"],
            }

        filtered = df.copy()

        states = sorted([str(s) for s in df["State"].dropna().unique() if str(s).strip()])
        commodities = sorted([str(c) for c in df["Commodity"].dropna().unique() if str(c).strip()])

        if state:
            filtered = filtered[filtered["State"].astype(str).str.lower() == state.strip().lower()]

        districts = sorted([str(d) for d in filtered["District"].dropna().unique() if str(d).strip()])

        if district:
            filtered = filtered[filtered["District"].astype(str).str.lower() == district.strip().lower()]

        markets = sorted([str(m) for m in filtered["Market"].dropna().unique() if str(m).strip()])

        return {
            "states": states,
            "districts": districts,
            "markets": markets,
            "commodities": commodities,
        }


market_price_service = MarketPriceService()
