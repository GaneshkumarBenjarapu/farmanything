from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from src.services.auth_service import auth_service
from src.api.v1.auth import get_current_user

router = APIRouter()


class CropCreateRequest(BaseModel):
    name: str = Field(..., description="Custom name or plot name for crop, e.g. 'Wheat Plot A'")
    commodity: str = Field(..., description="Standard commodity name, e.g. 'Wheat', 'Mustard', 'Rice'")
    crop_type: Optional[str] = Field(None, description="Model-compatible crop type lowercase, e.g. 'wheat'")
    area_acres: float = Field(1.0, ge=0.1, description="Acreage dedicated to this crop")
    sowing_date: Optional[str] = Field("2026-10-01", description="Date of sowing (YYYY-MM-DD)")
    stage: Optional[str] = Field("Vegetative", description="Current stage, e.g. 'Germination', 'Vegetative', 'Flowering', 'Harvesting'")
    soil_type: Optional[str] = Field("Loamy", description="Soil type for this plot")
    nitrogen: float = Field(40.0, description="Nitrogen level")
    phosphorus: float = Field(20.0, description="Phosphorus level")
    potassium: float = Field(20.0, description="Potassium level")
    ph: float = Field(6.5, description="pH level")
    moisture: float = Field(30.0, description="Soil moisture percentage")


class CropUpdateRequest(BaseModel):
    name: Optional[str] = None
    commodity: Optional[str] = None
    crop_type: Optional[str] = None
    area_acres: Optional[float] = None
    sowing_date: Optional[str] = None
    stage: Optional[str] = None
    soil_type: Optional[str] = None
    nitrogen: Optional[float] = None
    phosphorus: Optional[float] = None
    potassium: Optional[float] = None
    ph: Optional[float] = None
    moisture: Optional[float] = None


@router.get("/farmer/crops")
async def get_crops(user: Dict[str, Any] = Depends(get_current_user)):
    crops = auth_service.get_user_crops(user["id"])
    return {
        "success": True,
        "crops": crops
    }


@router.post("/farmer/crops")
async def add_crop(req: CropCreateRequest, user: Dict[str, Any] = Depends(get_current_user)):
    try:
        new_crop = auth_service.add_user_crop(user["id"], req.model_dump())
        return {
            "success": True,
            "crop": new_crop
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/farmer/crops/{crop_id}")
async def update_crop(crop_id: str, req: CropUpdateRequest, user: Dict[str, Any] = Depends(get_current_user)):
    try:
        data = {k: v for k, v in req.model_dump().items() if v is not None}
        updated = auth_service.update_user_crop(user["id"], crop_id, data)
        return {
            "success": True,
            "crop": updated
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/farmer/crops/{crop_id}")
async def delete_crop(crop_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    deleted = auth_service.delete_user_crop(user["id"], crop_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Crop not found.")
    return {
        "success": True,
        "message": "Crop removed successfully."
    }
