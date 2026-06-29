from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional, List
from app.db.models.document import DocumentStatus


class DocumentResponse(BaseModel):
    id: UUID
    file_name: str
    original_name: str
    file_size: int
    total_pages: Optional[int] = None
    status: DocumentStatus
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DocumentListResponse(BaseModel):
    documents: List[DocumentResponse]
    total: int


class DocumentStatusResponse(BaseModel):
    id: UUID
    status: DocumentStatus
    total_pages: Optional[int] = None
