from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session

from .auth import create_access_token, get_current_user, hash_password, require_admin, require_approved_seller, verify_password
from .cache import TTLCache
from .database import Base, SessionLocal, engine, get_db
from .models import Favorite, Product, Review, User
from .schemas import (
    AdminProductCreate,
    LoginRequest,
    ProductCreate,
    ProductOut,
    RegisterRequest,
    ReviewCreate,
    ReviewOut,
    SellerOut,
    TokenResponse,
    UserOut,
)

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="Marketplace")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
products_cache = TTLCache(ttl_seconds=30)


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


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                password_hash=hash_password("admin"),
                role="admin",
                seller_approved=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()


@app.get("/")
def index():
    return FileResponse(STATIC_DIR / "pages" / "index.html")


@app.get("/seller")
def seller_page():
    return FileResponse(STATIC_DIR / "pages" / "seller.html")


@app.get("/admin")
def admin_page():
    return FileResponse(STATIC_DIR / "pages" / "admin.html")


@app.post("/api/auth/register", response_model=UserOut)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    exists = db.query(User).filter(User.username == payload.username).first()
    if exists:
        raise HTTPException(status_code=400, detail="Username already exists")
    is_seller = payload.role == "seller"
    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=payload.role,
        seller_approved=not is_seller,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return TokenResponse(access_token=token)


@app.get("/api/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return current


@app.get("/api/products", response_model=list[ProductOut])
def list_products(
    q: str | None = None,
    category: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    seller_id: int | None = None,
    db: Session = Depends(get_db),
):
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
    result = [product_to_out(db, p) for p in products]
    products_cache.set(cache_key, result)
    return result


@app.get("/api/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product_to_out(db, product)


@app.post("/api/seller/products", response_model=ProductOut)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), seller: User = Depends(require_approved_seller)):
    product = Product(**payload.model_dump(), seller_id=seller.id)
    db.add(product)
    db.commit()
    db.refresh(product)
    products_cache.invalidate_prefix("products:")
    return product_to_out(db, product)


@app.get("/api/sellers/{seller_id}", response_model=SellerOut)
def get_seller(seller_id: int, db: Session = Depends(get_db)):
    seller = db.query(User).filter(User.id == seller_id, User.role == "seller", User.seller_approved.is_(True)).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    count = db.query(func.count(Product.id)).filter(Product.seller_id == seller.id).scalar() or 0
    return SellerOut(id=seller.id, username=seller.username, products_count=count)


@app.get("/api/sellers/{seller_id}/products", response_model=list[ProductOut])
def get_seller_products(seller_id: int, db: Session = Depends(get_db)):
    products = db.query(Product).filter(Product.seller_id == seller_id).order_by(Product.created_at.desc()).all()
    return [product_to_out(db, p) for p in products]


@app.post("/api/products/{product_id}/reviews", response_model=ReviewOut)
def add_review(product_id: int, payload: ReviewCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    review = Review(product_id=product_id, user_id=user.id, **payload.model_dump())
    db.add(review)
    db.commit()
    db.refresh(review)
    products_cache.invalidate_prefix("products:")
    return ReviewOut(
        id=review.id,
        rating=review.rating,
        text=review.text,
        created_at=review.created_at,
        username=user.username,
    )


@app.get("/api/products/{product_id}/reviews", response_model=list[ReviewOut])
def get_reviews(product_id: int, db: Session = Depends(get_db)):
    reviews = (
        db.query(Review)
        .join(User, User.id == Review.user_id)
        .filter(Review.product_id == product_id)
        .order_by(Review.created_at.desc())
        .all()
    )
    return [
        ReviewOut(id=r.id, rating=r.rating, text=r.text, created_at=r.created_at, username=r.user.username) for r in reviews
    ]


@app.post("/api/favorites/{product_id}")
def add_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    exists = db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.product_id == product_id).first()
    if not exists:
        db.add(Favorite(user_id=user.id, product_id=product_id))
        db.commit()
    return {"message": "Added to favorites"}


@app.delete("/api/favorites/{product_id}")
def remove_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    fav = db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.product_id == product_id).first()
    if fav:
        db.delete(fav)
        db.commit()
    return {"message": "Removed from favorites"}


@app.get("/api/favorites", response_model=list[ProductOut])
def list_favorites(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    products = db.query(Product).join(Favorite, Favorite.product_id == Product.id).filter(Favorite.user_id == user.id).all()
    return [product_to_out(db, p) for p in products]


@app.get("/api/admin/pending-sellers", response_model=list[UserOut])
def pending_sellers(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return db.query(User).filter(User.role == "seller", User.seller_approved.is_(False)).all()


@app.post("/api/admin/approve-seller/{seller_id}", response_model=UserOut)
def approve_seller(seller_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    seller = db.query(User).filter(User.id == seller_id, User.role == "seller").first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    seller.seller_approved = True
    db.commit()
    db.refresh(seller)
    return seller


@app.post("/api/admin/products", response_model=ProductOut)
def admin_create_product(payload: AdminProductCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    seller = db.query(User).filter(User.id == payload.seller_id, User.role == "seller", User.seller_approved.is_(True)).first()
    if not seller:
        raise HTTPException(status_code=400, detail="Seller must exist and be approved")
    product = Product(
        title=payload.title,
        description=payload.description,
        category=payload.category,
        price=payload.price,
        image_url=payload.image_url,
        seller_id=seller.id,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    products_cache.invalidate_prefix("products:")
    return product_to_out(db, product)
