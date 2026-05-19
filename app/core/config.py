from __future__ import annotations

import os
from functools import lru_cache

from pydantic import BaseModel, Field


DEFAULT_CORS_ORIGINS: list[str] = [
    "http://localhost:3000",
    "http://localhost:4321",
    "http://localhost:4322",
    "http://localhost:5173",
    "http://localhost:8000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:4321",
    "http://127.0.0.1:4322",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:8000",
]


class Settings(BaseModel):
    app_name: str = "Marketplace"
    api_prefix: str = "/api"
    database_url: str = "sqlite:///./marketplace.db"
    jwt_secret_key: str = "super-secret-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=60 * 24, gt=0)
    cors_origins: list[str] = Field(default_factory=lambda: DEFAULT_CORS_ORIGINS.copy())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    cors_from_env = os.getenv("CORS_ORIGINS")
    cors_origins = (
        [origin.strip() for origin in cors_from_env.split(",") if origin.strip()]
        if cors_from_env
        else DEFAULT_CORS_ORIGINS
    )
    return Settings(
        app_name=os.getenv("APP_NAME", "Marketplace"),
        api_prefix=os.getenv("API_PREFIX", "/api"),
        database_url=os.getenv("DATABASE_URL", "sqlite:///./marketplace.db"),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", "super-secret-key-change-in-production"),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
        access_token_expire_minutes=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24))),
        cors_origins=cors_origins,
    )

