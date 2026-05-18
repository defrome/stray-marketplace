from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Favorite, User
from ..schemas import ProductOut
from ..services.catalog_service import get_product_by_id, list_favorites

router = APIRouter(tags=["favorites"])


@router.post("/favorites/{product_id}")
def add_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = get_product_by_id(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    exists = db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.product_id == product_id).first()
    if not exists:
        db.add(Favorite(user_id=user.id, product_id=product_id))
        db.commit()
    return {"message": "Added to favorites"}


@router.delete("/favorites/{product_id}")
def remove_favorite(product_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    favorite = db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.product_id == product_id).first()
    if favorite:
        db.delete(favorite)
        db.commit()
    return {"message": "Removed from favorites"}


@router.get("/favorites", response_model=list[ProductOut])
def get_favorites(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return list_favorites(db, user.id)

