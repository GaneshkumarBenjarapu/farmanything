"""
Base Tool interface and standardized ToolResult schema.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ToolResult(BaseModel):
    """
    Standardized execution output for all agentic tools.
    """

    tool_name: str = Field(..., description="Name of the executed tool")
    success: bool = Field(..., description="Execution status boolean")
    data: Dict[str, Any] = Field(default_factory=dict, description="Structured output payload from client API")
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0, description="Model prediction confidence if applicable")
    latency_ms: int = Field(0, ge=0, description="Tool execution latency in milliseconds")
    source: str = Field("external_rest_api", description="Source provider tag")
    errors: List[str] = Field(default_factory=list, description="Error messages if execution failed")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Execution metadata")


class BaseTool(ABC):
    """
    Abstract interface for all tools.
    No prediction logic resides in tools; they strictly validate and delegate to integration clients.
    """

    name: str
    description: str
    parameters_schema: Dict[str, Any]

    @abstractmethod
    async def execute(self, **kwargs) -> ToolResult:
        """
        Execute tool action with validated kwargs.
        """
        pass
