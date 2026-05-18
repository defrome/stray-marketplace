from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import User


def list_pending_sellers(db: Session) -> list[User]:
    return db.query(User).filter(User.role == "seller", User.seller_approved.is_(False)).all()


def approve_seller(db: Session, seller_id: int) -> User:
    seller = db.query(User).filter(User.id == seller_id, User.role == "seller").first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    seller.seller_approved = True
    db.commit()
    db.refresh(seller)
    return seller


def get_approved_seller(db: Session, seller_id: int) -> User:
    seller = db.query(User).filter(
        User.id == seller_id,
        User.role == "seller",
        User.seller_approved.is_(True),
    ).first()
    if not seller:
        raise HTTPException(status_code=400, detail="Seller must exist and be approved")
    return seller

