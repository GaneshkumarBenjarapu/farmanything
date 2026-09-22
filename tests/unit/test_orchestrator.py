"""
Unit tests for LangGraph Agent Orchestrator nodes and state machine workflow.
"""

import pytest
from unittest.mock import AsyncMock

from src.orchestrator.graph import AgentOrchestrator
from src.orchestrator.nodes import IntentRouterNode
from src.tools.implementations.market_tool import MarketPriceTool
from src.tools.registry import ToolRegistry


@pytest.mark.asyncio
async def test_intent_router_node():
    router = IntentRouterNode()

    state_mandi = {"user_query": "टमाटर का मंडी भाव क्या है?"}
    res_mandi = await router.run(state_mandi)
    assert res_mandi["intent"] == "TOOL_CALLING"
    assert res_mandi["selected_tools"][0]["name"] == "market_prices"

    state_rag = {"user_query": "टमाटर में झुलसा बीमारी का इलाज?"}
    res_rag = await router.run(state_rag)
    assert res_rag["intent"] == "RAG_RETRIEVAL"

    state_direct = {"user_query": "नमस्ते, आप कौन हैं?"}
    res_direct = await router.run(state_direct)
    assert res_direct["intent"] == "DIRECT_ANSWER"


@pytest.mark.asyncio
async def test_agent_orchestrator_execution():
    # Setup mock LLM, tools, and retriever
    mock_llm = AsyncMock()
    mock_llm.generate.return_value = "नाशिक मंडी में टमाटर का भाव ₹2,400 है।"

    mock_mandi_client = AsyncMock()
    mock_mandi_client.get_mandi_prices.return_value = {"modal_price": 2400}

    registry = ToolRegistry()
    registry.register_tool(MarketPriceTool(client=mock_mandi_client))

    orchestrator = AgentOrchestrator()
    orchestrator.tool.registry = registry
    orchestrator.synthesis.llm = mock_llm

    initial_state = {
        "session_id": "sess_orch_123",
        "farmer_id": "farmer_orch_456",
        "user_query": "नाशिक में टमाटर का मंडी भाव क्या है?",
        "preferred_language": "hi-IN",
        "farmer_profile": {"name": "Ramesh", "district": "Nashik"},
    }

    final_state = await orchestrator.execute(initial_state)

    assert final_state["intent"] == "TOOL_CALLING"
    assert len(final_state["executed_tool_results"]) == 1
    assert final_state["executed_tool_results"][0]["success"] is True
    assert final_state["final_response"] == "नाशिक मंडी में टमाटर का भाव ₹2,400 है।"
