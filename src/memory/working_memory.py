"""
Working Memory Tier: In-memory transient context container.
Holds current request query, tool outputs, RAG documents, and injected memory context.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class WorkingMemory(BaseModel):
    """
    Transient working memory container for an active reasoning session.
    """

    session_id: str = Field(..., description="Unique conversation session ID")
    farmer_id: str = Field(..., description="Unique farmer user ID")
    current_query: str = Field(..., description="Current user input query")
    preferred_language: str = Field("hi-IN", description="Preferred response locale")
    farmer_profile: Dict[str, Any] = Field(default_factory=dict, description="Injected farmer profile")
    selected_semantic_facts: List[Dict[str, Any]] = Field(default_factory=list, description="Relevant semantic facts")
    short_term_history: List[Dict[str, Any]] = Field(default_factory=list, description="Recent short-term history turns")
    retrieved_rag_documents: List[Dict[str, Any]] = Field(default_factory=list, description="Retrieved RAG document chunks")
    executed_tool_outputs: List[Dict[str, Any]] = Field(default_factory=list, description="Outputs from executed tools")
    reasoning_scratchpad: List[str] = Field(default_factory=list, description="Agent intermediate reasoning thoughts")

    def add_tool_output(self, tool_name: str, output: Any) -> None:
        self.executed_tool_outputs.append({
            "tool_name": tool_name,
            "output": output,
        })

    def add_rag_documents(self, documents: List[Dict[str, Any]]) -> None:
        self.retrieved_rag_documents.extend(documents)

    def add_thought(self, thought: str) -> None:
        self.reasoning_scratchpad.append(thought)
