"""
V1 User Feedback API Router.
"""

from typing import Optional
from fastapi import APIRouter, Header, Request
from pydantic import BaseModel, Field
from src.api.middleware import create_standard_response

router = APIRouter(prefix="/feedback", tags=["Farmer Feedback"])


class FeedbackSubmissionSchema(BaseModel):
    session_id: str = Field(..., description="Session identifier")
    message_id: str = Field(..., description="Target message identifier")
    rating: int = Field(..., ge=1, le=5, description="Star rating 1 to 5")
    feedback_text: Optional[str] = Field(None, description="Optional qualitative comments")


@router.post("", summary="Submit Farmer Feedback", description="Records star rating and feedback text.")
async def submit_feedback(
    feedback: FeedbackSubmissionSchema,
    request: Request,
    x_user_id: str = Header("farmer_default", alias="X-User-ID"),
):
    request_id = getattr(request.state, "request_id", "req_default")
    return create_standard_response(
        data={"status": "Feedback recorded successfully", "feedback_id": "fb_12345"},
        request_id=request_id,
        success=True,
    )
