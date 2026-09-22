"""
Agent State Definition for LangGraph Orchestrator.
"""

from typing import Any, Dict, List, Optional, TypedDict


class AgentState(TypedDict):
    """
    State object passed across LangGraph nodes during agentic execution.
    """

    session_id: str
    farmer_id: str
    user_query: str
    preferred_language: str
    farmer_profile: Dict[str, Any]
    intent: str  # DIRECT_ANSWER, RAG_RETRIEVAL, TOOL_CALLING
    selected_tools: List[Dict[str, Any]]  # Tool invocation requests
    executed_tool_results: List[Dict[str, Any]]
    rag_chunks: List[Dict[str, Any]]
    final_response: str
    latency_metrics: Dict[str, int]
