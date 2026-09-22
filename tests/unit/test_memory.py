"""
Unit tests for 4-tier memory subsystem (Working, Short-Term, Long-Term, Semantic) and MemoryManager.
"""

import pytest
from src.memory.long_term import LongTermMemory
from src.memory.manager import MemoryManager
from src.memory.semantic_memory import SemanticMemory
from src.memory.short_term import ShortTermMemory
from src.memory.summarizer import TokenSummarizer
from src.memory.working_memory import WorkingMemory


@pytest.mark.asyncio
async def test_working_memory_creation():
    wm = WorkingMemory(
        session_id="sess_123",
        farmer_id="farmer_456",
        current_query="Tomato prices in Nashik?",
    )
    wm.add_thought("Need to query mandi price API")
    wm.add_tool_output("mandi_api", {"modal_price": 2400})

    assert wm.session_id == "sess_123"
    assert len(wm.executed_tool_outputs) == 1
    assert len(wm.reasoning_scratchpad) == 1


@pytest.mark.asyncio
async def test_short_term_memory_sliding_window():
    st = ShortTermMemory(max_turns=2)
    session_id = "sess_test"

    await st.append_turn(session_id, "Q1", "A1")
    await st.append_turn(session_id, "Q2", "A2")
    await st.append_turn(session_id, "Q3", "A3")

    history = await st.get_recent_history(session_id)
    # Max turns = 2 => Max messages = 4
    assert len(history) == 4
    assert history[0]["content"] == "Q2"
    assert history[-1]["content"] == "A3"


@pytest.mark.asyncio
async def test_semantic_memory_retrieval():
    sm = SemanticMemory()
    farmer_id = "farmer_789"

    await sm.upsert_semantic_fact(farmer_id, "crop_tomato", "Grows Arka Rakshak Tomato variety")
    await sm.upsert_semantic_fact(farmer_id, "soil_black", "Soil is rich black cotton soil")

    facts = await sm.get_relevant_facts(farmer_id, "What variety of tomato should I plant?")
    assert len(facts) == 1
    assert facts[0]["topic"] == "crop_tomato"


@pytest.mark.asyncio
async def test_token_summarizer():
    summarizer = TokenSummarizer(max_token_budget=20)
    history = [
        {"role": "user", "content": "This is a long question about tomato diseases and early blight symptoms."},
        {"role": "assistant", "content": "This is a long answer recommending Mancozeb spray for control."},
    ]

    assert summarizer.should_summarize(history) is True
    summary = summarizer.generate_summary(history)
    assert "Tomato" in summary["crops_discussed"]
    assert "Early Blight" in summary["diseases_discussed"]


@pytest.mark.asyncio
async def test_memory_manager_hydration_and_update():
    mm = MemoryManager()
    session_id = "sess_full"
    farmer_id = "farmer_full"

    await mm.lt.upsert_farmer_profile(farmer_id, {"name": "Ramesh", "district": "Nashik"})

    # Hydrate Working Memory
    wm = await mm.hydrate_working_memory(session_id, farmer_id, "Tomato prices")
    assert wm.farmer_profile["name"] == "Ramesh"

    # Post-response update
    await mm.update_memory_post_response(
        session_id=session_id,
        farmer_id=farmer_id,
        user_query="Tomato prices",
        assistant_response="Tomato price is Rs 2400",
        discovered_facts={"preferred_mandi": "Nashik Main Mandi"},
    )

    facts = await mm.sm.get_relevant_facts(farmer_id, "mandi")
    assert len(facts) == 1
    assert facts[0]["fact_text"] == "Nashik Main Mandi"
