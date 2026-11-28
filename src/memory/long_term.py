"""
Long-Term Memory Tier: Real-time integration with MongoDB and fallback farmer repository.
Fetches verified profile data, farm metadata, active crops, past harvests, fertilizer logs, and disease history.
"""

from typing import Any, Dict, List, Optional
from src.core.logging import get_logger
from src.services.farmer_repository import farmer_repository

logger = get_logger("long_term_memory")


class LongTermMemory:
    """
    Long-Term Memory repository managing profiles and conversation summaries.
    Backed by centralized farmer_repository for real multi-tenant data consistency.
    """

    def __init__(self):
        # In-memory storage dictionary fallback for unit testing overrides
        self._profiles: Dict[str, Dict[str, Any]] = {}
        self._summaries: Dict[str, Dict[str, Any]] = {}

    async def get_farmer_profile(self, farmer_id: str) -> Dict[str, Any]:
        """
        Retrieve persistent verified profile, crops, harvests, and advisories for farmer.
        """
        # If test specifically injected an in-memory profile override, respect it
        if farmer_id in self._profiles and self._profiles[farmer_id].get("_is_test_override"):
            return self._profiles[farmer_id]

        try:
            farmer_doc = await farmer_repository.get_farmer_by_id(farmer_id)
            if not farmer_doc:
                return self._profiles.get(farmer_id, {"farmer_id": farmer_id})

            all_crops = await farmer_repository.list_crops(farmer_id=farmer_id, status="all")
            active_crops = [c for c in all_crops if c.get("status") == "active"]
            harvested_crops = [c for c in all_crops if c.get("status") == "harvested"]

            fert_advs = await farmer_repository.list_fertilizer_advisories(farmer_id=farmer_id, limit=5)
            disease_scans = await farmer_repository.get_disease_predictions(farmer_id=farmer_id, limit=5)

            farm_info = farmer_doc.get("farm") or {}
            state = farm_info.get("state") or farmer_doc.get("state", "Punjab")
            district = farm_info.get("district") or farmer_doc.get("district", "Ludhiana")

            total_revenue = sum(
                (c.get("harvest") or {}).get("total_revenue", 0) for c in harvested_crops
            )
            total_yield = sum(
                (c.get("harvest") or {}).get("yield_quintals", 0) for c in harvested_crops
            )

            past_harvests_list = []
            for c in harvested_crops:
                h_info = c.get("harvest") or {}
                past_harvests_list.append({
                    "crop_id": c.get("crop_id"),
                    "crop_name": c.get("crop_name"),
                    "commodity": c.get("commodity"),
                    "yield_quintals": h_info.get("yield_quintals", 0),
                    "selling_price_per_quintal": h_info.get("selling_price_per_quintal", 0),
                    "revenue_inr": h_info.get("revenue_inr") or h_info.get("total_revenue", 0),
                    "total_revenue": h_info.get("total_revenue", 0),
                    "actual_harvest_date": h_info.get("actual_harvest_date") or c.get("actual_harvest_date"),
                    "notes": h_info.get("notes"),
                })

            profile_data = {
                "farmer_id": farmer_id,
                "name": farmer_doc.get("name", "Farmer"),
                "email": farmer_doc.get("email", ""),
                "phone": farmer_doc.get("phone", ""),
                "preferred_language": farmer_doc.get("preferred_language", "hi"),
                "farm_name": farm_info.get("farm_name") or f"{farmer_doc.get('name')}'s Farm",
                "geography": {
                    "state": state,
                    "district": district,
                    "village": farm_info.get("village", "")
                },
                "state": state,
                "district": district,
                "soil_type": farm_info.get("primary_soil_type", "Loamy"),
                "irrigation_type": farm_info.get("irrigation_type", "Borewell"),
                "total_land_area": farm_info.get("total_land_area"),
                "land_unit": farm_info.get("land_unit", "Acres"),
                "active_crops": active_crops,
                "harvested_crops": harvested_crops,
                "past_harvests": past_harvests_list,
                "total_crops": len(all_crops),
                "total_harvest_revenue": total_revenue,
                "total_harvest_yield_quintals": total_yield,
                "recent_fertilizer_advisories": fert_advs,
                "fertilizer_history": fert_advs,
                "recent_disease_scans": disease_scans,
                "disease_scans": disease_scans,
            }

            # Update cache
            self._profiles[farmer_id] = profile_data
            return profile_data
        except Exception as exc:
            logger.warning(f"Error hydrating long-term profile for {farmer_id}: {exc}")
            return self._profiles.get(farmer_id, {"farmer_id": farmer_id})

    async def upsert_farmer_profile(
        self, farmer_id: str, profile_data: Dict[str, Any]
    ) -> None:
        """
        Create or update farmer profile details in local memory tier.
        """
        existing = self._profiles.get(farmer_id, {"farmer_id": farmer_id})
        existing.update(profile_data)
        existing["_is_test_override"] = True
        self._profiles[farmer_id] = existing

    async def get_conversation_summary(self, session_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieve session summary.
        """
        return self._summaries.get(session_id)

    async def save_conversation_summary(
        self, session_id: str, summary: Dict[str, Any]
    ) -> None:
        """
        Store session summary.
        """
        self._summaries[session_id] = summary
