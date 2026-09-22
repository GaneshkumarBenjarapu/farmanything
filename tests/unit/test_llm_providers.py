"""
Unit tests for LLM Provider abstraction, adapters, and factory logic.
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.llm.base import BaseLLMProvider
from src.llm.factory import get_llm_provider
from src.llm.providers.ollama_provider import OllamaProvider
from src.llm.providers.openai_provider import OpenAIProvider
from src.llm.providers.qwen_provider import QwenProvider


def test_factory_returns_correct_instances():
    openai_p = get_llm_provider("openai-compatible")
    assert isinstance(openai_p, OpenAIProvider)
    assert "openai-compatible" in openai_p.get_provider_name()

    qwen_p = get_llm_provider("qwen")
    assert isinstance(qwen_p, QwenProvider)
    assert "qwen" in qwen_p.get_provider_name()

    ollama_p = get_llm_provider("ollama")
    assert isinstance(ollama_p, OllamaProvider)
    assert "ollama" in ollama_p.get_provider_name()


@pytest.mark.asyncio
async def test_openai_provider_generate():
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "choices": [
            {"message": {"content": "नाशिक में टमाटर का मंडी भाव ₹2,400 / क्विंटल है।"}}
        ]
    }

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_response
    mock_client.__aenter__.return_value = mock_client

    with patch("httpx.AsyncClient", return_value=mock_client):
        provider = OpenAIProvider(base_url="https://mock-llm.api/v1", api_key="mock-key")
        result = await provider.generate("मंडी भाव क्या है?", system_prompt="You are an helpful assistant.")
        assert result == "नाशिक में टमाटर का मंडी भाव ₹2,400 / क्विंटल है।"
        assert mock_client.post.called


@pytest.mark.asyncio
async def test_ollama_provider_generate():
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "message": {"content": "Ollama local response content"}
    }

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_response
    mock_client.__aenter__.return_value = mock_client

    with patch("httpx.AsyncClient", return_value=mock_client):
        provider = OllamaProvider(base_url="http://localhost:11434", model="llama3")
        result = await provider.generate("Test prompt")
        assert result == "Ollama local response content"
        assert provider.get_provider_name() == "ollama (llama3)"
