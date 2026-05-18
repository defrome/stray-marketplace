from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..auth import create_access_token, hash_password, verify_password
from ..models import User


def ensure_default_admin(db: Session) -> None:
    admin = db.query(User).filter(User.username == "admin").first()
    if admin:
        return
    db.add(
        User(
            username="admin",
            password_hash=hash_password("admin"),
            role="admin",
            seller_approved=True,
        )
    )
    db.commit()


def register_user(db: Session, *, username: str, password: str, role: str) -> User:
    exists = db.query(User).filter(User.username == username).first()
    if exists:
        raise HTTPException(status_code=400, detail="Username already exists")
    is_seller = role == "seller"
    user = User(
        username=username,
        password_hash=hash_password(password),
        role=role,
        seller_approved=not is_seller,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, *, username: str, password: str) -> str:
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return create_access_token({"sub": str(user.id), "role": user.role})

