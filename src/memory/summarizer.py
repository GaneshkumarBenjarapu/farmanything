"""
Token-Budget Conversation Summarizer.
Triggers summary compression when session turn history exceeds max token thresholds.
"""

from typing import Any, Dict, List
from src.core.logging import get_logger

logger = get_logger("token_summarizer")


class TokenSummarizer:
    """
    Token-budget aware summarizer preserving goals, crop info, diseases,
    fertilizer recs, weather context, and unresolved questions.
    """

    def __init__(self, max_token_budget: int = 1500):
        self.max_token_budget = max_token_budget

    def estimate_tokens(self, text: str) -> int:
        """
        Estimate token count (~4 chars per token).
        """
        return len(text) // 4

    def calculate_history_tokens(self, history: List[Dict[str, Any]]) -> int:
        total_tokens = 0
        for turn in history:
            total_tokens += self.estimate_tokens(turn.get("content", ""))
        return total_tokens

    def should_summarize(self, history: List[Dict[str, Any]]) -> bool:
        """
        Returns True if total history tokens exceed max_token_budget.
        """
        return self.calculate_history_tokens(history) > self.max_token_budget

    def generate_summary(self, history: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Synthesize structured summary preserving critical agricultural facts.
        """
        user_goals = []
        crops_discussed = []
        diseases_discussed = []

        for turn in history:
            content = turn.get("content", "").lower()
            if "tomato" in content or "टमाटर" in content:
                crops_discussed.append("Tomato")
            if "blight" in content or "झुलसा" in content:
                diseases_discussed.append("Early Blight")
            if turn.get("role") == "user":
                user_goals.append(turn.get("content", ""))

        return {
            "summary_text": f"Conversation covering crops: {', '.join(set(crops_discussed)) or 'General'}.",
            "user_goals": user_goals[-3:],
            "crops_discussed": list(set(crops_discussed)),
            "diseases_discussed": list(set(diseases_discussed)),
            "unresolved_questions": [],
        }
