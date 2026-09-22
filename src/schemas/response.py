"""
Outbound assistant response Pydantic schemas and metrics DTOs.
"""

from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field


class SourceCitation(BaseModel):
    title: str = Field(..., description="Title of the source document or API")
    type: str = Field(..., description="Source classification: rag_document or external_api")
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0, description="Relevance or confidence score")
    timestamp: Optional[str] = Field(None, description="ISO timestamp if real-time API data")


class ExecutionMetrics(BaseModel):
    total_latency_ms: int = Field(..., ge=0, description="Total request processing time in milliseconds")
    tools_executed: List[str] = Field(default_factory=list, description="Names of tools executed during request")
    groundedness_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Groundedness score")


class AssistantResponsePayload(BaseModel):
    role: str = Field("assistant", description="Response sender role")
    content: str = Field(..., description="Synthesized natural language answer text")
    sources: List[SourceCitation] = Field(default_factory=list, description="List of RAG or API citations")
    suggested_actions: List[str] = Field(default_factory=list, description="Recommended next action steps for farmer")


class ChatResponse(BaseModel):
    message_id: str = Field(..., description="Unique generated message identifier")
    conversation_id: str = Field(..., description="Session identifier matching request")
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO 8601 creation timestamp",
    )
    locale: str = Field("hi-IN", description="Response language locale code")
    response: AssistantResponsePayload = Field(..., description="Assistant response content and citations")
    metrics: ExecutionMetrics = Field(..., description="Latency and execution metrics")
