from sqlalchemy import func
from sqlalchemy.orm import Session

from ..cache import TTLCache
from ..models import Favorite, Product, Review, User
from ..schemas import ProductOut, ReviewOut, SellerOut

products_cache = TTLCache(ttl_seconds=30)


def invalidate_product_cache():
    products_cache.invalidate_prefix("products:")


def product_to_out(db: Session, product: Product) -> ProductOut:
    stats = db.query(func.avg(Review.rating), func.count(Review.id)).filter(Review.product_id == product.id).first()
    avg_rating = float(stats[0] or 0.0)
    reviews_count = int(stats[1] or 0)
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
    q: str | None = None,
    category: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    seller_id: int | None = None,
) -> list[ProductOut]:
    cache_key = f"products:{q}:{category}:{min_price}:{max_price}:{seller_id}"
    cached = products_cache.get(cache_key)
    if cached is not None:
        return cached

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

    products = query.order_by(Product.created_at.desc()).all()
    result = [product_to_out(db, product) for product in products]
    products_cache.set(cache_key, result)
    return result


def get_product_by_id(db: Session, product_id: int) -> Product | None:
    return db.query(Product).filter(Product.id == product_id).first()


def create_product(db: Session, *, seller_id: int, title: str, description: str, category: str, price: float, image_url: str | None):
    product = Product(
        title=title,
        description=description,
        category=category,
        price=price,
        image_url=image_url,
        seller_id=seller_id,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    invalidate_product_cache()
    return product


def create_review(db: Session, *, product_id: int, user_id: int, rating: int, text: str) -> Review:
    review = Review(product_id=product_id, user_id=user_id, rating=rating, text=text)
    db.add(review)
    db.commit()
    db.refresh(review)
    invalidate_product_cache()
    return review


def list_reviews(db: Session, product_id: int) -> list[ReviewOut]:
    reviews = (
        db.query(Review)
        .join(User, User.id == Review.user_id)
        .filter(Review.product_id == product_id)
        .order_by(Review.created_at.desc())
        .all()
    )
    return [
        ReviewOut(id=review.id, rating=review.rating, text=review.text, created_at=review.created_at, username=review.user.username)
        for review in reviews
    ]


def get_seller_out(db: Session, seller: User) -> SellerOut:
    count = db.query(func.count(Product.id)).filter(Product.seller_id == seller.id).scalar() or 0
    return SellerOut(id=seller.id, username=seller.username, products_count=count)


def list_seller_products(db: Session, seller_id: int) -> list[ProductOut]:
    products = db.query(Product).filter(Product.seller_id == seller_id).order_by(Product.created_at.desc()).all()
    return [product_to_out(db, product) for product in products]


def list_favorites(db: Session, user_id: int) -> list[ProductOut]:
    products = db.query(Product).join(Favorite, Favorite.product_id == Product.id).filter(Favorite.user_id == user_id).all()
    return [product_to_out(db, product) for product in products]

