from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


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
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    seller_approved: bool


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


class AnalyticsCategoryOut(BaseModel):
    category: str
    products_count: int


class AdminAnalyticsOut(BaseModel):
    total_users: int
    total_sellers: int
    approved_sellers: int
    pending_sellers: int
    total_products: int
    total_reviews: int
    total_favorites: int
    average_product_price: float
    top_categories: list[AnalyticsCategoryOut]
