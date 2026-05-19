from __future__ import annotations

from app.cache import TTLCache
from app.db.models import Product, Review
from sqlalchemy.orm import Session

from . import repository
from .schemas import ProductOut, ReviewOut

products_cache = TTLCache(ttl_seconds=30)


def invalidate_product_cache() -> None:
    products_cache.invalidate_prefix("products:")


def product_to_out(db: Session, product: Product) -> ProductOut:
    avg_rating, reviews_count = repository.get_product_rating_stats(db, product_id=product.id)
    return ProductOut(
        id=product.id,
        title=product.title,
        description=product.description,
        category=product.category,
        price=product.price,
        image_url=product.image_url,
        created_at=product.created_at,
        seller_id=product.seller_id,
        seller_name=product.seller.username,
        avg_rating=round(avg_rating, 2),
        reviews_count=reviews_count,
    )


def list_products(
    db: Session,
    *,
    q: str | None,
    category: str | None,
    min_price: float | None,
    max_price: float | None,
    seller_id: int | None,
) -> list[ProductOut]:
    cache_key = f"products:{q}:{category}:{min_price}:{max_price}:{seller_id}"
    cached = products_cache.get(cache_key)
    if cached is not None:
        return cached

    products = repository.list_products(
        db,
        q=q,
        category=category,
        min_price=min_price,
        max_price=max_price,
        seller_id=seller_id,
    )
    result = [product_to_out(db, product) for product in products]
    products_cache.set(cache_key, result)
    return result


def get_product_or_none(db: Session, product_id: int) -> Product | None:
    return repository.get_product_by_id(db, product_id)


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
    product = repository.create_product(
        db,
        seller_id=seller_id,
        title=title,
        description=description,
        category=category,
        price=price,
        image_url=image_url,
    )
    invalidate_product_cache()
    return product


def create_review(db: Session, *, product_id: int, user_id: int, rating: int, text: str) -> Review:
    review = repository.create_review(
        db,
        product_id=product_id,
        user_id=user_id,
        rating=rating,
        text=text,
    )
    invalidate_product_cache()
    return review


def list_reviews(db: Session, *, product_id: int) -> list[ReviewOut]:
    reviews = repository.list_reviews(db, product_id=product_id)
    return [
        ReviewOut(
            id=review.id,
            rating=review.rating,
            text=review.text,
            created_at=review.created_at,
            username=review.user.username,
        )
        for review in reviews
    ]


def list_seller_products(db: Session, *, seller_id: int) -> list[ProductOut]:
    products = repository.get_seller_products(db, seller_id=seller_id)
    return [product_to_out(db, product) for product in products]


def list_favorites(db: Session, *, user_id: int) -> list[ProductOut]:
    products = repository.list_favorite_products(db, user_id=user_id)
    return [product_to_out(db, product) for product in products]

