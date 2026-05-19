from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.catalog.schemas import ProductOut

from . import service
from .schemas import SellerOut

router = APIRouter(tags=["sellers"])


@router.get("/sellers/{seller_id}", response_model=SellerOut)
def get_seller(seller_id: int, db: Session = Depends(get_db)) -> SellerOut:
    return service.get_seller_by_id(db, seller_id)


@router.get("/sellers/{seller_id}/products", response_model=list[ProductOut])
def get_seller_products(seller_id: int, db: Session = Depends(get_db)) -> list[ProductOut]:
    return service.list_seller_products(db, seller_id)

