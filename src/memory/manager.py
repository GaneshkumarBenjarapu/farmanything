"""
Unified Memory Manager Facade orchestrating Working, Short-Term, Long-Term, and Semantic Memory.
"""

from typing import Any, Dict, Optional
from src.core.logging import get_logger
from src.memory.long_term import LongTermMemory
from src.memory.semantic_memory import SemanticMemory
from src.memory.short_term import ShortTermMemory
from src.memory.summarizer import TokenSummarizer
from src.memory.working_memory import WorkingMemory

logger = get_logger("memory_manager")


class MemoryManager:
    """
    Facade managing hydration and post-response pipelines across all 4 memory tiers.
    """

    def __init__(
        self,
        short_term: Optional[ShortTermMemory] = None,
        long_term: Optional[LongTermMemory] = None,
        semantic: Optional[SemanticMemory] = None,
        summarizer: Optional[TokenSummarizer] = None,
    ):
        self.st = short_term or ShortTermMemory()
        self.lt = long_term or LongTermMemory()
        self.sm = semantic or SemanticMemory()
        self.summarizer = summarizer or TokenSummarizer()

    async def hydrate_working_memory(
        self,
        session_id: str,
        farmer_id: str,
        user_query: str,
        preferred_language: str = "hi-IN",
    ) -> WorkingMemory:
        """
        Hydrate Working Memory before executing LLM call by selectively retrieving profile,
        history, and relevant semantic facts.
        """
        # Retrieve long-term profile
        profile = await self.lt.get_farmer_profile(farmer_id)

        # Retrieve short-term sliding window history
        history = await self.st.get_recent_history(session_id, farmer_id=farmer_id)

        # Selective retrieval of relevant semantic facts
        facts = await self.sm.get_relevant_facts(farmer_id, user_query)

        wm = WorkingMemory(
            session_id=session_id,
            farmer_id=farmer_id,
            current_query=user_query,
            preferred_language=preferred_language,
            farmer_profile=profile,
            selected_semantic_facts=facts,
            short_term_history=history,
        )
        return wm

    async def update_memory_post_response(
        self,
        session_id: str,
        farmer_id: str,
        user_query: str,
        assistant_response: str,
        discovered_facts: Optional[Dict[str, Any]] = None,
    ) -> None:
        """
        Post-response update pipeline:
        1. Append turn to short-term sliding window
        2. Upsert newly discovered semantic facts
        3. Check token budget and compress summaries if needed
        """
        # 1. Update Short-Term Memory
        await self.st.append_turn(session_id, user_query, assistant_response, farmer_id=farmer_id)

        # 2. Update Semantic Memory if new facts discovered
        if discovered_facts:
            for topic, text in discovered_facts.items():
                await self.sm.upsert_semantic_fact(farmer_id, topic, text)

        # 3. Check Token Budget for Summarization
        full_history = await self.st.get_recent_history(session_id, farmer_id=farmer_id)
        if self.summarizer.should_summarize(full_history):
            summary = self.summarizer.generate_summary(full_history)
            await self.lt.save_conversation_summary(session_id, summary)
            logger.info("Token budget exceeded: created conversation summary", extra_data={"session_id": session_id})
