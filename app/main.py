from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.modules.admin.router import router as admin_router
from app.modules.auth.router import router as auth_router
from app.modules.auth.service import ensure_default_admin
from app.modules.catalog.router import router as catalog_router
from app.modules.favorites.router import router as favorites_router
from app.modules.sellers.router import router as sellers_router

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
settings = get_settings()


def build_lifespan(db_engine: Engine, session_factory: sessionmaker):
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        Base.metadata.create_all(bind=db_engine)
        db = session_factory()
        try:
            ensure_default_admin(db)
        finally:
            db.close()
        yield

    return lifespan


def create_app(*, db_engine: Engine = engine, session_factory: sessionmaker = SessionLocal) -> FastAPI:
    app = FastAPI(title=settings.app_name, lifespan=build_lifespan(db_engine, session_factory))
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

    @app.get("/")
    def index():
        return FileResponse(STATIC_DIR / "pages" / "index.html")

    @app.get("/seller")
    def seller_page():
        return RedirectResponse(url="/#seller")

    @app.get("/admin")
    def admin_page():
        return RedirectResponse(url="/#admin")

    app.include_router(auth_router, prefix=settings.api_prefix)
    app.include_router(catalog_router, prefix=settings.api_prefix)
    app.include_router(sellers_router, prefix=settings.api_prefix)
    app.include_router(favorites_router, prefix=settings.api_prefix)
    app.include_router(admin_router, prefix=settings.api_prefix)
    return app


app = create_app()
