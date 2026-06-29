from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


class ProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)

    model_config = {"str_strip_whitespace": True}


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)
    confirm_password: str


class ProfileStats(BaseModel):
    total_documents: int
    total_chats: int
    total_questions: int


class ProfileResponse(BaseModel):
    id: UUID
    full_name: str
    email: str
    is_active: bool
    created_at: datetime
    stats: ProfileStats
