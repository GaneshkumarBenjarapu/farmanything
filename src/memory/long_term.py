"""
Long-Term Memory Tier: MongoDB farmer profiles and conversation summaries.
"""

from typing import Any, Dict, Optional
from src.core.logging import get_logger

logger = get_logger("long_term_memory")


class LongTermMemory:
    """
    Long-Term Memory repository managing profiles and conversation summaries.
    """

    def __init__(self):
        # In-memory storage dictionary fallback for development/testing
        self._profiles: Dict[str, Dict[str, Any]] = {}
        self._summaries: Dict[str, Dict[str, Any]] = {}

    async def get_farmer_profile(self, farmer_id: str) -> Dict[str, Any]:
        """
        Retrieve persistent profile for farmer.
        """
        return self._profiles.get(farmer_id, {"farmer_id": farmer_id})

    async def upsert_farmer_profile(
        self, farmer_id: str, profile_data: Dict[str, Any]
    ) -> None:
        """
        Create or update farmer profile details.
        """
        existing = self._profiles.get(farmer_id, {"farmer_id": farmer_id})
        existing.update(profile_data)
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
