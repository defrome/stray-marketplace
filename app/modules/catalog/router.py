from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_approved_seller
from app.db.models import User
from app.db.session import get_db

from . import service
from .schemas import ProductCreate, ProductOut, ReviewCreate, ReviewOut

router = APIRouter(tags=["products"])


@router.get("/products", response_model=list[ProductOut])
def get_products(
    q: str | None = None,
    category: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    seller_id: int | None = None,
    db: Session = Depends(get_db),
) -> list[ProductOut]:
    return service.list_products(
        db,
        q=q,
        category=category,
        min_price=min_price,
        max_price=max_price,
        seller_id=seller_id,
    )


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)) -> ProductOut:
    product = service.get_product_or_none(db, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return service.product_to_out(db, product)


@router.post("/seller/products", response_model=ProductOut)
def create_seller_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    seller: User = Depends(require_approved_seller),
) -> ProductOut:
    product = service.create_product(
        db,
        seller_id=seller.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        price=payload.price,
        image_url=payload.image_url,
    )
    return service.product_to_out(db, product)


@router.post("/products/{product_id}/reviews", response_model=ReviewOut)
def add_review(
    product_id: int,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ReviewOut:
    product = service.get_product_or_none(db, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    review = service.create_review(
        db,
        product_id=product_id,
        user_id=user.id,
        rating=payload.rating,
        text=payload.text,
    )
    return ReviewOut(
        id=review.id,
        rating=review.rating,
        text=review.text,
        created_at=review.created_at,
        username=user.username,
    )


@router.get("/products/{product_id}/reviews", response_model=list[ReviewOut])
def get_product_reviews(product_id: int, db: Session = Depends(get_db)) -> list[ReviewOut]:
    return service.list_reviews(db, product_id=product_id)

