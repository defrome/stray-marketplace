from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import Favorite, Product, Review, User
from ..schemas import AdminAnalyticsOut, AnalyticsCategoryOut


def build_admin_analytics(db: Session) -> AdminAnalyticsOut:
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_products = db.query(func.count(Product.id)).scalar() or 0
    total_reviews = db.query(func.count(Review.id)).scalar() or 0
    total_favorites = db.query(func.count(Favorite.id)).scalar() or 0
    total_sellers = db.query(func.count(User.id)).filter(User.role == "seller").scalar() or 0
    approved_sellers = db.query(func.count(User.id)).filter(User.role == "seller", User.seller_approved.is_(True)).scalar() or 0
    pending_sellers = db.query(func.count(User.id)).filter(User.role == "seller", User.seller_approved.is_(False)).scalar() or 0
    average_product_price = db.query(func.avg(Product.price)).scalar() or 0.0

    top_categories_query = (
        db.query(Product.category, func.count(Product.id).label("products_count"))
        .group_by(Product.category)
        .order_by(func.count(Product.id).desc(), Product.category.asc())
        .limit(5)
        .all()
    )
    top_categories = [
        AnalyticsCategoryOut(category=category, products_count=products_count)
        for category, products_count in top_categories_query
    ]

    return AdminAnalyticsOut(
        total_users=int(total_users),
        total_sellers=int(total_sellers),
        approved_sellers=int(approved_sellers),
        pending_sellers=int(pending_sellers),
        total_products=int(total_products),
        total_reviews=int(total_reviews),
        total_favorites=int(total_favorites),
        average_product_price=round(float(average_product_price), 2),
        top_categories=top_categories,
    )

