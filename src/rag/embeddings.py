"""
Multilingual Embedding Manager using SentenceTransformers for dense vector generation.
"""

from typing import List, Optional
from src.core.config import settings
from src.core.logging import get_logger

logger = get_logger("embeddings_manager")


class EmbeddingManager:
    """
    Generates dense vector embeddings using SentenceTransformers models (e.g. BAAI/bge-m3).
    Supports fallback embedding calculation for offline unit testing environments.
    """

    _cached_model = None
    _cached_model_name = None

    def __init__(
        self,
        model_name: Optional[str] = None,
        vector_dimension: int = 384,
    ):
        self.model_name = model_name or settings.EMBEDDING_MODEL_NAME
        self.vector_dimension = vector_dimension
        self._model = None
        self._load_attempted = False

    def _load_model(self):
        if EmbeddingManager._cached_model is not None and EmbeddingManager._cached_model_name == self.model_name:
            self._model = EmbeddingManager._cached_model
            self.vector_dimension = self._model.get_sentence_embedding_dimension()
            return

        if not self._load_attempted:
            self._load_attempted = True
            import os
            # Skip heavy ML imports during automated pytest runs
            if "PYTEST_CURRENT_TEST" in os.environ or settings.APP_ENV in ["testing", "test"]:
                return
            try:
                from sentence_transformers import SentenceTransformer

                logger.info(f"Loading SentenceTransformer model '{self.model_name}'...")
                # First try loading cached weights locally without network roundtrips
                try:
                    self._model = SentenceTransformer(self.model_name, local_files_only=True)
                except Exception:
                    self._model = SentenceTransformer(self.model_name)
                self.vector_dimension = self._model.get_sentence_embedding_dimension()
                EmbeddingManager._cached_model = self._model
                EmbeddingManager._cached_model_name = self.model_name
                logger.info(f"Successfully loaded SentenceTransformer model '{self.model_name}' (dim={self.vector_dimension}).")
            except Exception as exc:
                logger.warning(
                    f"SentenceTransformer load skipped or offline fallback active: {exc}. Using internal vectorizer."
                )

    def embed_text(self, text: str) -> List[float]:
        """
        Generate embedding vector for a single text string.
        """
        self._load_model()
        if self._model is not None:
            embedding = self._model.encode(text, convert_to_numpy=True)
            return embedding.tolist()

        # Deterministic lightweight pseudo-embedding calculation fallback for unit testing
        words = text.lower().split()
        vector = [0.0] * self.vector_dimension
        for i, word in enumerate(words):
            hash_val = sum(ord(c) for c in word)
            idx = hash_val % self.vector_dimension
            vector[idx] += 1.0 / (i + 1)

        # Normalize vector
        magnitude = sum(v * v for v in vector) ** 0.5
        if magnitude > 0:
            vector = [v / magnitude for v in vector]

        return vector

    def embed_documents(self, documents: List[str]) -> List[List[float]]:
        """
        Generate embedding vectors for a batch of documents.
        """
        self._load_model()
        if self._model is not None:
            embeddings = self._model.encode(documents, convert_to_numpy=True)
            return embeddings.tolist()

        return [self.embed_text(doc) for doc in documents]
