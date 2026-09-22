"""
Semantic Memory Tier: Discovered farmer facts, preferences, and topic memories.
"""

from typing import Any, Dict, List
from src.core.logging import get_logger

logger = get_logger("semantic_memory")


class SemanticMemory:
    """
    Semantic Memory repository managing discovered farmer facts and topic topics.
    """

    def __init__(self):
        # In-memory storage dictionary fallback
        self._facts: Dict[str, List[Dict[str, Any]]] = {}

    async def get_relevant_facts(
        self, farmer_id: str, query: str, limit: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Retrieve relevant semantic facts matching query keywords.
        """
        user_facts = self._facts.get(farmer_id, [])
        import re
        query_words = {
            re.sub(r"[^\w]", "", w.lower())
            for w in query.split()
            if len(re.sub(r"[^\w]", "", w.lower())) > 2
        }

        scored_facts = []
        for fact in user_facts:
            topic = fact.get("topic", "").lower()
            text = fact.get("fact_text", "").lower()
            score = sum(1 for word in query_words if word in topic or word in text)
            if score > 0:
                scored_facts.append((score, fact))

        scored_facts.sort(key=lambda x: x[0], reverse=True)
        return [fact for _, fact in scored_facts[:limit]]

    async def upsert_semantic_fact(
        self, farmer_id: str, topic: str, fact_text: str, importance: float = 0.8
    ) -> None:
        """
        Record or update a semantic fact discovered about a farmer.
        """
        if farmer_id not in self._facts:
            self._facts[farmer_id] = []

        # Check for existing topic update
        user_facts = self._facts[farmer_id]
        for fact in user_facts:
            if fact.get("topic") == topic:
                fact["fact_text"] = fact_text
                fact["importance"] = importance
                return

        user_facts.append(
            {
                "topic": topic,
                "fact_text": fact_text,
                "importance": importance,
            }
        )
