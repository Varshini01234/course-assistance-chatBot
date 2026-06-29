"""
FAISS Vector Store Utility
Phase 2 implementation — stubs present, full logic added in Phase 2.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import List, Tuple, Optional

from app.core.config import settings


class FAISSStore:
    """Manages per-document FAISS indexes."""

    def __init__(self):
        self.index_dir = Path(settings.FAISS_INDEX_DIR)
        self.index_dir.mkdir(parents=True, exist_ok=True)

    def index_path(self, document_id: str) -> str:
        return str(self.index_dir / document_id)

    def create_index(self, document_id: str, chunks: List[dict]) -> str:
        """
        Phase 2: Create and persist a FAISS index for the document.
        chunks: [{"content": str, "page_number": int, "chunk_index": int}]
        Returns the path to the saved index directory.
        """
        raise NotImplementedError("FAISS indexing will be implemented in Phase 2")

    def similarity_search(
        self, document_id: str, query: str, top_k: int = 5
    ) -> List[dict]:
        """
        Phase 2: Run similarity search and return top-k matching chunks.
        Returns: [{"content": str, "page_number": int, "chunk_index": int, "score": float}]
        """
        raise NotImplementedError("Similarity search will be implemented in Phase 2")

    def delete_index(self, document_id: str) -> None:
        import shutil

        path = self.index_path(document_id)
        if os.path.exists(path):
            shutil.rmtree(path)


faiss_store = FAISSStore()
