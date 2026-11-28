"""
Pydantic Schemas for Farmer Profile and Multi-Crop Management.
Supports Acreage/Hectare conversion, growth stage tracking, and gross revenue harvest recording.
"""

from enum import Enum
from typing import Dict, Any, List, Optional, Literal
from pydantic import BaseModel, Field, model_validator


class LandUnitEnum(str, Enum):
    ACRES = "Acres"
    HECTARES = "Hectares"


class CropStatusEnum(str, Enum):
    ACTIVE = "active"
    HARVESTED = "harvested"
    ARCHIVED = "archived"


# ---------------------------------------------------------
# Farmer Profile Schemas
# ---------------------------------------------------------

class FarmerFarmInfo(BaseModel):
    farm_name: Optional[str] = Field(None, description="Custom farm name, e.g. 'Kisan Vihar Organic Farm'")
    state: str = Field("Punjab", description="State location")
    district: str = Field("Ludhiana", description="District location")
    village: Optional[str] = Field(None, description="Village or Tehsil name")
    total_land_area: Optional[float] = Field(None, ge=0, description="Total land area owned or cultivated")
    land_unit: LandUnitEnum = Field(LandUnitEnum.ACRES, description="Land measurement unit ('Acres' or 'Hectares')")
    primary_soil_type: Optional[str] = Field(None, description="Primary soil type, e.g. 'Loamy', 'Alluvial'")
    irrigation_type: Optional[str] = Field(None, description="Irrigation source, e.g. 'Tube Well', 'Canal', 'Drip'")


class FarmerProfileResponse(BaseModel):
    farmer_id: str
    name: str
    email: str
    phone: Optional[str] = ""
    preferred_language: str = "hi"
    farm: FarmerFarmInfo
    created_at: float
    updated_at: Optional[float] = None
    crops_summary: Dict[str, int] = Field(
        default_factory=lambda: {"total": 0, "active": 0, "harvested": 0, "archived": 0}
    )


class FarmerProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, description="Farmer full name")
    phone: Optional[str] = Field(None, description="Contact mobile number")
    preferred_language: Optional[str] = Field(None, description="Language preference ('en', 'hi', etc.)")
    farm_name: Optional[str] = Field(None, description="Name of the farm")
    state: Optional[str] = Field(None, description="Farm state")
    district: Optional[str] = Field(None, description="Farm district")
    village: Optional[str] = Field(None, description="Farm village/tehsil")
    total_land_area: Optional[float] = Field(None, ge=0, description="Total land area")
    land_unit: Optional[LandUnitEnum] = Field(None, description="Acres or Hectares")
    primary_soil_type: Optional[str] = Field(None, description="Primary soil classification")
    irrigation_type: Optional[str] = Field(None, description="Irrigation system")


# ---------------------------------------------------------
# Harvest Schemas
# ---------------------------------------------------------

class CropHarvestRequest(BaseModel):
    actual_harvest_date: Optional[str] = Field(None, description="Actual harvest date in YYYY-MM-DD format")
    harvest_date: Optional[str] = Field(None, description="Alias for actual harvest date")
    yield_quintals: float = Field(..., ge=0, description="Total yield harvested in quintals")
    selling_price_per_quintal: Optional[float] = Field(None, ge=0, description="Selling price per quintal in INR")
    revenue_inr: Optional[float] = Field(None, ge=0, description="Total revenue in INR")
    notes: Optional[str] = Field(None, description="Harvest notes or MSP details")

    @model_validator(mode="before")
    @classmethod
    def reconcile_harvest_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("actual_harvest_date") and data.get("harvest_date"):
                data["actual_harvest_date"] = data["harvest_date"]
            elif not data.get("harvest_date") and data.get("actual_harvest_date"):
                data["harvest_date"] = data["actual_harvest_date"]

            if data.get("selling_price_per_quintal") is None and data.get("revenue_inr") is not None:
                y = float(data.get("yield_quintals", 1.0))
                data["selling_price_per_quintal"] = round(float(data["revenue_inr"]) / y, 2) if y > 0 else 0.0
            elif data.get("revenue_inr") is None and data.get("selling_price_per_quintal") is not None:
                y = float(data.get("yield_quintals", 1.0))
                data["revenue_inr"] = round(y * float(data["selling_price_per_quintal"]), 2)
        return data


