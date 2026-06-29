import uuid
from pathlib import Path
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from langchain_community.vectorstores import FAISS
from langchain_openai import OpenAIEmbeddings

from app.core.config import settings
from app.db.models.document import Document, DocumentChunk
from langchain_core.documents import Document as LCDocument

class RAGService:
    def __init__(self):
        # In-process FAISS cache per document_id
        self._faiss_cache: Dict[str, FAISS] = {}

    def get_or_load_faiss(self, document_id: Any, faiss_path: str, embeddings: Any) -> FAISS:
        """Retrieve FAISS index from cache, or load it from disk if not present."""
        doc_id_str = str(document_id)
        if doc_id_str not in self._faiss_cache:
            self._faiss_cache[doc_id_str] = FAISS.load_local(
                faiss_path,
                embeddings,
                allow_dangerous_deserialization=True,
            )
        return self._faiss_cache[doc_id_str]

    def invalidate_cache(self, document_id: Any) -> None:
        doc_id_str = str(document_id)
        self._faiss_cache.pop(doc_id_str, None)

    def _rebuild_faiss_index(self, db: Session, doc: Document, index_path: Path, embeddings: Any) -> FAISS:
        """Query document chunks from database, build FAISS index, and save to disk."""
        print(f"[rag_service] FAISS index missing at {index_path}. Rebuilding from DB chunks...")
        
        # 1. Fetch chunks from DB
        chunks = (
            db.query(DocumentChunk)
            .filter(DocumentChunk.document_id == doc.id)
            .order_by(DocumentChunk.chunk_index.asc())
            .all()
        )
        if not chunks:
            raise ValueError(f"No text chunks found in database for document {doc.id} to rebuild index.")

        # 2. Build LangChain Documents
        lc_docs = [
            LCDocument(
                page_content=c.content,
                metadata={
                    "document_id": str(doc.id),
                    "page_number": c.page_number,
                    "chunk_index": c.chunk_index,
                }
            )
            for c in chunks
        ]

        # 3. Create FAISS index
        vector_store = FAISS.from_documents(lc_docs, embeddings)

        # 4. Save to disk
        index_path.mkdir(parents=True, exist_ok=True)
        vector_store.save_local(str(index_path))

        # 5. Update DB record path to normalized absolute path
        doc.faiss_index_path = str(index_path)
        db.commit()
        
        print(f"[rag_service] FAISS index successfully rebuilt and saved at {index_path}.")
        return vector_store

    def get_relevant_chunks(
        self, db: Session, document_id: uuid.UUID, query: str, k: int = None
    ) -> List[Dict[str, Any]]:
        """
        Loads the FAISS index (using in-memory cache) for the document and returns the top-K
        relevant chunks that satisfy the similarity score threshold (L2 distance <= 1.3).
        """
        doc = db.query(Document).filter(Document.id == document_id).first()
        if not doc:
            raise ValueError("Document not found")
        
        # Resolve target index directory absolute path dynamically using pathlib
        index_path = Path(settings.FAISS_INDEX_DIR).resolve() / str(doc.id)
        
        # Load embeddings configuration
        embeddings = OpenAIEmbeddings(
            openai_api_key=settings.OPENAI_API_KEY,
            model=settings.EMBEDDING_MODEL,
        )
        
        doc_id_str = str(doc.id)
        
        # Self-healing index rebuild: Check if index files exist on disk
        index_exists_on_disk = (
            (index_path / "index.faiss").exists() and 
            (index_path / "index.pkl").exists()
        )
        
        if not index_exists_on_disk:
            # Rebuild index and cache it
            vector_store = self._rebuild_faiss_index(db, doc, index_path, embeddings)
            self._faiss_cache[doc_id_str] = vector_store
        else:
            # Retrieve FAISS instance using in-process cache
            vector_store = self.get_or_load_faiss(doc_id_str, str(index_path), embeddings)
        
        # Perform similarity search with score
        search_k = k or settings.TOP_K_CHUNKS
        results = vector_store.similarity_search_with_score(query, k=search_k)
        
        chunks = []
        for r, score in results:
            score_val = float(score)
            if score_val < 1.5:  # Only keep chunks with L2 distance < 1.5
                meta = r.metadata
                chunks.append({
                    "content": r.page_content,
                    "page_number": meta.get("page_number"),
                    "chunk_index": meta.get("chunk_index"),
                    "score": score_val,
                })
            
        return chunks

rag_service = RAGService()

