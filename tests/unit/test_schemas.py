"""
Unit tests for Pydantic request, response, feedback, and memory schemas.
"""

import pytest
from pydantic import ValidationError

from src.schemas.chat import AttachmentSchema, AttachmentTypeEnum, ChatMessageInput, ChatRequest
from src.schemas.feedback import FeedbackCategoryEnum, FeedbackRequest, RatingEnum
from src.schemas.memory import FarmerProfileDTO, GeoLocationSchema
from src.schemas.response import AssistantResponsePayload, ChatResponse, ExecutionMetrics, SourceCitation


def test_valid_chat_request():
    req = ChatRequest(
        conversation_id="conv_12345",
        message=ChatMessageInput(
            content="नाशिक में टमाटर का मंडी भाव क्या है?",
            attachments=[
                AttachmentSchema(
                    type=AttachmentTypeEnum.IMAGE,
                    url="https://cdn.platform.com/sample.jpg",
                )
            ],
        ),
    )
    assert req.conversation_id == "conv_12345"
    assert req.message.content == "नाशिक में टमाटर का मंडी भाव क्या है?"
    assert req.message.attachments[0].type == AttachmentTypeEnum.IMAGE


def test_invalid_chat_request_empty_content():
    with pytest.raises(ValidationError):
        ChatMessageInput(content="")


def test_valid_chat_response():
    resp = ChatResponse(
        message_id="msg_998877",
        conversation_id="conv_12345",
        locale="hi-IN",
        response=AssistantResponsePayload(
            content="आज नाशिक मंडी में टमाटर का भाव ₹2,400 / क्विंटल है।",
            sources=[
                SourceCitation(
                    title="Agmarknet Nashik API",
                    type="external_api",
                    confidence=0.95,
                )
            ],
            suggested_actions=["मंडी ले जाने से पहले ग्रेडिंग करें"],
        ),
        metrics=ExecutionMetrics(
            total_latency_ms=450,
            tools_executed=["mandi_price_api"],
        ),
    )
    assert resp.message_id == "msg_998877"
    assert resp.metrics.total_latency_ms == 450
    assert len(resp.response.sources) == 1


def test_valid_feedback_request():
    fb = FeedbackRequest(
        message_id="msg_998877",
        conversation_id="conv_12345",
        rating=RatingEnum.THUMBS_UP,
        feedback_category=FeedbackCategoryEnum.ACCURATE_DIAGNOSIS,
    )
    assert fb.rating == RatingEnum.THUMBS_UP
    assert fb.feedback_category == FeedbackCategoryEnum.ACCURATE_DIAGNOSIS


def test_valid_farmer_profile():
    profile = FarmerProfileDTO(
        farmer_id="usr_99214",
        name="Ramesh Patil",
        language="hi-IN",
        geography=GeoLocationSchema(
            state="Maharashtra",
            district="Nashik",
        ),
    )
    assert profile.farmer_id == "usr_99214"
    assert profile.geography.district == "Nashik"
