"""
Ollama LLM provider adapter for local and offline model execution.
"""

import json
from typing import AsyncGenerator, Optional
import httpx

from src.core.config import settings
from src.core.exceptions import ExternalAPIError
from src.llm.base import BaseLLMProvider


class OllamaProvider(BaseLLMProvider):
    """
    LLM provider adapter connecting to local Ollama instances.
    """

    def __init__(
        self,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ):
        self.base_url = (base_url or "http://localhost:11434").rstrip("/")
        self.model = model or "llama3"

    def get_provider_name(self) -> str:
        return f"ollama ({self.model})"

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        url = f"{self.base_url}/api/chat"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": temperature if temperature is not None else settings.LLM_TEMPERATURE,
                "num_predict": max_tokens if max_tokens is not None else settings.LLM_MAX_TOKENS,
            },
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(url, json=payload)
                if response.status_code != 200:
                    raise ExternalAPIError(
                        message=f"Ollama request failed with status {response.status_code}",
                        service_name="Ollama",
                        status_code=response.status_code,
                    )
                data = response.json()
                return data["message"]["content"]
        except httpx.RequestError as exc:
            raise ExternalAPIError(
                message=f"Connection to local Ollama instance failed: {str(exc)}",
                service_name="Ollama",
                status_code=503,
            )

    async def generate_stream(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> AsyncGenerator[str, None]:
        url = f"{self.base_url}/api/chat"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "options": {
                "temperature": temperature if temperature is not None else settings.LLM_TEMPERATURE,
                "num_predict": max_tokens if max_tokens is not None else settings.LLM_MAX_TOKENS,
            },
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream("POST", url, json=payload) as response:
                    if response.status_code != 200:
                        raise ExternalAPIError(
                            message=f"Ollama stream failed with status {response.status_code}",
                            service_name="Ollama",
                            status_code=response.status_code,
                        )
                    async for line in response.aiter_lines():
                        if not line or line.strip() == "":
                            continue
                        try:
                            chunk_data = json.loads(line)
                            delta = chunk_data.get("message", {}).get("content", "")
                            if delta:
                                yield delta
                            if chunk_data.get("done", False):
                                break
                        except json.JSONDecodeError:
                            continue
        except httpx.RequestError as exc:
            raise ExternalAPIError(
                message=f"Stream connection to local Ollama instance failed: {str(exc)}",
                service_name="Ollama",
                status_code=503,
            )
