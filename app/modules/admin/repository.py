from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import Favorite, Product, Review, User


def list_pending_sellers(db: Session) -> list[User]:
    return db.query(User).filter(User.role == "seller", User.seller_approved.is_(False)).all()


def get_seller_by_id(db: Session, seller_id: int) -> User | None:
    return db.query(User).filter(User.id == seller_id, User.role == "seller").first()


def approve_seller(db: Session, seller: User) -> User:
    seller.seller_approved = True
    db.commit()
    db.refresh(seller)
    return seller


def get_approved_seller(db: Session, seller_id: int) -> User | None:
    return (
        db.query(User)
        .filter(
            User.id == seller_id,
            User.role == "seller",
            User.seller_approved.is_(True),
        )
        .first()
    )


def count_total_users(db: Session) -> int:
    return int(db.query(func.count(User.id)).scalar() or 0)


def count_total_sellers(db: Session) -> int:
    return int(db.query(func.count(User.id)).filter(User.role == "seller").scalar() or 0)


def count_approved_sellers(db: Session) -> int:
    return int(db.query(func.count(User.id)).filter(User.role == "seller", User.seller_approved.is_(True)).scalar() or 0)


def count_pending_sellers(db: Session) -> int:
    return int(db.query(func.count(User.id)).filter(User.role == "seller", User.seller_approved.is_(False)).scalar() or 0)


def count_total_products(db: Session) -> int:
    return int(db.query(func.count(Product.id)).scalar() or 0)


def count_total_reviews(db: Session) -> int:
    return int(db.query(func.count(Review.id)).scalar() or 0)


def count_total_favorites(db: Session) -> int:
    return int(db.query(func.count(Favorite.id)).scalar() or 0)


def average_product_price(db: Session) -> float:
    return float(db.query(func.avg(Product.price)).scalar() or 0.0)


def list_top_categories(db: Session, *, limit: int = 5) -> list[tuple[str, int]]:
    rows = (
        db.query(Product.category, func.count(Product.id).label("products_count"))
        .group_by(Product.category)
        .order_by(func.count(Product.id).desc(), Product.category.asc())
        .limit(limit)
        .all()
    )
    return [(str(category), int(products_count)) for category, products_count in rows]

