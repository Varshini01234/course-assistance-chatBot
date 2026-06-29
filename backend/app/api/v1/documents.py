import uuid
from fastapi import APIRouter, Depends, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.services.document_service import document_service
from app.schemas.document import DocumentResponse, DocumentListResponse, DocumentStatusResponse

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post("/upload", response_model=DocumentResponse, status_code=201)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Upload a PDF. Processing (page extraction, embeddings) happens asynchronously."""
    return await document_service.upload_document(db, file, current_user, background_tasks)


@router.get("/", response_model=DocumentListResponse)
def list_documents(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Return all documents owned by the current user, newest first."""
    return document_service.get_documents(db, current_user)


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Return a single document by ID (must be owned by current user)."""
    doc = document_service.get_document(db, document_id, current_user)
    return DocumentResponse.model_validate(doc)


@router.get("/{document_id}/status", response_model=DocumentStatusResponse)
def get_document_status(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Poll processing status for a document."""
    doc = document_service.get_document(db, document_id, current_user)
    return DocumentStatusResponse(
        id=doc.id,
        status=doc.status,
        total_pages=doc.total_pages,
    )


@router.delete("/{document_id}", status_code=204)
def delete_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Delete a document and its file from disk and FAISS index."""
    document_service.delete_document(db, document_id, current_user)
