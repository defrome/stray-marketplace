from __future__ import annotations

from pydantic import BaseModel


class SellerOut(BaseModel):
    id: int
    username: str
    products_count: int

