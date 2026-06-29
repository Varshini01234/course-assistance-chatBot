"""Search API — Phase 3 implementation."""
import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.db.models.document import DocumentChunk, Document
from fastapi import HTTPException, status

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("/{document_id}")
def search_document(
    document_id: uuid.UUID,
    q: str = Query(..., min_length=1, description="Search query"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Performs vector similarity search over document chunks.
    Falls back to standard SQL ILIKE substring matching if the vector index is missing or disabled.
    """
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    results = []
    search_type = "vector"

    try:
        from app.services.rag_service import rag_service
        # Get chunks via FAISS vector search
        matched_chunks = rag_service.get_relevant_chunks(db, document_id, q)
        results = [
            {
                "chunk_index": c["chunk_index"],
                "page_number": c["page_number"],
                "content": c["content"],
                "highlight": q,
            }
            for c in matched_chunks
        ]
    except Exception as exc:
        print(f"[search_api] Vector search failed, falling back to SQL ILIKE: {exc}")
        search_type = "substring"
        
        # Substring SQL fallback search
        chunks = (
            db.query(DocumentChunk)
            .filter(
                DocumentChunk.document_id == document_id,
                DocumentChunk.content.ilike(f"%{q}%"),
            )
            .order_by(DocumentChunk.chunk_index)
            .limit(20)
            .all()
        )
        results = [
            {
                "chunk_index": c.chunk_index,
                "page_number": c.page_number,
                "content": c.content,
                "highlight": q,
            }
            for c in chunks
        ]

    return {
        "query": q,
        "document_id": str(document_id),
        "search_type": search_type,
        "results": results,
        "total": len(results),
    }
