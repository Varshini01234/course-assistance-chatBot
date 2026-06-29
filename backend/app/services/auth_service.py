import uuid
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from jose import JWTError

from app.db.models.user import User
from app.db.models.chat import RefreshToken
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.config import settings
from app.schemas.auth import UserRegister, UserLogin, TokenResponse


class AuthService:
    # ── Register ──────────────────────────────────────────────────────────────
    def register(self, db: Session, data: UserRegister) -> TokenResponse:
        if data.password != data.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Passwords do not match",
            )

        if db.query(User).filter(User.email == data.email).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )

        user = User(
            full_name=data.full_name,
            email=data.email,
            hashed_password=get_password_hash(data.password),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        return self._issue_tokens(db, user)

    # ── Login ─────────────────────────────────────────────────────────────────
    def login(self, db: Session, data: UserLogin) -> TokenResponse:
        user = db.query(User).filter(User.email == data.email).first()
        if not user or not verify_password(data.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account has been disabled",
            )
        return self._issue_tokens(db, user)

    # ── Refresh ───────────────────────────────────────────────────────────────
    def refresh(self, db: Session, token: str) -> TokenResponse:
        invalid_exc = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )
        try:
            payload = decode_token(token)
            if payload.get("type") != "refresh":
                raise invalid_exc
            user_id: str = payload.get("sub")
        except JWTError:
            raise invalid_exc

        db_token = (
            db.query(RefreshToken)
            .filter(RefreshToken.token == token, RefreshToken.is_revoked == False)  # noqa: E712
            .first()
        )
        if not db_token:
            raise invalid_exc

        user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
        if not user or not user.is_active:
            raise invalid_exc

        # Token rotation — revoke old token
        db_token.is_revoked = True
        db.commit()

        return self._issue_tokens(db, user)

    # ── Logout ────────────────────────────────────────────────────────────────
    def logout(self, db: Session, token: str) -> None:
        db_token = (
            db.query(RefreshToken)
            .filter(RefreshToken.token == token, RefreshToken.is_revoked == False)  # noqa: E712
            .first()
        )
        if db_token:
            db_token.is_revoked = True
            db.commit()

    # ── Helpers ───────────────────────────────────────────────────────────────
    def _issue_tokens(self, db: Session, user: User) -> TokenResponse:
        access_token = create_access_token({"sub": str(user.id)})
        refresh_token = create_refresh_token({"sub": str(user.id)})

        db_token = RefreshToken(
            user_id=user.id,
            token=refresh_token,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        db.add(db_token)
        db.commit()

        return TokenResponse(access_token=access_token, refresh_token=refresh_token)


auth_service = AuthService()
