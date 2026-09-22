"""
OpenAI-compatible LLM provider implementation.
"""

import json
from typing import AsyncGenerator, Optional
import httpx

from src.core.config import settings
from src.core.exceptions import ExternalAPIError
from src.core.logging import get_logger
from src.llm.base import BaseLLMProvider

logger = get_logger("openai_provider")


class OpenAIProvider(BaseLLMProvider):
    """
    LLM provider adapter connecting to OpenAI-compatible REST endpoints.
    """

    def __init__(
        self,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
    ):
        self.base_url = (base_url or settings.PRIMARY_LLM_BASE_URL).rstrip("/")
        self.api_key = api_key or settings.PRIMARY_LLM_API_KEY
        self.model = model or settings.PRIMARY_LLM_MODEL
        self.headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    def get_provider_name(self) -> str:
        return f"openai-compatible ({self.model})"

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        url = f"{self.base_url}/chat/completions"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature if temperature is not None else settings.LLM_TEMPERATURE,
            "max_tokens": max_tokens if max_tokens is not None else settings.LLM_MAX_TOKENS,
            "stream": False,
        }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(url, json=payload, headers=self.headers)
                if response.status_code != 200:
                    logger.error(
                        "OpenAI API error",
                        extra={"status_code": response.status_code, "text": response.text},
                    )
                    raise ExternalAPIError(
                        message=f"OpenAI LLM request failed with status {response.status_code}",
                        service_name="OpenAI",
                        status_code=response.status_code,
                    )
                data = response.json()
                return data["choices"][0]["message"]["content"]
        except httpx.RequestError as exc:
            logger.error("Network error connecting to OpenAI LLM API", exc_info=True)
            raise ExternalAPIError(
                message=f"Connection to LLM provider failed: {str(exc)}",
                service_name="OpenAI",
                status_code=503,
            )

    async def generate_stream(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> AsyncGenerator[str, None]:
        url = f"{self.base_url}/chat/completions"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature if temperature is not None else settings.LLM_TEMPERATURE,
            "max_tokens": max_tokens if max_tokens is not None else settings.LLM_MAX_TOKENS,
            "stream": True,
        }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                async with client.stream("POST", url, json=payload, headers=self.headers) as response:
                    if response.status_code != 200:
                        raise ExternalAPIError(
                            message=f"OpenAI LLM streaming failed with status {response.status_code}",
                            service_name="OpenAI",
                            status_code=response.status_code,
                        )
                    async for line in response.aiter_lines():
                        if not line or line.strip() == "":
                            continue
                        if line.startswith("data: "):
                            data_str = line[6:].strip()
                            if data_str == "[DONE]":
                                break
                            try:
                                chunk_data = json.loads(data_str)
                                delta = chunk_data["choices"][0]["delta"].get("content", "")
                                if delta:
                                    yield delta
                            except json.JSONDecodeError:
                                continue
        except httpx.RequestError as exc:
            raise ExternalAPIError(
                message=f"Stream connection to LLM provider failed: {str(exc)}",
                service_name="OpenAI",
                status_code=503,
            )
