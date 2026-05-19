from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import Product, User


def get_approved_seller_by_id(db: Session, seller_id: int) -> User | None:
    return (
        db.query(User)
        .filter(
            User.id == seller_id,
            User.role == "seller",
            User.seller_approved.is_(True),
        )
        .first()
    )


def count_seller_products(db: Session, seller_id: int) -> int:
    count = db.query(func.count(Product.id)).filter(Product.seller_id == seller_id).scalar()
    return int(count or 0)

