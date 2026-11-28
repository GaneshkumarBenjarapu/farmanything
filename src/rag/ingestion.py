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

    def parse_structured_corpus(
        self,
        raw_text: str,
        file_path: str,
        base_metadata: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Parses pre-formatted structured knowledge corpus with CHUNK_ID, TOPIC_LABEL,
        REGION, SOURCE_AND_SCOPE, and body text.
        Preserves all CHUNK_IDs and metadata attributes.
        """
        import re

        pattern = re.compile(
            r"=+\s*\nCHUNK_ID:\s*(KAS-\d+)\s*\nTOPIC_LABEL:\s*(.*?)\s*\nREGION:\s*(.*?)\s*\nSOURCE_AND_SCOPE:\s*(.*?)\s*\n=+\s*\n(.*?)(?=(?:=+\s*\nCHUNK_ID:|\Z))",
            re.DOTALL
        )
        matches = pattern.findall(raw_text)
        if not matches:
            return []

        documents = []
        for cid, topic, reg, src, body in matches:
            clean_body = re.sub(r"\n=+\s*$", "", body.strip()).strip()
            cid_clean = cid.strip()
            topic_clean = topic.strip()
            reg_clean = reg.strip()
            src_clean = src.strip()

            # Check if chunk has subsections (e.g. A1., A2., B1., etc.)
            subsections = re.split(r"\n(?=[A-G]\d+\.\s+)", clean_body)
            if len(subsections) > 1:
                for sub in subsections:
                    sub_clean = sub.strip()
                    if not sub_clean:
                        continue
                    first_line = sub_clean.split("\n")[0].strip()
                    chunk_title = f"[{cid_clean}] {topic_clean} - {first_line[:40]}"
                    chunk_text = f"Chunk ID: {cid_clean}\nTopic: {topic_clean}\nRegion: {reg_clean}\nSource: {src_clean}\n\n{sub_clean}"
                    meta = (base_metadata or {}).copy()
                    meta.update({
                        "chunk_id": cid_clean,
                        "topic_label": topic_clean,
                        "region": reg_clean,
                        "source_and_scope": src_clean,
                        "file_path": file_path,
                    })
                    documents.append({
                        "chunk_text": chunk_text,
                        "title": chunk_title,
                        "metadata": meta,
                    })
            else:
                chunk_title = f"[{cid_clean}] {topic_clean}"
                chunk_text = f"Chunk ID: {cid_clean}\nTopic: {topic_clean}\nRegion: {reg_clean}\nSource: {src_clean}\n\n{clean_body}"
                meta = (base_metadata or {}).copy()
                meta.update({
                    "chunk_id": cid_clean,
                    "topic_label": topic_clean,
                    "region": reg_clean,
                    "source_and_scope": src_clean,
                    "file_path": file_path,
                })
                documents.append({
                    "chunk_text": chunk_text,
                    "title": chunk_title,
                    "metadata": meta,
                })
        return documents

    async def ingest_file(
        self,
        file_path: str,
        title: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Ingests a file (PDF, MD, TXT) into chunked vector embeddings and stores in Qdrant.
        Preserves CHUNK_ID and structured headers when ingesting official structured corpus.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".pdf":
            raw_text = self.load_pdf(file_path)
        else:
            raw_text = self.load_text_file(file_path)

        doc_title = title or os.path.basename(file_path)

        if "CHUNK_ID:" in raw_text and "TOPIC_LABEL:" in raw_text:
            documents_to_upsert = self.parse_structured_corpus(raw_text, file_path=file_path, base_metadata=metadata)
        else:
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
        logger.info(f"Ingested file '{doc_title}' ({len(documents_to_upsert)} chunks) into vector store.")

        return {
            "file_name": os.path.basename(file_path),
            "chunks_ingested": len(documents_to_upsert),
            "status": "SUCCESS",
        }
