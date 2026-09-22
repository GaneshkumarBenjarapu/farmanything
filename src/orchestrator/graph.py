"""
LangGraph Agent Orchestrator State Graph Machine.
"""

import time
from typing import Any, Dict, Optional
from src.core.logging import get_logger
from src.orchestrator.nodes import (
    IntentRouterNode,
    RAGRetrievalNode,
    ResponseSynthesisNode,
    ToolExecutionNode,
)

logger = get_logger("agent_orchestrator")


class AgentOrchestrator:
    """
    State machine runner orchestrating intent routing, RAG, tool execution, and synthesis.
    """

    def __init__(
        self,
        router_node: Optional[IntentRouterNode] = None,
        rag_node: Optional[RAGRetrievalNode] = None,
        tool_node: Optional[ToolExecutionNode] = None,
        synthesis_node: Optional[ResponseSynthesisNode] = None,
    ):
        self.router = router_node or IntentRouterNode()
        self.rag = rag_node or RAGRetrievalNode()
        self.tool = tool_node or ToolExecutionNode()
        self.synthesis = synthesis_node or ResponseSynthesisNode()

    async def execute(self, initial_state: Dict[str, Any]) -> Dict[str, Any]:
        """
        Execute state machine workflow sequentially based on intent with node latency measurement.
        """
        logger.info(f"Executing Agent State Machine for query: {initial_state.get('user_query')}")
        state = initial_state
        state["latency_metrics"] = {}

        # Step 1: Intent Routing Node
        t0 = time.time()
        state = await self.router.run(state)
        state["latency_metrics"]["router_ms"] = int((time.time() - t0) * 1000)

        # Step 2: Branch based on intent
        intent = state.get("intent", "DIRECT_ANSWER")
        rag_required = state.get("rag_required", False)

        if intent in ["TOOL_CALLING", "TOOL_AND_RAG"]:
            t1 = time.time()
            state = await self.tool.run(state)
            state["latency_metrics"]["tool_execution_ms"] = int((time.time() - t1) * 1000)
            
        if intent in ["RAG_RETRIEVAL", "TOOL_AND_RAG"] or rag_required:
            t1 = time.time()
            state = await self.rag.run(state)
            state["latency_metrics"]["rag_retrieval_ms"] = int((time.time() - t1) * 1000)

        # Step 3: Synthesis Node
        t2 = time.time()
        state = await self.synthesis.run(state)
        state["latency_metrics"]["synthesis_ms"] = int((time.time() - t2) * 1000)

        logger.info("Agent State Machine execution completed.")
        return state
