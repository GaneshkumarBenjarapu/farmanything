"""
CLI tool for ingesting agricultural documents into Qdrant vector database.
"""

import asyncio
import sys
from src.rag.ingestion import DocumentIngestionPipeline


async def main():
    if len(sys.argv) < 2:
        print("Usage: python -m src.rag.ingest_cli <path_to_pdf_or_txt_file>")
        sys.exit(1)

    file_path = sys.argv[1]
    pipeline = DocumentIngestionPipeline()

    print(f"Ingesting file: {file_path}...")
    result = await pipeline.ingest_file(file_path=file_path)
    print(f"Successfully ingested {result['file_name']}: {result['chunks_ingested']} chunks.")


if __name__ == "__main__":
    asyncio.run(main())
