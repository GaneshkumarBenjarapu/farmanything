"""
FastAPI Router for Farmer Profile and Multi-Crop Management.
Supports Acre/Hectare conversion, ownership verification, harvest gross revenue, and lifecycle history.
"""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Query
from src.api.v1.auth import get_current_user
from src.schemas.farmer_profile import (
    FarmerProfileResponse,
    FarmerProfileUpdateRequest,
    CropCreateRequest,
    CropUpdateRequest,
    CropHarvestRequest,
    CropResponse,
)
from src.services.farmer_repository import farmer_repository

router = APIRouter(tags=["Farmer & Multi-Crop Management"])


# ---------------------------------------------------------
# Farmer Profile Endpoints
# ---------------------------------------------------------

@router.get("/farmer/profile")
async def get_farmer_profile(current_user: Dict[str, Any] = Depends(get_current_user)):
    """
    Retrieves the complete profile of the authenticated farmer.
    Calculates summary of crops (total, active, harvested, archived).
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    farmer = await farmer_repository.get_farmer_by_id(farmer_id)
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer profile not found.")

    # Calculate crop stats for summary
    all_crops = await farmer_repository.list_crops(farmer_id=farmer_id, status="all")
    crops_summary = {
        "total": len(all_crops),
        "active": sum(1 for c in all_crops if c.get("status") == "active"),
        "harvested": sum(1 for c in all_crops if c.get("status") == "harvested"),
        "archived": sum(1 for c in all_crops if c.get("status") == "archived"),
    }

    # Sanitize: ensure no secrets are exposed
    farm_info = farmer.get("farm") or {}
    return {
        "success": True,
        "profile": {
            "farmer_id": farmer["farmer_id"],
            "name": farmer["name"],
            "email": farmer["email"],
            "phone": farmer.get("phone", ""),
            "preferred_language": farmer.get("preferred_language", "hi"),
            "farm": {
                "farm_name": farm_info.get("farm_name") or f"{farmer['name']}'s Farm",
                "state": farm_info.get("state") or farmer.get("state", "Punjab"),
                "district": farm_info.get("district") or farmer.get("district", "Ludhiana"),
                "village": farm_info.get("village"),
                "total_land_area": farm_info.get("total_land_area"),
                "land_unit": farm_info.get("land_unit", "Acres"),
                "primary_soil_type": farm_info.get("primary_soil_type", "Loamy"),
                "irrigation_type": farm_info.get("irrigation_type", "Tube Well"),
            },
            "created_at": farmer.get("created_at"),
            "updated_at": farmer.get("updated_at"),
            "crops_summary": crops_summary,
        }
    }


@router.put("/farmer/profile")
async def update_farmer_profile(
    req: FarmerProfileUpdateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Updates editable personal and farm details for the authenticated farmer.
    Note: Email and farmer_id are strictly immutable.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    update_dict = {k: v for k, v in req.model_dump().items() if v is not None}

    try:
        updated = await farmer_repository.update_farmer_profile(farmer_id, update_dict)
        farm_info = updated.get("farm") or {}
        return {
            "success": True,
            "message": "Farmer profile updated successfully.",
            "profile": {
                "farmer_id": updated["farmer_id"],
                "name": updated["name"],
                "email": updated["email"],
                "phone": updated.get("phone", ""),
                "preferred_language": updated.get("preferred_language", "hi"),
                "farm": {
                    "farm_name": farm_info.get("farm_name"),
                    "state": farm_info.get("state"),
                    "district": farm_info.get("district"),
                    "village": farm_info.get("village"),
                    "total_land_area": farm_info.get("total_land_area"),
                    "land_unit": farm_info.get("land_unit", "Acres"),
                    "primary_soil_type": farm_info.get("primary_soil_type"),
                    "irrigation_type": farm_info.get("irrigation_type"),
                },
                "updated_at": updated.get("updated_at"),
            }
        }
    except ValueError as val_err:
        raise HTTPException(status_code=400, detail=str(val_err))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to update profile: {exc}")


# ---------------------------------------------------------
# Crop Management Endpoints
# ---------------------------------------------------------

@router.get("/farmer/crops")
async def get_crops(
    status: Optional[str] = Query("active", description="Filter by status: 'active', 'harvested', 'archived', or 'all'"),
    season: Optional[str] = Query(None, description="Filter by season: 'Kharif', 'Rabi', 'Zaid'"),
    commodity: Optional[str] = Query(None, description="Filter by commodity, e.g. 'Wheat', 'Rice'"),
    search: Optional[str] = Query(None, description="Search query across crop name, commodity, variety"),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Retrieves all crops cultivated by the authenticated farmer.
    By default returns active crops; supports filtering by season, commodity, and search.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    crops = await farmer_repository.list_crops(
        farmer_id=farmer_id,
        status=status,
        season=season,
        commodity=commodity,
        search=search,
    )
    return {
        "success": True,
        "count": len(crops),
        "crops": crops,
    }


@router.post("/farmer/crops")
async def add_crop(
    req: CropCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Adds a new crop for the authenticated farmer.
    Calculates normalized area in acres if entered in Hectares.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    try:
        new_crop = await farmer_repository.create_crop(farmer_id, req.model_dump())
        return {
            "success": True,
            "message": "Crop added successfully to your farm portfolio.",
            "crop": new_crop,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/farmer/crops/{crop_id}")
async def get_crop(
    crop_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Retrieves a single crop by ID, verifying ownership by the authenticated farmer.
    Returns 404 if not found or if the farmer does not own the crop.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    crop = await farmer_repository.get_crop_by_id(farmer_id, crop_id)
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found or you do not have permission to access it.")
    return {
        "success": True,
        "crop": crop,
    }


@router.put("/farmer/crops/{crop_id}")
async def update_crop(
    crop_id: str,
    req: CropUpdateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Updates crop details (stage, soil telemetry, variety, acreage) verifying ownership.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    try:
        data = {k: v for k, v in req.model_dump().items() if v is not None}
        updated = await farmer_repository.update_crop(farmer_id, crop_id, data)
        return {
            "success": True,
            "message": "Crop details updated successfully.",
            "crop": updated,
        }
    except ValueError as val_err:
        raise HTTPException(status_code=404, detail=str(val_err))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/farmer/crops/{crop_id}")
async def delete_crop(
    crop_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Soft deletes (archives) the crop from the active portfolio to prevent loss of history.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    deleted = await farmer_repository.soft_delete_crop(farmer_id, crop_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Crop not found or you do not have permission to remove it.")
    return {
        "success": True,
        "message": "Crop archived successfully and moved to historical records.",
    }


@router.post("/farmer/crops/{crop_id}/harvest")
async def harvest_crop(
    crop_id: str,
    req: CropHarvestRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Marks crop as harvested and calculates gross revenue (yield_quintals * selling_price_per_quintal).
    Prevents duplicate harvesting.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    try:
        harvested = await farmer_repository.harvest_crop(
            farmer_id=farmer_id,
            crop_id=crop_id,
            actual_harvest_date=req.actual_harvest_date or req.harvest_date or "",
            yield_quintals=req.yield_quintals,
            selling_price_per_quintal=req.selling_price_per_quintal or 0.0,
            notes=req.notes,
            revenue_inr=req.revenue_inr,
        )
        total_rev = harvested.get("harvest", {}).get("total_revenue", 0.0)
        return {
            "success": True,
            "message": f"Harvest recorded! Gross revenue: ₹{total_rev:,}",
            "crop": harvested,
        }
    except ValueError as val_err:
        err_msg = str(val_err)
        if "not found" in err_msg.lower() or "permission" in err_msg.lower():
            raise HTTPException(status_code=404, detail=err_msg)
        raise HTTPException(status_code=400, detail=err_msg)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to record harvest: {e}")


@router.get("/farmer/crops/{crop_id}/history")
async def get_crop_history(
    crop_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Retrieves lifecycle history, stage milestones, harvest data, and linked disease records for a crop.
    """
    farmer_id = current_user.get("id") or current_user.get("farmer_id")
    try:
        history = await farmer_repository.get_crop_history(farmer_id, crop_id)
        return history
    except ValueError as val_err:
        raise HTTPException(status_code=404, detail=str(val_err))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
