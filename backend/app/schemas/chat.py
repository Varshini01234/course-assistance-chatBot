from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Any


class ChatSessionCreate(BaseModel):
    document_id: UUID
    title: str = "New Chat"


class MessageCreate(BaseModel):
    content: str
    stream: bool = True


class SourceInfo(BaseModel):
    page_number: Optional[int] = None
    chunk_index: int
    content_preview: str


class MessageResponse(BaseModel):
    id: UUID
    session_id: UUID
    role: str
    content: str
    sources: Optional[List[Any]] = None
    intent: Optional[str] = None
    debug_extra: Optional[Any] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionResponse(BaseModel):
    id: UUID
    document_id: UUID
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = []

    model_config = {"from_attributes": True}


class ChatSessionListItem(BaseModel):
    id: UUID
    document_id: UUID
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0

    model_config = {"from_attributes": True}
