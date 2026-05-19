from __future__ import annotations

from sqlalchemy.orm import Session

from app.db.models import Favorite


def get_favorite(db: Session, *, user_id: int, product_id: int) -> Favorite | None:
    return db.query(Favorite).filter(Favorite.user_id == user_id, Favorite.product_id == product_id).first()


def add_favorite(db: Session, *, user_id: int, product_id: int) -> Favorite:
    favorite = Favorite(user_id=user_id, product_id=product_id)
    db.add(favorite)
    db.commit()
    db.refresh(favorite)
    return favorite


def remove_favorite(db: Session, *, favorite: Favorite) -> None:
    db.delete(favorite)
    db.commit()

