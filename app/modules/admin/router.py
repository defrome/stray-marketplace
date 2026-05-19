from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import require_admin
from app.db.models import User
from app.db.session import get_db
from app.modules.auth.schemas import UserOut
from app.modules.catalog import service as catalog_service
from app.modules.catalog.schemas import ProductOut

from . import service
from .schemas import AdminAnalyticsOut, AdminProductCreate

router = APIRouter(tags=["admin"])


@router.get("/admin/pending-sellers", response_model=list[UserOut])
def pending_sellers(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> list[User]:
    return service.list_pending_sellers(db)


@router.post("/admin/approve-seller/{seller_id}", response_model=UserOut)
def approve_seller_route(
    seller_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> User:
    return service.approve_seller(db, seller_id)


@router.post("/admin/products", response_model=ProductOut)
def admin_create_product(
    payload: AdminProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> ProductOut:
    product = service.create_product_for_seller(
        db,
        seller_id=payload.seller_id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        price=payload.price,
        image_url=payload.image_url,
    )
    return catalog_service.product_to_out(db, product)


@router.get("/admin/analytics", response_model=AdminAnalyticsOut)
def admin_analytics(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> AdminAnalyticsOut:
    return service.build_admin_analytics(db)