class HarvestDetails(BaseModel):
    actual_harvest_date: str
    harvest_date: Optional[str] = None
    yield_quintals: float
    selling_price_per_quintal: float
    total_revenue: float
    revenue_inr: Optional[float] = None
    revenue_type: str = "gross_revenue"
    currency: str = "INR"
    harvested_at: float
    notes: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def reconcile_details(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("harvest_date") and data.get("actual_harvest_date"):
                data["harvest_date"] = data["actual_harvest_date"]
            if data.get("revenue_inr") is None and data.get("total_revenue") is not None:
                data["revenue_inr"] = data["total_revenue"]
            elif data.get("total_revenue") is None and data.get("revenue_inr") is not None:
                data["total_revenue"] = data["revenue_inr"]
        return data


# ---------------------------------------------------------
# Crop Management Schemas
# ---------------------------------------------------------

class CropCreateRequest(BaseModel):
    name: Optional[str] = Field(None, description="Display name for crop or field")
    crop_name: Optional[str] = Field(None, description="Canonical crop/plot name")
    commodity: str = Field(..., description="Standard commodity name, e.g. 'Wheat', 'Mustard', 'Rice'")
    crop_type: Optional[str] = Field(None, description="Model-compatible crop type lowercase, e.g. 'wheat'")
    variety: Optional[str] = Field(None, description="Specific variety, e.g. 'HD-3086', 'Basmati 1509'")
    area: Optional[float] = Field(None, ge=0.01, description="Entered area value")
    area_unit: LandUnitEnum = Field(LandUnitEnum.ACRES, description="Unit of entered area ('Acres' or 'Hectares')")
    area_acres: Optional[float] = Field(None, ge=0.01, description="Normalized area in acres")
    season: Optional[str] = Field("Rabi", description="Crop season, e.g. 'Kharif', 'Rabi', 'Zaid'")
    sowing_date: Optional[str] = Field("2026-10-15", description="Date of sowing (YYYY-MM-DD)")
    expected_harvest_date: Optional[str] = Field(None, description="Expected harvest date (YYYY-MM-DD)")
    stage: Optional[str] = Field(None, description="Current growth stage (legacy alias)")
    current_stage: Optional[str] = Field("Vegetative", description="Current growth stage")
    soil_type: Optional[str] = Field("Loamy", description="Soil type for this plot")
    nitrogen: float = Field(40.0, description="Nitrogen level in kg/ha")
    phosphorus: float = Field(20.0, description="Phosphorus level in kg/ha")
    potassium: float = Field(20.0, description="Potassium level in kg/ha")
    ph: float = Field(6.5, description="Soil pH value")
    moisture: float = Field(30.0, description="Soil moisture percentage")

    @model_validator(mode="before")
    @classmethod
    def reconcile_legacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Reconcile name / crop_name
            if not data.get("crop_name") and data.get("name"):
                data["crop_name"] = data["name"]
            elif not data.get("name") and data.get("crop_name"):
                data["name"] = data["crop_name"]
            elif not data.get("name") and not data.get("crop_name"):
                comm = data.get("commodity", "Crop")
                data["crop_name"] = f"My {comm} Field"
                data["name"] = data["crop_name"]

            # Reconcile stage / current_stage
            if not data.get("current_stage") and data.get("stage"):
                data["current_stage"] = data["stage"]
            elif not data.get("stage") and data.get("current_stage"):
                data["stage"] = data["current_stage"]

            # Reconcile area / area_acres
            if data.get("area") is None and data.get("area_acres") is not None:
                data["area"] = data["area_acres"]
                data["area_unit"] = LandUnitEnum.ACRES.value
            elif data.get("area") is not None and data.get("area_acres") is None:
                unit = data.get("area_unit", LandUnitEnum.ACRES.value)
                if unit == LandUnitEnum.HECTARES.value:
                    data["area_acres"] = round(float(data["area"]) * 2.47105, 4)
                else:
                    data["area_acres"] = round(float(data["area"]), 4)
        return data


class CropUpdateRequest(BaseModel):
    name: Optional[str] = None
    crop_name: Optional[str] = None
    commodity: Optional[str] = None
    crop_type: Optional[str] = None
    variety: Optional[str] = None
    area: Optional[float] = None
    area_unit: Optional[LandUnitEnum] = None
    area_acres: Optional[float] = None
    season: Optional[str] = None
    sowing_date: Optional[str] = None
    expected_harvest_date: Optional[str] = None
    stage: Optional[str] = None
    current_stage: Optional[str] = None
    soil_type: Optional[str] = None
    nitrogen: Optional[float] = None
    phosphorus: Optional[float] = None
    potassium: Optional[float] = None
    ph: Optional[float] = None
    moisture: Optional[float] = None


class CropResponse(BaseModel):
    id: str = Field(..., description="Stable Crop ID (legacy alias)")
    crop_id: str = Field(..., description="Canonical Crop ID")
    farmer_id: str
    name: str = Field(..., description="Display name (legacy alias)")
    crop_name: str = Field(..., description="Canonical crop name")
    commodity: str
    crop_type: str
    variety: Optional[str] = None
    area: float
    area_unit: str = "Acres"
    area_acres: float
    season: Optional[str] = "Rabi"
    status: str = "active"
    sowing_date: Optional[str] = None
    expected_harvest_date: Optional[str] = None
    actual_harvest_date: Optional[str] = None
    stage: str = Field(..., description="Current stage (legacy alias)")
    current_stage: str = Field(..., description="Canonical current stage")
    stage_updated_at: Optional[float] = None
    soil_type: Optional[str] = "Loamy"
    nitrogen: float = 40.0
    phosphorus: float = 20.0
    potassium: float = 20.0
    ph: float = 6.5
    moisture: float = 30.0
    harvest: Optional[HarvestDetails] = None
    created_at: float
    updated_at: Optional[float] = None
