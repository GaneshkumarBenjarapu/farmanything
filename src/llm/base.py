"""
Abstract base class interface for LLM providers.
"""

from abc import ABC, abstractmethod
from typing import AsyncGenerator, Optional


class BaseLLMProvider(ABC):
    """
    Abstract interface for LLM providers (OpenAI, Qwen, Ollama, vLLM).
    """

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        """
        Generate a complete text completion asynchronously.
        """
        pass

    @abstractmethod
    async def generate_stream(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> AsyncGenerator[str, None]:
        """
        Stream text completion tokens asynchronously.
        """
        pass

    @abstractmethod
    def get_provider_name(self) -> str:
        """
        Return the provider identifier string.
        """
        pass
