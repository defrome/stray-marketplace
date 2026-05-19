from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.models import User
from app.db.session import get_db
from app.modules.catalog.schemas import ProductOut

from . import service

router = APIRouter(tags=["favorites"])


@router.post("/favorites/{product_id}")
def add_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict[str, str]:
    service.add_favorite(db, user_id=user.id, product_id=product_id)
    return {"message": "Added to favorites"}


@router.delete("/favorites/{product_id}")
def remove_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict[str, str]:
    service.remove_favorite(db, user_id=user.id, product_id=product_id)
    return {"message": "Removed from favorites"}


@router.get("/favorites", response_model=list[ProductOut])
def get_favorites(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[ProductOut]:
    return service.list_favorites(db, user_id=user.id)

