from __future__ import annotations

from pydantic import BaseModel

from app.modules.catalog.schemas import ProductCreate


class AdminProductCreate(ProductCreate):
    seller_id: int


class AnalyticsCategoryOut(BaseModel):
    category: str
    products_count: int


class AdminAnalyticsOut(BaseModel):
    total_users: int
    total_sellers: int
    approved_sellers: int
    pending_sellers: int
    total_products: int
    total_reviews: int
    total_favorites: int
    average_product_price: float
    top_categories: list[AnalyticsCategoryOut]

