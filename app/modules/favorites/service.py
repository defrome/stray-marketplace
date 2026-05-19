from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.catalog import service as catalog_service
from app.modules.catalog.schemas import ProductOut

from . import repository


def add_favorite(db: Session, *, user_id: int, product_id: int) -> None:
    product = catalog_service.get_product_or_none(db, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    exists = repository.get_favorite(db, user_id=user_id, product_id=product_id)
    if exists is None:
        repository.add_favorite(db, user_id=user_id, product_id=product_id)


def remove_favorite(db: Session, *, user_id: int, product_id: int) -> None:
    favorite = repository.get_favorite(db, user_id=user_id, product_id=product_id)
    if favorite is not None:
        repository.remove_favorite(db, favorite=favorite)


def list_favorites(db: Session, *, user_id: int) -> list[ProductOut]:
    return catalog_service.list_favorites(db, user_id=user_id)

