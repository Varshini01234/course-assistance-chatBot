"""Summaries API — Phase 3 implementation."""
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.db.models.document import Document
from app.db.models.summary import DocumentSummary
from app.schemas.summary import SummaryResponse

router = APIRouter(prefix="/summaries", tags=["Summaries"])


@router.get("/{document_id}", response_model=SummaryResponse)
def get_summary(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    summary = db.query(DocumentSummary).filter(DocumentSummary.document_id == document_id).first()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No summary generated yet")

    return SummaryResponse.model_validate(summary)


@router.post("/{document_id}", response_model=SummaryResponse, status_code=202)
async def generate_summary(
    document_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    from fastapi import BackgroundTasks

    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    # Create temporary placeholder if no summary exists yet
    summary = db.query(DocumentSummary).filter(DocumentSummary.document_id == document_id).first()
    if not summary:
        summary = DocumentSummary(
            document_id=document_id,
            overview="Generation in progress. Please check back in a few seconds.",
            key_concepts="*Processing conceptual structures...*",
            important_topics="*Processing topics...*",
            main_takeaways="*Processing takeaways...*",
        )
        db.add(summary)
        db.commit()
        db.refresh(summary)

    # Queue summary generation task to execute asynchronously
    background_tasks.add_task(run_background_summary, document_id)

    return SummaryResponse.model_validate(summary)


async def run_background_summary(document_id: uuid.UUID) -> None:
    from app.db.session import SessionLocal
    from app.services.summary_service import summary_service

    db_session = SessionLocal()
    try:
        await summary_service.generate_and_save_summary(db_session, document_id)
    except Exception as exc:
        print(f"[summaries_api] Async summary regeneration failed for {document_id}: {exc}")
    finally:
        db_session.close()
