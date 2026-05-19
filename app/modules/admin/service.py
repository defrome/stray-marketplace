from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.db.models import User
from app.modules.catalog import service as catalog_service

from . import repository
from .schemas import AdminAnalyticsOut, AnalyticsCategoryOut


def list_pending_sellers(db: Session) -> list[User]:
    return repository.list_pending_sellers(db)


def approve_seller(db: Session, seller_id: int) -> User:
    seller = repository.get_seller_by_id(db, seller_id)
    if seller is None:
        raise HTTPException(status_code=404, detail="Seller not found")
    return repository.approve_seller(db, seller)


def get_approved_seller(db: Session, seller_id: int) -> User:
    seller = repository.get_approved_seller(db, seller_id)
    if seller is None:
        raise HTTPException(status_code=400, detail="Seller must exist and be approved")
    return seller


def create_product_for_seller(
    db: Session,
    *,
    seller_id: int,
    title: str,
    description: str,
    category: str,
    price: float,
    image_url: str | None,
):
    seller = get_approved_seller(db, seller_id)
    return catalog_service.create_product(
        db,
        seller_id=seller.id,
        title=title,
        description=description,
        category=category,
        price=price,
        image_url=image_url,
    )


def build_admin_analytics(db: Session) -> AdminAnalyticsOut:
    top_categories = [
        AnalyticsCategoryOut(category=category, products_count=products_count)
        for category, products_count in repository.list_top_categories(db)
    ]
    return AdminAnalyticsOut(
        total_users=repository.count_total_users(db),
        total_sellers=repository.count_total_sellers(db),
        approved_sellers=repository.count_approved_sellers(db),
        pending_sellers=repository.count_pending_sellers(db),
        total_products=repository.count_total_products(db),
        total_reviews=repository.count_total_reviews(db),
        total_favorites=repository.count_total_favorites(db),
        average_product_price=round(repository.average_product_price(db), 2),
        top_categories=top_categories,
    )

