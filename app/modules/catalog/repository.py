from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import Favorite, Product, Review, User


def list_products(
    db: Session,
    *,
    q: str | None,
    category: str | None,
    min_price: float | None,
    max_price: float | None,
    seller_id: int | None,
) -> list[Product]:
    query = db.query(Product)
    if q:
        query = query.filter(Product.title.ilike(f"%{q}%"))
    if category:
        query = query.filter(Product.category.ilike(f"%{category}%"))
    if min_price is not None:
        query = query.filter(Product.price >= min_price)
    if max_price is not None:
        query = query.filter(Product.price <= max_price)
    if seller_id is not None:
        query = query.filter(Product.seller_id == seller_id)
    return query.order_by(Product.created_at.desc()).all()


def get_product_by_id(db: Session, product_id: int) -> Product | None:
    return db.query(Product).filter(Product.id == product_id).first()


def create_product(
    db: Session,
    *,
    seller_id: int,
    title: str,
    description: str,
    category: str,
    price: float,
    image_url: str | None,
) -> Product:
    product = Product(
        seller_id=seller_id,
        title=title,
        description=description,
        category=category,
        price=price,
        image_url=image_url,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def create_review(db: Session, *, product_id: int, user_id: int, rating: int, text: str) -> Review:
    review = Review(
        product_id=product_id,
        user_id=user_id,
        rating=rating,
        text=text,
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return review


def list_reviews(db: Session, *, product_id: int) -> list[Review]:
    return (
        db.query(Review)
        .join(User, User.id == Review.user_id)
        .filter(Review.product_id == product_id)
        .order_by(Review.created_at.desc())
        .all()
    )


def get_product_rating_stats(db: Session, *, product_id: int) -> tuple[float, int]:
    avg_rating, reviews_count = (
        db.query(func.avg(Review.rating), func.count(Review.id))
        .filter(Review.product_id == product_id)
        .first()
    )
    return float(avg_rating or 0.0), int(reviews_count or 0)


def get_seller_products(db: Session, *, seller_id: int) -> list[Product]:
    return db.query(Product).filter(Product.seller_id == seller_id).order_by(Product.created_at.desc()).all()


def list_favorite_products(db: Session, *, user_id: int) -> list[Product]:
    return db.query(Product).join(Favorite, Favorite.product_id == Product.id).filter(Favorite.user_id == user_id).all()

