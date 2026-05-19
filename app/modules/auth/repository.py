from __future__ import annotations

from sqlalchemy.orm import Session

from app.db.models import User


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.query(User).filter(User.username == username).first()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.query(User).filter(User.id == user_id).first()


def create_user(db: Session, *, username: str, password_hash: str, role: str, seller_approved: bool) -> User:
    user = User(
        username=username,
        password_hash=password_hash,
        role=role,
        seller_approved=seller_approved,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

