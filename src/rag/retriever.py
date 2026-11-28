"""
Hybrid Retriever combining Dense Vector Search and BM25 Sparse Keyword Search via RRF.
Includes Indic Devanagari subword and character n-gram tokenization.
"""

import re
from typing import Any, Dict, List, Optional, Set
from src.rag.vector_store import VectorStoreManager


def tokenize_indic(text: str) -> Set[str]:
    """
    Extracts word tokens and Devanagari/Indic character n-grams for robust Indic sparse retrieval.
    """
    words = re.findall(r"\w+", text.lower())
    tokens = set(words)
    # Generate 3-gram character subwords for morphologically rich Indic languages
    for word in words:
        if re.search(r"[\u0900-\u0D7F]", word) and len(word) >= 3:
            for i in range(len(word) - 2):
                tokens.add(word[i : i + 3])
    return tokens


class HybridRetriever:
    """
    Hybrid Search Retriever combining Vector similarity & BM25 keyword matching via RRF.
    """

    def __init__(self, vector_store: Optional[VectorStoreManager] = None):
        self.vector_store = vector_store or VectorStoreManager()

    def _reciprocal_rank_fusion(
        self,
        dense_results: List[Dict[str, Any]],
        sparse_results: List[Dict[str, Any]],
        top_k: int = 4,
        rrf_k: int = 60,
    ) -> List[Dict[str, Any]]:
        """
        Merges dense & sparse search results using Reciprocal Rank Fusion (RRF).
        RRF_score(doc) = 1/(k + rank_dense) + 1/(k + rank_sparse)
        """
        scores: Dict[str, float] = {}
        doc_map: Dict[str, Dict[str, Any]] = {}

        # Process dense results
        for rank, doc in enumerate(dense_results, 1):
            key = doc["chunk_text"]
            doc_map[key] = doc
            scores[key] = scores.get(key, 0.0) + (1.0 / (rrf_k + rank))

        # Process sparse results
        for rank, doc in enumerate(sparse_results, 1):
            key = doc["chunk_text"]
            doc_map[key] = doc
            scores[key] = scores.get(key, 0.0) + (1.0 / (rrf_k + rank))

        # Sort combined results by RRF score
        sorted_keys = sorted(scores.keys(), key=lambda k: scores[k], reverse=True)

        final_results = []
        for k in sorted_keys[:top_k]:
            doc_item = doc_map[k].copy()
            doc_item["rrf_score"] = scores[k]
            final_results.append(doc_item)

        return final_results

    async def retrieve(
        self, query: str, top_k: int = 4, filter_metadata: Optional[Dict] = None
    ) -> List[Dict[str, Any]]:
        """
        Execute Hybrid Search query.
        """
        # Dense vector search
        dense_results = await self.vector_store.search_similar(
            query, top_k=top_k * 2, filter_metadata=filter_metadata
        )

        # Sparse keyword search using Indic tokenization with title, ID, and term weighting
        query_tokens = tokenize_indic(query)
        sparse_results = []
        for item in self.vector_store._store:
            # Metadata filter logic if present
            if filter_metadata:
                match = True
                for k, v in filter_metadata.items():
                    if item.get("metadata", {}).get(k) != v:
                        match = False
                        break
                if not match:
                    continue

            title = item.get("title", "")
            chunk_id = item.get("metadata", {}).get("chunk_id", "")
            topic = item.get("metadata", {}).get("topic_label", "")
            chunk_text = item.get("chunk_text", "")

            doc_tokens = tokenize_indic(f"{title} {chunk_id} {topic} {chunk_text}")
            overlap = query_tokens.intersection(doc_tokens)
            if overlap:
                score = 0.0
                title_lower = f"{title} {chunk_id} {topic}".lower()
                chunk_lower = chunk_text.lower()
                for token in overlap:
                    token_weight = 2.0 if len(token) > 3 else 1.0
                    if token in title_lower:
                        token_weight *= 3.0
                    tf = chunk_lower.count(token)
                    score += token_weight * (1.0 + (0.5 * min(tf, 5)))
                doc_len = max(len(chunk_text.split()), 20)
                norm_score = score / (doc_len ** 0.3)
                sparse_results.append({
                    "title": item["title"],
                    "chunk_text": item["chunk_text"],
                    "metadata": item["metadata"],
                    "score": float(norm_score),
                })
        sparse_results.sort(key=lambda x: x["score"], reverse=True)

        # Merge via RRF
        return self._reciprocal_rank_fusion(dense_results, sparse_results, top_k=top_k)
