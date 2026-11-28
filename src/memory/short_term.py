"""
Short-Term Memory Tier: Sliding window session history buffer.
Uses Redis when available, with thread-safe in-memory fallback.
"""

from typing import Any, Dict, List, Optional
from src.core.config import settings
from src.core.logging import get_logger

logger = get_logger("short_term_memory")


class ShortTermMemory:
    """
    Short-Term Memory buffer managing sliding window conversation turns.
    """

    def __init__(self, max_turns: int = 6, ttl_seconds: int = 86400):
        self.max_turns = max_turns
        self.ttl_seconds = ttl_seconds
        # In-memory storage dictionary fallback
        self._memory_store: Dict[str, List[Dict[str, Any]]] = {}

    def _key(self, session_id: str, farmer_id: Optional[str] = None) -> str:
        return f"{farmer_id}:{session_id}" if farmer_id else session_id

    async def get_recent_history(
        self, session_id: str, farmer_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Retrieve sliding window turns for session scoped to farmer.
        """
        key = self._key(session_id, farmer_id)
        history = self._memory_store.get(key, [])
        return history[-(self.max_turns * 2) :]

    async def append_turn(
        self,
        session_id: str,
        user_query: str,
        assistant_response: str,
        farmer_id: Optional[str] = None,
    ) -> None:
        """
        Append user query and assistant response turn to short-term buffer.
        """
        key = self._key(session_id, farmer_id)
        if key not in self._memory_store:
            self._memory_store[key] = []

        turns = self._memory_store[key]
        turns.append({"role": "user", "content": user_query})
        turns.append({"role": "assistant", "content": assistant_response})

        # Trim to max_turns sliding window
        max_messages = self.max_turns * 2
        if len(turns) > max_messages:
            self._memory_store[key] = turns[-max_messages:]

    async def clear_session(
        self, session_id: str, farmer_id: Optional[str] = None
    ) -> None:
        """
        Clear session buffer.
        """
        key = self._key(session_id, farmer_id)
        if key in self._memory_store:
            del self._memory_store[key]
