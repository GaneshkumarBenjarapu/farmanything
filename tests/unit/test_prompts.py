"""
Unit tests for PromptBuilder, System Prompts, and Context Injection.
"""

from src.prompts.builder import PromptBuilder
from src.prompts.system_prompts import SYSTEM_PERSONA_PROMPT


def test_system_prompt_construction():
    builder = PromptBuilder()
    profile = {
        "name": "Ramesh Patil",
        "geography": {"district": "Nashik", "state": "Maharashtra"},
        "soil_type": "Black Cotton Soil",
        "active_crops": [{"crop_name": "Tomato"}],
    }

    sys_prompt = builder.build_system_prompt(farmer_profile=profile, language="mr-IN")

    assert "Sampurn Kisan Mitra" in sys_prompt
    assert "TARGET RESPONSE LANGUAGE: mr-IN" in sys_prompt
    assert "Ramesh Patil" in sys_prompt
    assert "Nashik, Maharashtra" in sys_prompt
    assert "Tomato" in sys_prompt


def test_user_prompt_construction_with_context():
    builder = PromptBuilder()
    rag_chunks = [
        {"title": "ICAR Tomato Guide", "chunk_text": "Early blight causes dark spots on leaves."}
    ]
    tool_results = [
        {"tool_name": "disease_vision_ml", "output": "Early Blight (92% confidence)"}
    ]
    history = [
        {"role": "user", "content": "hello"},
        {"role": "assistant", "content": "Hello farmer!"},
    ]

    user_prompt = builder.build_user_prompt(
        query="What is the cure?",
        rag_chunks=rag_chunks,
        tool_results=tool_results,
        conversation_history=history,
    )

    assert "<conversation_history>" in user_prompt
    assert "<rag_context>" in user_prompt
    assert "<tool_results>" in user_prompt
    assert "<user_query>\nWhat is the cure?\n</user_query>" in user_prompt
    assert "Early Blight (92% confidence)" in user_prompt
