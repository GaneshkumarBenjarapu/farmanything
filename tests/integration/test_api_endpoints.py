"""
Integration tests for FastAPI REST API Endpoints and SSE Token Streaming.
"""

from unittest.mock import AsyncMock, patch
import pytest
from fastapi.testclient import TestClient
from src.api.app import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["status"] == "UP"


def test_integrations_health_endpoint():
    response = client.get("/api/v1/health/integrations")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "crop_ml" in data["data"]


@patch("src.llm.providers.openai_provider.OpenAIProvider.generate", new_callable=AsyncMock)
def test_sync_chat_endpoint(mock_generate):
    mock_generate.return_value = "नाशिक में टमाटर का भाव ₹2,400 है।"
    payload = {
        "conversation_id": "sess_test_api",
        "message": {"role": "user", "content": "नाशिक मंडी में टमाटर का भाव क्या है?"},
    }
    headers = {"X-User-ID": "farmer_test_123", "X-Language": "hi-IN"}
    response = client.post("/api/v1/chat", json=payload, headers=headers)

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "request_id" in data
    assert data["data"]["conversation_id"] == "sess_test_api"


async def async_token_generator(*args, **kwargs):
    yield "नाशिक "
    yield "में "
    yield "टमाटर "
    yield "का "
    yield "भाव "
    yield "₹2,400 "
    yield "है।"


@patch("src.llm.providers.openai_provider.OpenAIProvider.generate_stream", side_effect=async_token_generator)
def test_sse_streaming_chat_endpoint(mock_stream):
    payload = {
        "conversation_id": "sess_stream_api",
        "message": {"role": "user", "content": "नाशिक मंडी में टमाटर का भाव क्या है?"},
    }
    response = client.post("/api/v1/chat/stream", json=payload)

    assert response.status_code == 200
    assert "text/event-stream" in response.headers["content-type"]
    assert "event: start" in response.text
    assert "event: token" in response.text
    assert "event: done" in response.text


def test_feedback_endpoint():
    payload = {
        "session_id": "sess_test_api",
        "message_id": "msg_999",
        "rating": 5,
        "feedback_text": "बहुत उपयोगी जानकारी!",
    }
    response = client.post("/api/v1/feedback", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True


def test_soil_health_sample_endpoint():
    response = client.get("/api/v1/soil-health/sample")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "extracted_data" in data
    assert data["extracted_data"]["nitrogen"] > 0
    assert data["extracted_data"]["ph"] > 0


def test_soil_health_extract_endpoint():
    fake_file = ("card.jpg", b"fake_image_bytes", "image/jpeg")
    response = client.post("/api/v1/soil-health/extract", files={"file": fake_file})
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "extracted_data" in data
    assert data["extracted_data"]["nitrogen"] > 0

