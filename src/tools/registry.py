"""
Tool Registry for dynamic tool discovery and execution.
"""

from typing import Dict, List, Optional
from src.core.exceptions import AIAppException
from src.core.logging import get_logger
from src.tools.base import BaseTool, ToolResult

logger = get_logger("tool_registry")


class ToolRegistry:
    """
    Central registry for discovering, registering, and executing tools.
    """

    def __init__(self):
        self._tools: Dict[str, BaseTool] = {}

    def register_tool(self, tool: BaseTool) -> None:
        """
        Register a tool instance.
        """
        self._tools[tool.name] = tool
        logger.info(f"Registered tool: {tool.name}")

    def get_tool(self, name: str) -> Optional[BaseTool]:
        """
        Retrieve registered tool by name.
        """
        return self._tools.get(name)

    def list_tools(self) -> List[Dict]:
        """
        Returns schemas of all registered tools for LLM tool selection.
        """
        return [
            {
                "name": t.name,
                "description": t.description,
                "parameters": t.parameters_schema,
            }
            for t in self._tools.values()
        ]

    async def execute_tool(self, name: str, **kwargs) -> ToolResult:
        """
        Execute tool by name.
        """
        tool = self.get_tool(name)
        if not tool:
            return ToolResult(
                tool_name=name,
                success=False,
                errors=[f"Tool '{name}' is not registered in ToolRegistry."],
            )

        try:
            return await tool.execute(**kwargs)
        except Exception as exc:
            logger.error(f"Error executing tool '{name}'", exc_info=True)
            return ToolResult(
                tool_name=name,
                success=False,
                errors=[f"Tool execution failed: {str(exc)}"],
            )
