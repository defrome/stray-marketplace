from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import ProductOut, SellerOut
from ..services.catalog_service import get_seller_out, list_seller_products

router = APIRouter(tags=["sellers"])


@router.get("/sellers/{seller_id}", response_model=SellerOut)
def get_seller(seller_id: int, db: Session = Depends(get_db)):
    seller = db.query(User).filter(User.id == seller_id, User.role == "seller", User.seller_approved.is_(True)).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    return get_seller_out(db, seller)


@router.get("/sellers/{seller_id}/products", response_model=list[ProductOut])
def get_seller_products(seller_id: int, db: Session = Depends(get_db)):
    return list_seller_products(db, seller_id)

