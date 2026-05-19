from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import User

from . import repository


def ensure_default_admin(db: Session) -> None:
    admin = repository.get_user_by_username(db, "admin")
    if admin:
        return
    repository.create_user(
        db,
        username="admin",
        password_hash=hash_password("admin"),
        role="admin",
        seller_approved=True,
    )


def register_user(db: Session, *, username: str, password: str, role: str) -> User:
    if repository.get_user_by_username(db, username):
        raise HTTPException(status_code=400, detail="Username already exists")
    return repository.create_user(
        db,
        username=username,
        password_hash=hash_password(password),
        role=role,
        seller_approved=role != "seller",
    )


def authenticate_user(db: Session, *, username: str, password: str) -> str:
    user = repository.get_user_by_username(db, username)
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return create_access_token({"sub": str(user.id), "role": user.role})

