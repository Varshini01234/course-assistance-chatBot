from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.db.models.document import Document
from app.db.models.chat import ChatSession, Message, MessageRole

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Return aggregate stats + recent documents and chat sessions for the dashboard."""
    total_docs = db.query(Document).filter(Document.user_id == current_user.id).count()
    total_chats = db.query(ChatSession).filter(ChatSession.user_id == current_user.id).count()
    total_questions = (
        db.query(Message)
        .join(ChatSession)
        .filter(
            ChatSession.user_id == current_user.id,
            Message.role == MessageRole.USER,
        )
        .count()
    )

    recent_docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(desc(Document.created_at))
        .limit(5)
        .all()
    )

    recent_chats = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(desc(ChatSession.updated_at))
        .limit(5)
        .all()
    )

    return {
        "stats": {
            "total_documents": total_docs,
            "total_chats": total_chats,
            "total_questions": total_questions,
        },
        "recent_documents": [
            {
                "id": str(d.id),
                "original_name": d.original_name,
                "status": d.status,
                "file_size": d.file_size,
                "total_pages": d.total_pages,
                "created_at": d.created_at.isoformat(),
            }
            for d in recent_docs
        ],
        "recent_chats": [
            {
                "id": str(c.id),
                "document_id": str(c.document_id),
                "title": c.title,
                "created_at": c.created_at.isoformat(),
                "updated_at": c.updated_at.isoformat(),
            }
            for c in recent_chats
        ],
    }
