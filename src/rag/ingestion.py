"""
Document Ingestion Pipeline for processing PDF, Markdown, and Text files into Qdrant vector database.
"""

import os
from typing import Any, Dict, List, Optional
from src.core.logging import get_logger
from src.rag.embeddings import EmbeddingManager
from src.rag.text_splitter import TextSplitter
from src.rag.vector_store import VectorStoreManager

logger = get_logger("document_ingestion")


class DocumentIngestionPipeline:
    """
    Ingests PDF, Markdown, and plain text documents into chunked vector embeddings.
    """

    def __init__(
        self,
        splitter: Optional[TextSplitter] = None,
        embedding_manager: Optional[EmbeddingManager] = None,
        vector_store: Optional[VectorStoreManager] = None,
    ):
        self.splitter = splitter or TextSplitter(chunk_size=512, chunk_overlap=64)
        self.embedding_manager = embedding_manager or EmbeddingManager()
        self.vector_store = vector_store or VectorStoreManager(embedding_manager=self.embedding_manager)

    def load_pdf(self, file_path: str) -> str:
        """
        Extracts plain text from PDF file.
        """
        text_content = ""
        try:
            import pypdf

            reader = pypdf.PdfReader(file_path)
            for page in reader.pages:
                text_content += page.extract_text() or ""
        except ImportError:
            logger.warning("pypdf library not installed. Falling back to plain file read.")
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                text_content = f.read()
        return text_content

    def load_text_file(self, file_path: str) -> str:
        """
        Extracts plain text from text or markdown file.
        """
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()

    async def ingest_file(
        self,
        file_path: str,
        title: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Ingests a file (PDF, MD, TXT) into chunked vector embeddings and stores in Qdrant.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".pdf":
            raw_text = self.load_pdf(file_path)
        else:
            raw_text = self.load_text_file(file_path)

        doc_title = title or os.path.basename(file_path)
        chunks = self.splitter.split_text(raw_text)

        documents_to_upsert = []
        for i, chunk_text in enumerate(chunks):
            chunk_metadata = (metadata or {}).copy()
            chunk_metadata.update({"file_path": file_path, "chunk_index": i, "total_chunks": len(chunks)})
            documents_to_upsert.append({
                "chunk_text": chunk_text,
                "title": doc_title,
                "metadata": chunk_metadata,
            })

        await self.vector_store.upsert_documents(documents_to_upsert)
        logger.info(f"Ingested file '{doc_title}' ({len(chunks)} chunks) into vector store.")

        return {
            "file_name": os.path.basename(file_path),
            "chunks_ingested": len(chunks),
            "status": "SUCCESS",
        }
