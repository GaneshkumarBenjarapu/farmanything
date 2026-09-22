"""
Unit tests for ChatOrchestrationService end-to-end processing.
"""

import pytest
from unittest.mock import AsyncMock

from src.schemas.chat import ChatMessageInput, ChatRequest
from src.services.chat_service import ChatOrchestrationService


@pytest.mark.asyncio
async def test_process_chat_request_end_to_end():
    service = ChatOrchestrationService()

    # Mock agent LLM synthesis
    service.orchestrator.synthesis.llm = AsyncMock()
    service.orchestrator.synthesis.llm.generate.return_value = "नाशिक में टमाटर का भाव ₹2,400 है।"

    req = ChatRequest(
        conversation_id="sess_001",
        message=ChatMessageInput(role="user", content="नाशिक मंडी में टमाटर का भाव क्या है?"),
    )

    resp = await service.process_chat_request(req, farmer_id="farmer_001")

    assert resp.conversation_id == "sess_001"
    assert "नाशिक" in resp.response.content
    assert resp.metrics.total_latency_ms >= 0
