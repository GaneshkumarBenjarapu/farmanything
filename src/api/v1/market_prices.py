"""
FastAPI Router for AGMARKNET Mandi Market Prices API.
Supports query filtering, pagination, sorting, and filter option discovery.
"""

from typing import Any, Dict, Optional
from fastapi import APIRouter, Query, HTTPException
from src.services.market_price_service import market_price_service

router = APIRouter(tags=["Market Prices"])


@router.get("/market-prices")
async def get_market_prices(
    state: Optional[str] = Query(None, description="State name filter (e.g. Punjab)"),
    district: Optional[str] = Query(None, description="District name filter (e.g. Ludhiana)"),
    market: Optional[str] = Query(None, description="Market / Mandi name filter"),
    commodity: Optional[str] = Query(None, description="Commodity name filter (e.g. Wheat, Tomato)"),
    variety: Optional[str] = Query(None, description="Commodity variety filter"),
    grade: Optional[str] = Query(None, description="Commodity grade filter"),
    limit: int = Query(20, ge=1, le=100, description="Records per page (1 to 100)"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
    sort_by: Optional[str] = Query(None, description="Sort field: 'commodity', 'modal_price', 'arrival_date'"),
    sort_order: Optional[str] = Query("asc", description="'asc' or 'desc'"),
):
    """
    Fetch live or cached AGMARKNET Mandi prices from Data.gov.in.
    """
    try:
        data = await market_price_service.fetch_market_prices(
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
        return data
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch market prices: {str(e)}")


@router.get("/market-prices/filters")
async def get_filter_options(
    state: Optional[str] = Query(None, description="Filter districts/markets by state"),
    district: Optional[str] = Query(None, description="Filter markets by district"),
):
    """
    Retrieve available states, districts, markets, and commodities for dropdown populating.
    """
    options = market_price_service.get_filter_options(state=state, district=district)
    return {
        "success": True,
        "options": options
    }


@router.get("/market-prices/status")
async def get_market_price_status():
    """
    Check Data.gov.in AGMARKNET API integration and configuration status.
    """
    return {
        "success": True,
        "api_key_configured": market_price_service.is_api_key_configured(),
        "resource_url": market_price_service.resource_url,
        "resource_id": "9ef84268-d588-465a-a308-a864a43d0070",
        "service": "AGMARKNET / Data.gov.in"
    }
