from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.catalog import service as catalog_service
from app.modules.catalog.schemas import ProductOut

from . import repository
from .schemas import SellerOut


def get_seller_by_id(db: Session, seller_id: int) -> SellerOut:
    seller = repository.get_approved_seller_by_id(db, seller_id)
    if seller is None:
        raise HTTPException(status_code=404, detail="Seller not found")
    products_count = repository.count_seller_products(db, seller.id)
    return SellerOut(id=seller.id, username=seller.username, products_count=products_count)


def list_seller_products(db: Session, seller_id: int) -> list[ProductOut]:
    return catalog_service.list_seller_products(db, seller_id=seller_id)
