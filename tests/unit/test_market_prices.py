"""
Unit and integration tests for AGMARKNET Mandi Market Prices API.
"""

from unittest.mock import AsyncMock, patch
import pytest
from fastapi.testclient import TestClient
from src.api.app import app
from src.core.config import settings
from src.services.market_price_service import market_price_service

client = TestClient(app)


def test_market_prices_default_endpoint():
    res = client.get("/api/v1/market-prices")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "records" in data
    assert "total" in data
    assert "source" in data
    assert isinstance(data["records"], list)
    if data["records"]:
        first = data["records"][0]
        assert "commodity" in first
        assert "modal_price" in first
        assert "min_price" in first
        assert "max_price" in first
        assert "arrival_date" in first
        assert "unit" in first
        assert first["unit"] == "₹/Quintal"


def test_market_prices_alias_endpoint():
    res = client.get("/api/market-prices")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "records" in data


def test_market_prices_filters():
    # 1. Filter by State
    res_state = client.get("/api/v1/market-prices?state=Punjab")
    assert res_state.status_code == 200
    data_state = res_state.json()
    for r in data_state["records"]:
        assert r["state"].lower() == "punjab"

    # 2. Filter by Commodity
    res_comm = client.get("/api/v1/market-prices?commodity=Wheat")
    assert res_comm.status_code == 200
    data_comm = res_comm.json()
    for r in data_comm["records"]:
        assert r["commodity"].lower() == "wheat"

    # 3. Filter by State + District + Commodity
    res_multi = client.get("/api/v1/market-prices?state=Punjab&district=Ludhiana&commodity=Mustard")
    assert res_multi.status_code == 200
    data_multi = res_multi.json()
    for r in data_multi["records"]:
        assert r["state"].lower() == "punjab"
        assert r["district"].lower() == "ludhiana"
        assert r["commodity"].lower() == "mustard"


def test_market_prices_pagination():
    res_page1 = client.get("/api/v1/market-prices?limit=5&offset=0")
    assert res_page1.status_code == 200
    d1 = res_page1.json()
    assert len(d1["records"]) <= 5

    res_page2 = client.get("/api/v1/market-prices?limit=5&offset=5")
    assert res_page2.status_code == 200
    d2 = res_page2.json()
    assert len(d2["records"]) <= 5

    # If both pages have data, first records should not be identical
    if d1["records"] and d2["records"]:
        assert d1["records"][0] != d2["records"][0]


def test_market_prices_empty_results():
    res = client.get("/api/v1/market-prices?commodity=NonExistentAlienFruit999")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["records"] == []
    assert data["total"] == 0


def test_market_prices_parameter_validation():
    # Limit too large (> 100)
    res_bad_limit = client.get("/api/v1/market-prices?limit=1000")
    assert res_bad_limit.status_code == 422

    # Negative offset
    res_bad_offset = client.get("/api/v1/market-prices?offset=-1")
    assert res_bad_offset.status_code == 422


def test_market_prices_sorting():
    res = client.get("/api/v1/market-prices?limit=20&sort_by=modal_price&sort_order=desc")
    assert res.status_code == 200
    records = res.json()["records"]
    if len(records) > 1:
        prices = [r["modal_price"] for r in records]
        assert prices == sorted(prices, reverse=True)


def test_filter_options_endpoint():
    res = client.get("/api/v1/market-prices/filters")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "options" in data
    assert "states" in data["options"]
    assert "commodities" in data["options"]
    assert len(data["options"]["states"]) > 0
    assert len(data["options"]["commodities"]) > 0


def test_status_endpoint():
    res = client.get("/api/v1/market-prices/status")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "resource_id" in data
    assert data["resource_id"] == "9ef84268-d588-465a-a308-a864a43d0070"


@pytest.mark.asyncio
async def test_live_data_gov_in_mocking():
    with patch.object(settings, "DATA_GOV_API_KEY", "valid-key-xyz"):
        with patch.object(market_price_service, "_fetch_from_data_gov", new_callable=AsyncMock) as mock_live:
            mock_live.return_value = {
                "success": True,
                "source": "AGMARKNET / Data.gov.in (Live)",
                "live_api": True,
                "api_key_configured": True,
                "total": 1,
                "count": 1,
                "limit": 20,
                "offset": 0,
                "records": [
                    {
                        "state": "Maharashtra",
                        "district": "Nashik",
                        "market": "Nashik APMC",
                        "commodity": "Onion",
                        "variety": "Red Onion",
                        "grade": "FAQ",
                        "arrival_date": "2026-11-26",
                        "min_price": 2200.0,
                        "max_price": 2800.0,
                        "modal_price": 2500.0,
                        "unit": "₹/Quintal",
                    }
                ],
            }
            market_price_service._cache.clear()
            data = await market_price_service.fetch_market_prices(commodity="Onion")
            assert data["success"] is True
            assert data["live_api"] is True
            assert len(data["records"]) == 1
            rec = data["records"][0]
            assert rec["commodity"] == "Onion"
            assert rec["market"] == "Nashik APMC"
            assert rec["modal_price"] == 2500.0
            assert rec["unit"] == "₹/Quintal"


@pytest.mark.asyncio
async def test_fetch_from_data_gov_client():
    mock_payload = {
        "total": 1,
        "count": 1,
        "records": [
            {
                "state": "Punjab",
                "district": "Ludhiana",
                "market": "Ludhiana Mandi",
                "commodity": "Wheat",
                "arrival_date": "2026-11-26",
                "min_price": "2200",
                "max_price": "2400",
                "modal_price": "2300"
            }
        ]
    }
    with patch.object(settings, "DATA_GOV_API_KEY", "valid-key-xyz"):
        with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
            mock_res = AsyncMock()
            mock_res.status_code = 200
            mock_res.json = lambda: mock_payload
            mock_res.raise_for_status = lambda: None
            mock_get.return_value = mock_res

            res = await market_price_service._fetch_from_data_gov(commodity="Wheat")
            assert res["success"] is True
            assert res["live_api"] is True
            assert res["records"][0]["commodity"] == "Wheat"
            assert res["records"][0]["modal_price"] == 2300.0
