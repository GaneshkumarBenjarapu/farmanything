"""
Farmer long-term memory profiles and episodic milestone Pydantic schemas.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class GeoLocationSchema(BaseModel):
    state: str = Field(..., description="State name")
    district: str = Field(..., description="District name")
    tehsil: Optional[str] = Field(None, description="Tehsil / Sub-district name")
    village: Optional[str] = Field(None, description="Village name")
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0, description="GPS Latitude")
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0, description="GPS Longitude")


class ActiveCropSchema(BaseModel):
    crop_name: str = Field(..., description="Name of crop e.g. Tomato, Cotton, Wheat")
    variety: Optional[str] = Field(None, description="Crop seed variety")
    sowing_date: Optional[str] = Field(None, description="Sowing date (YYYY-MM-DD)")
    acreage: Optional[float] = Field(None, ge=0.0, description="Planted acreage")


class FarmerProfileDTO(BaseModel):
    farmer_id: str = Field(..., description="Unique platform farmer ID")
    name: str = Field(..., description="Farmer full name")
    language: str = Field("hi-IN", description="Preferred language locale")
    geography: GeoLocationSchema = Field(..., description="Geographical location details")
    soil_type: Optional[str] = Field(None, description="Soil classification (e.g. Black Cotton)")
    total_acres: Optional[float] = Field(None, ge=0.0, description="Total land holdings in acres")
    active_crops: List[ActiveCropSchema] = Field(default_factory=list, description="Currently cultivated crops")


class EpisodicMemoryDTO(BaseModel):
    event_id: str = Field(..., description="Unique episodic event ID")
    date: str = Field(..., description="Event date (YYYY-MM-DD)")
    event_type: str = Field(..., description="Event category: DISEASE_DIAGNOSIS, SOWING, SPRAYING")
    description: str = Field(..., description="Fact or action description")
