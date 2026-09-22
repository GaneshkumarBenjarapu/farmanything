"""
Qdrant Vector Database Store Manager supporting collections, upsert, search, metadata filtering, and deletion.
"""

import uuid
from typing import Any, Dict, List, Optional
from src.core.config import settings
from src.core.logging import get_logger
from src.rag.embeddings import EmbeddingManager

logger = get_logger("vector_store")


class VectorStoreManager:
    """
    Qdrant Vector Database Manager supporting official qdrant-client operations
    with robust in-memory fallback for local unit tests.
    """

    def __init__(
        self,
        collection_name: Optional[str] = None,
        embedding_manager: Optional[EmbeddingManager] = None,
        host: Optional[str] = None,
        port: Optional[int] = None,
    ):
        self.collection_name = collection_name or settings.QDRANT_COLLECTION_NAME
        self.embedding_manager = embedding_manager or EmbeddingManager()
        self.host = host or settings.QDRANT_HOST
        self.port = port or settings.QDRANT_PORT
        self.client = None
        self._store: List[Dict[str, Any]] = []

        self._init_qdrant_client()

    def _init_qdrant_client(self):
        import os
        # Skip remote network connection during unit testing
        if "PYTEST_CURRENT_TEST" in os.environ or settings.APP_ENV in ["testing", "test"]:
            return
        try:
            from qdrant_client import QdrantClient
            from qdrant_client.http import models

            self.client = QdrantClient(host=self.host, port=self.port, timeout=1.0)
            collections = self.client.get_collections().collections
            col_names = [c.name for c in collections]

            if self.collection_name not in col_names:
                # Force embedding manager to load model and detect dimension
                self.embedding_manager._load_model()
                
                self.client.create_collection(
                    collection_name=self.collection_name,
                    vectors_config=models.VectorParams(
                        size=self.embedding_manager.vector_dimension,
                        distance=models.Distance.COSINE,
                    ),
                )
                logger.info(f"Created Qdrant collection '{self.collection_name}'.")
        except Exception as exc:
            logger.warning(f"Qdrant client initialization skipped ({exc}). Using in-memory vector store.")
            self.client = None

    async def upsert_documents(self, documents: List[Dict[str, Any]]) -> None:
        """
        Upsert document chunks into vector store.
        """
        if self.client is not None:
            from qdrant_client.http import models

            points = []
            for doc in documents:
                text = doc.get("chunk_text") or doc.get("content", "")
                vector = self.embedding_manager.embed_text(text)
                payload = {
                    "chunk_text": text,
                    "title": doc.get("title", "Advisory Document"),
                    "metadata": doc.get("metadata", {}),
                }
                points.append(
                    models.PointStruct(
                        id=str(uuid.uuid4()),
                        vector=vector,
                        payload=payload,
                    )
                )
            self.client.upsert(collection_name=self.collection_name, points=points)
            logger.info(f"Upserted {len(documents)} points into Qdrant collection '{self.collection_name}'.")
            return

        # Fallback in-memory store
        for doc in documents:
            text = doc.get("chunk_text") or doc.get("content", "")
            vector = self.embedding_manager.embed_text(text)
            self._store.append({
                "chunk_text": text,
                "title": doc.get("title", "Agricultural Advisory Document"),
                "metadata": doc.get("metadata", {}),
                "vector": vector,
            })
        logger.info(f"Upserted {len(documents)} document chunks into in-memory store.")

    async def search_similar(
        self, query: str, top_k: int = 4, filter_metadata: Optional[Dict] = None
    ) -> List[Dict[str, Any]]:
        """
        Cosine similarity vector search with optional metadata filters.
        """
        query_vector = self.embedding_manager.embed_text(query)

        if self.client is not None:
            from qdrant_client.http import models
            
            query_filter = None
            if filter_metadata:
                must_conditions = []
                for k, v in filter_metadata.items():
                    must_conditions.append(
                        models.FieldCondition(
                            key=f"metadata.{k}",
                            match=models.MatchValue(value=v)
                        )
                    )
                if must_conditions:
                    query_filter = models.Filter(must=must_conditions)

            search_result = self.client.search(
                collection_name=self.collection_name,
                query_vector=query_vector,
                limit=top_k,
                query_filter=query_filter
            )
            return [
                {
                    "title": pt.payload.get("title", ""),
                    "chunk_text": pt.payload.get("chunk_text", ""),
                    "metadata": pt.payload.get("metadata", {}),
                    "score": float(pt.score),
                }
                for pt in search_result
            ]

        # In-memory search fallback
        results = []
        for item in self._store:
            # Metadata filter logic
            if filter_metadata:
                match = True
                for k, v in filter_metadata.items():
                    if item["metadata"].get(k) != v:
                        match = False
                        break
                if not match:
                    continue
                    
            similarity = sum(qv * iv for qv, iv in zip(query_vector, item["vector"]))
            res = {
                "title": item["title"],
                "chunk_text": item["chunk_text"],
                "metadata": item["metadata"],
                "score": float(similarity),
            }
            results.append(res)

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:top_k]

    async def delete_document(self, document_id: str) -> None:
        """
        Deletes a document from the vector store by ID.
        """
        if self.client is not None:
            from qdrant_client.http import models

            self.client.delete(
                collection_name=self.collection_name,
                points_selector=models.PointIdsList(points=[document_id]),
            )
            logger.info(f"Deleted point '{document_id}' from Qdrant.")
        else:
            self._store = [doc for doc in self._store if doc.get("metadata", {}).get("id") != document_id]
