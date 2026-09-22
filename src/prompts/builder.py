"""
Dynamic Prompt Builder and Context Injector.
"""

from typing import Dict, List, Optional
from src.prompts.few_shot import FEW_SHOT_EXAMPLES
from src.prompts.system_prompts import SYSTEM_PERSONA_PROMPT


class PromptBuilder:
    """
    Constructs prompt strings with injected farmer profile, RAG documents,
    tool execution results, and conversation history.
    """

    def __init__(self, system_persona: str = SYSTEM_PERSONA_PROMPT):
        self.system_persona = system_persona

    def build_system_prompt(
        self,
        farmer_profile: Optional[Dict] = None,
        language: str = "hi-IN",
    ) -> str:
        prompt_parts = [self.system_persona]

        prompt_parts.append(f"\nTARGET RESPONSE LANGUAGE: {language}")

        if farmer_profile:
            prompt_parts.append("\n<farmer_profile>")
            if "name" in farmer_profile:
                prompt_parts.append(f"- Farmer Name: {farmer_profile.get('name')}")
            if "geography" in farmer_profile:
                geo = farmer_profile["geography"]
                prompt_parts.append(
                    f"- Location: {geo.get('district', '')}, {geo.get('state', '')}"
                )
            if "soil_type" in farmer_profile:
                prompt_parts.append(f"- Soil Type: {farmer_profile.get('soil_type')}")
            if "active_crops" in farmer_profile:
                crops = [c.get("crop_name") for c in farmer_profile.get("active_crops", []) if isinstance(c, dict)]
                if crops:
                    prompt_parts.append(f"- Active Crops: {', '.join(crops)}")
            prompt_parts.append("</farmer_profile>")

        return "\n".join(prompt_parts)

    def build_user_prompt(
        self,
        query: str,
        rag_chunks: Optional[List[Dict]] = None,
        tool_results: Optional[List[Dict]] = None,
        conversation_history: Optional[List[Dict]] = None,
    ) -> str:
        parts = []

        if conversation_history:
            parts.append("<conversation_history>")
            for turn in conversation_history:
                role = turn.get("role", "user")
                content = turn.get("content", "")
                parts.append(f"{role.upper()}: {content}")
            parts.append("</conversation_history>\n")

        if rag_chunks:
            parts.append("<rag_context>")
            for idx, chunk in enumerate(rag_chunks, 1):
                text = chunk.get("chunk_text") or chunk.get("content") or str(chunk)
                title = chunk.get("title", f"Doc {idx}")
                parts.append(f"[{idx}] {title}:\n{text}")
            parts.append("</rag_context>\n")

        if tool_results:
            parts.append("<tool_results>")
            for res in tool_results:
                name = res.get("tool_name", "tool")
                output = res.get("output") or res.get("data") or str(res)
                parts.append(f"Tool: {name}\nResult: {output}")
            parts.append("</tool_results>\n")

        parts.append(f"<user_query>\n{query}\n</user_query>")

        return "\n".join(parts)
