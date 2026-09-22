"""
Modular Intent Router Abstract Interface.
Enables seamless replacement of keyword router nodes with LLM-based planner nodes.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict


class BaseIntentRouter(ABC):
    """
    Abstract interface for intent routing and plan generation.
    """

    @abstractmethod
    async def route_intent(self, state: Dict[str, Any]) -> Dict[str, Any]:
        """
        Analyze user query state and assign intent, tool plans, and execution strategy.
        """
        pass
