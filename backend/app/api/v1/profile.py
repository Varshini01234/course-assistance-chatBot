from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.db.models.document import Document
from app.db.models.chat import ChatSession, Message, MessageRole
from app.core.security import verify_password, get_password_hash
from app.schemas.profile import ProfileResponse, ProfileStats, ProfileUpdate, PasswordChange

router = APIRouter(prefix="/profile", tags=["Profile"])


def _build_profile_response(db: Session, user) -> ProfileResponse:
    total_docs = db.query(Document).filter(Document.user_id == user.id).count()
    total_chats = db.query(ChatSession).filter(ChatSession.user_id == user.id).count()
    total_questions = (
        db.query(Message)
        .join(ChatSession)
        .filter(
            ChatSession.user_id == user.id,
            Message.role == MessageRole.USER,
        )
        .count()
    )
    return ProfileResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        is_active=user.is_active,
        created_at=user.created_at,
        stats=ProfileStats(
            total_documents=total_docs,
            total_chats=total_chats,
            total_questions=total_questions,
        ),
    )


@router.get("/", response_model=ProfileResponse)
def get_profile(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Return the current user's profile and usage statistics."""
    return _build_profile_response(db, current_user)


@router.put("/", response_model=ProfileResponse)
def update_profile(
    data: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Update the current user's display name."""
    current_user.full_name = data.full_name
    db.commit()
    db.refresh(current_user)
    return _build_profile_response(db, current_user)


@router.put("/password", status_code=200)
def change_password(
    data: PasswordChange,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Change the current user's password after verifying the existing one."""
    if data.new_password != data.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New passwords do not match",
        )
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    current_user.hashed_password = get_password_hash(data.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
