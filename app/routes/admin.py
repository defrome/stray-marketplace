from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..database import get_db
from ..models import User
from ..schemas import AdminAnalyticsOut, AdminProductCreate, ProductOut, UserOut
from ..services.admin_service import approve_seller, get_approved_seller, list_pending_sellers
from ..services.analytics_service import build_admin_analytics
from ..services.catalog_service import create_product, product_to_out

router = APIRouter(tags=["admin"])


@router.get("/admin/pending-sellers", response_model=list[UserOut])
def pending_sellers(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return list_pending_sellers(db)


@router.post("/admin/approve-seller/{seller_id}", response_model=UserOut)
def approve_seller_route(seller_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return approve_seller(db, seller_id)


@router.post("/admin/products", response_model=ProductOut)
def admin_create_product(
    payload: AdminProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    seller = get_approved_seller(db, payload.seller_id)
    product = create_product(
        db,
        seller_id=seller.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        price=payload.price,
        image_url=payload.image_url,
    )
    return product_to_out(db, product)


@router.get("/admin/analytics", response_model=AdminAnalyticsOut)
def admin_analytics(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return build_admin_analytics(db)

