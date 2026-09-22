"""
LLM Provider Factory for instantiating concrete LLM adapters.
"""

from typing import Optional
from src.core.config import settings
from src.llm.base import BaseLLMProvider
from src.llm.providers.ollama_provider import OllamaProvider
from src.llm.providers.openai_provider import OpenAIProvider
from src.llm.providers.qwen_provider import QwenProvider


def get_llm_provider(provider_name: Optional[str] = None) -> BaseLLMProvider:
    """
    Factory function returning the configured LLM provider instance.
    """
    selected_provider = (provider_name or settings.PRIMARY_LLM_PROVIDER).lower()

    if selected_provider in ["openai", "openai-compatible"]:
        return OpenAIProvider()
    elif selected_provider in ["qwen"]:
        return QwenProvider()
    elif selected_provider in ["ollama"]:
        return OllamaProvider()
    else:
        # Default fallback to OpenAI-compatible
        return OpenAIProvider()
