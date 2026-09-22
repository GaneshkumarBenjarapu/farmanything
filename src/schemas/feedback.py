"""
User qualitative feedback and rating Pydantic schemas.
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class RatingEnum(str, Enum):
    THUMBS_UP = "THUMBS_UP"
    THUMBS_DOWN = "THUMBS_DOWN"


class FeedbackCategoryEnum(str, Enum):
    ACCURATE_DIAGNOSIS = "ACCURATE_DIAGNOSIS"
    HALLUCINATION = "HALLUCINATION"
    PRICE_MISMATCH = "PRICE_MISMATCH"
    GENERAL = "GENERAL"


class FeedbackRequest(BaseModel):
    message_id: str = Field(..., description="Target assistant message ID being rated")
    conversation_id: str = Field(..., description="Associated conversation session ID")
    rating: RatingEnum = Field(..., description="Thumbs up or thumbs down rating")
    feedback_category: Optional[FeedbackCategoryEnum] = Field(
        default=FeedbackCategoryEnum.GENERAL,
        description="Categorization of user feedback",
    )
    user_comment: Optional[str] = Field(None, max_length=500, description="Optional qualitative text comment")


class FeedbackResponse(BaseModel):
    status: str = Field("SUCCESS", description="Feedback recording status")
    message: str = Field("Feedback recorded successfully.", description="Status message")
    feedback_id: str = Field(..., description="Unique generated feedback ID")
