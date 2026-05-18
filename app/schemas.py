from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=4, max_length=100)
    role: str = Field(pattern="^(user|seller)$")


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    username: str
    role: str
    seller_approved: bool

    class Config:
        from_attributes = True


class ProductCreate(BaseModel):
    title: str
    description: str
    category: str
    price: float
    image_url: Optional[str] = None


class AdminProductCreate(ProductCreate):
    seller_id: int


class ProductOut(BaseModel):
    id: int
    title: str
    description: str
    category: str
    price: float
    image_url: Optional[str]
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


class SellerOut(BaseModel):
    id: int
    username: str
    products_count: int

