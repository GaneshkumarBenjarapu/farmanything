"""
Recursive character text splitter for document chunking.
"""

from typing import List


class TextSplitter:
    """
    Splits text documents recursively by paragraph, sentence, or words.
    """

    def __init__(self, chunk_size: int = 512, chunk_overlap: int = 64):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def split_text(self, text: str) -> List[str]:
        if not text:
            return []

        chunks = []
        start = 0
        text_length = len(text)

        while start < text_length:
            end = start + self.chunk_size
            chunk = text[start:end]

            # Try to break at newline or space boundary if possible
            if end < text_length:
                last_space = chunk.rfind(" ")
                if last_space > self.chunk_size // 2:
                    end = start + last_space
                    chunk = text[start:end]

            chunks.append(chunk.strip())
            start = end - self.chunk_overlap
            if start < 0 or start >= text_length:
                break

        return [c for c in chunks if c]
