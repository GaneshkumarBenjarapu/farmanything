"""
LangGraph Node implementations for intent routing, RAG retrieval, tool execution, and response synthesis.
Includes LLMIntentRouter for structured JSON agentic planning.
"""

import json
from typing import Any, Dict, Optional
from src.core.config import settings
from src.core.logging import get_logger
from src.llm.base import BaseLLMProvider
from src.llm.factory import get_llm_provider
from src.prompts.builder import PromptBuilder
from src.rag.retriever import HybridRetriever
from src.tools.registry import ToolRegistry

logger = get_logger("orchestrator_nodes")

ROUTER_PLANNER_SYSTEM_PROMPT = """You are the Intent Classification and Tool Planner for Sampurn Kisan AI.
Analyze the farmer's query and respond strictly with JSON:
{
  "intent": "TOOL_CALLING" | "RAG_RETRIEVAL" | "TOOL_AND_RAG" | "DIRECT_ANSWER",
  "rag_required": true | false,
  "selected_tools": [
    {
      "name": "market_prices" | "weather_forecast" | "crop_recommendation" | "fertilizer_recommendation",
      "params": {"key": "value"}
    }
  ]
}
Available Tools:
1. market_prices(commodity, district)
2. weather_forecast(district, state)
3. crop_recommendation(nitrogen, phosphorus, potassium, ph, rainfall)
4. fertilizer_recommendation(crop_name, soil_type, nitrogen, phosphorus, potassium)

Do not assume a farmer's crop, state, or district if not provided.
If information is missing, do not hallucinate it.
"""


class IntentRouterNode:
    """
    LLM-powered intent classification and tool planner.
    Falls back to heuristic rules if LLM parsing fails or offline.
    """

    def __init__(self, llm_provider: Optional[BaseLLMProvider] = None):
        self.llm = llm_provider

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        query = state["user_query"]

        # Skip remote LLM call during unit testing if explicit provider is not injected
        if self.llm is not None or (settings.APP_ENV not in ["testing", "test"]):
            llm = self.llm or get_llm_provider()
            try:
                plan_json = await llm.generate(
                    prompt=f"Farmer Query: {query}",
                    system_prompt=ROUTER_PLANNER_SYSTEM_PROMPT,
                    temperature=0.0,
                )
                
                # Cleanup any markdown json block formatting
                plan_json = plan_json.strip()
                if plan_json.startswith("```json"):
                    plan_json = plan_json[7:-3]
                elif plan_json.startswith("```"):
                    plan_json = plan_json[3:-3]
                
                plan = json.loads(plan_json)
                state["intent"] = plan.get("intent", "DIRECT_ANSWER")
                state["selected_tools"] = plan.get("selected_tools", [])
                state["rag_required"] = plan.get("rag_required", False)
                return state
            except Exception as exc:
                logger.warning(f"LLM planner fallback to heuristic rules: {exc}")

        # Heuristic fallback rules (no hallucinated values)
        q_lower = query.lower()
        if any(kw in q_lower for kw in ["मंडी", "भाव", "price", "mandi"]):
            state["intent"] = "TOOL_CALLING"
            # We don't assume tomato. We leave params empty and let tool fail or we just return tool intent.
            state["selected_tools"] = [{"name": "market_prices", "params": {}}]
        elif any(kw in q_lower for kw in ["मौसम", "बारिश", "weather", "temp"]):
            state["intent"] = "TOOL_CALLING"
            state["selected_tools"] = [{"name": "weather_forecast", "params": {}}]
        elif any(kw in q_lower for kw in ["खाद", "fertilizer", "fert"]):
            state["intent"] = "TOOL_AND_RAG"
            state["selected_tools"] = [{"name": "fertilizer_recommendation", "params": {}}]
        elif any(kw in q_lower for kw in ["crop", "फसल"]):
            state["intent"] = "TOOL_AND_RAG"
            state["selected_tools"] = [{"name": "crop_recommendation", "params": {}}]
        elif any(kw in q_lower for kw in ["scheme", "yojana", "योजना"]):
            state["intent"] = "RAG_RETRIEVAL"
        else:
            state["intent"] = "DIRECT_ANSWER"

        return state


class RAGRetrievalNode:
    """
    Executes hybrid RAG search to pull relevant domain document chunks.
    """

    def __init__(self, retriever: Optional[HybridRetriever] = None):
        self.retriever = retriever or HybridRetriever()

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        query = state["user_query"]
        chunks = await self.retriever.retrieve(query, top_k=3)
        state["rag_chunks"] = chunks
        return state


class ToolExecutionNode:
    """
    Executes selected tools via ToolRegistry.
    """

    def __init__(self, registry: Optional[ToolRegistry] = None):
        self.registry = registry or ToolRegistry()

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        selected = state.get("selected_tools", [])
        executed_results = []

        for req in selected:
            name = req["name"]
            params = req.get("params", {})
            result = await self.registry.execute_tool(name, **params)
            executed_results.append(result.model_dump())

        state["executed_tool_results"] = executed_results
        return state


class ResponseSynthesisNode:
    """
    Synthesizes final answer using LLM provider and PromptBuilder context.
    """

    def __init__(
        self,
        llm_provider: Optional[BaseLLMProvider] = None,
        prompt_builder: Optional[PromptBuilder] = None,
    ):
        self.llm = llm_provider or get_llm_provider()
        self.builder = prompt_builder or PromptBuilder()

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        sys_prompt = self.builder.build_system_prompt(
            farmer_profile=state.get("farmer_profile"),
            language=state.get("preferred_language", "hi-IN"),
        )
        user_prompt = self.builder.build_user_prompt(
            query=state["user_query"],
            rag_chunks=state.get("rag_chunks"),
            tool_results=state.get("executed_tool_results"),
        )

        try:
            response_text = await self.llm.generate(
                prompt=user_prompt,
                system_prompt=sys_prompt,
            )
        except Exception as exc:
            logger.warning(f"LLM generation failed: {exc}. Using fallback response.")
            # Build a farmer-friendly mock response
            tool_data = ""
            if state.get("executed_tool_results"):
                tool_data = str(state["executed_tool_results"])
            response_text = f"मुझे आपके लिए यह जानकारी मिली है: {tool_data}" if tool_data else "मुझे खेद है, लेकिन अभी सिस्टम से संपर्क नहीं हो पा रहा है। कृपया बाद में प्रयास करें।"

        state["final_response"] = response_text
        return state
