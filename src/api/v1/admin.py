"""
V1 Admin API Router for Document Ingestion and Vector Store Management.
"""

from typing import Optional
from fastapi import APIRouter, Header, Request
from pydantic import BaseModel, Field
from src.api.middleware import create_standard_response
from src.rag.ingestion import DocumentIngestionPipeline

router = APIRouter(prefix="/admin", tags=["Admin Document Ingestion"])


class DocumentIngestRequestSchema(BaseModel):
    file_path: str = Field(..., description="Absolute file path to PDF, Markdown, or text file")
    title: Optional[str] = Field(None, description="Optional document title")


@router.post("/ingest", summary="Ingest Document into Qdrant Vector DB", description="Processes PDF, Markdown, or plain text file into chunked vector embeddings.")
async def ingest_document(
    body: DocumentIngestRequestSchema,
    request: Request,
    x_admin_key: str = Header("admin_default", alias="X-Admin-Key"),
):
    request_id = getattr(request.state, "request_id", "req_default")
    pipeline = DocumentIngestionPipeline()

    result = await pipeline.ingest_file(
        file_path=body.file_path,
        title=body.title,
    )

    return create_standard_response(
        data=result,
        request_id=request_id,
        success=True,
    )
