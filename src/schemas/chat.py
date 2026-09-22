"""
Inbound chat request Pydantic schemas and DTOs.
"""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, HttpUrl


class AttachmentTypeEnum(str, Enum):
    IMAGE = "image"
    AUDIO = "audio"
    PDF = "pdf"


class AttachmentSchema(BaseModel):
    type: AttachmentTypeEnum = Field(..., description="Media attachment type")
    url: str = Field(..., description="Accessible HTTP/HTTPS URL of the attachment")


class ContextOverrideSchema(BaseModel):
    district: Optional[str] = Field(None, description="Optional override for district location")
    state: Optional[str] = Field(None, description="Optional override for state location")
    crop: Optional[str] = Field(None, description="Optional override for active crop focus")


class ChatMessageInput(BaseModel):
    role: str = Field("user", description="Message sender role; defaults to user")
    content: str = Field(
        ...,
        min_length=1,
        max_length=1000,
        description="Natural language user question or query",
    )
    attachments: Optional[List[AttachmentSchema]] = Field(
        default=[],
        description="Optional list of image, audio, or document attachments",
    )


class ChatRequest(BaseModel):
    conversation_id: str = Field(..., min_length=1, description="Unique conversation session identifier")
    message: ChatMessageInput = Field(..., description="Message payload containing role, content, and attachments")
    context_override: Optional[ContextOverrideSchema] = Field(
        default=None,
        description="Optional geographical or crop context overrides",
    )
