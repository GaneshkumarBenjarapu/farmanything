"""
Qwen-series LLM provider adapter.
"""

from typing import Optional
from src.llm.providers.openai_provider import OpenAIProvider


class QwenProvider(OpenAIProvider):
    """
    Qwen LLM Provider adapter inheriting from OpenAI-compatible client interface.
    """

    def __init__(
        self,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
    ):
        super().__init__(
            base_url=base_url,
            api_key=api_key,
            model=model or "qwen-2.5-72b-instruct",
        )

    def get_provider_name(self) -> str:
        return f"qwen ({self.model})"
