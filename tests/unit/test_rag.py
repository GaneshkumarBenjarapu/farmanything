"""
Unit tests for RAG pipeline (TextSplitter, EmbeddingManager, VectorStoreManager, HybridRetriever).
"""

import pytest
from src.rag.embeddings import EmbeddingManager
from src.rag.retriever import HybridRetriever
from src.rag.text_splitter import TextSplitter
from src.rag.vector_store import VectorStoreManager


def test_text_splitter():
    splitter = TextSplitter(chunk_size=50, chunk_overlap=10)
    text = "Early blight is a fungal disease affecting tomato crops in India. Spray Mancozeb 75 WP."
    chunks = splitter.split_text(text)

    assert len(chunks) > 1
    assert "Early blight" in chunks[0]


def test_embedding_manager():
    manager = EmbeddingManager(vector_dimension=64)
    vec = manager.embed_text("Tomato disease advisory")

    assert len(vec) == 64
    assert isinstance(vec[0], float)


@pytest.mark.asyncio
async def test_vector_store_and_hybrid_retriever():
    vstore = VectorStoreManager()
    docs = [
        {
            "title": "Tomato Disease Guide",
            "chunk_text": "Early blight causes dark concentric rings on tomato leaves. Treatment: Mancozeb spray.",
            "metadata": {"crop": "tomato"},
        },
        {
            "title": "Wheat Fertilizer Guide",
            "chunk_text": "Apply Urea fertilizer @ 100 kg/ha during first irrigation for wheat.",
            "metadata": {"crop": "wheat"},
        },
    ]

    await vstore.upsert_documents(docs)

    retriever = HybridRetriever(vector_store=vstore)
    results = await retriever.retrieve("How to treat tomato early blight?", top_k=1)

    assert len(results) == 1
    assert results[0]["title"] == "Tomato Disease Guide"
    assert "rrf_score" in results[0]
