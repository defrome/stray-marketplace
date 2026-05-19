from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=5000)
    category: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    image_url: str | None = Field(default=None, max_length=500)


class ProductOut(BaseModel):
    id: int
    title: str
    description: str
    category: str
    price: float
    image_url: str | None
    created_at: datetime
    seller_id: int
    seller_name: str
    avg_rating: float
    reviews_count: int


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=2, max_length=1000)


class ReviewOut(BaseModel):
    id: int
    rating: int
    text: str
    created_at: datetime
    username: str

