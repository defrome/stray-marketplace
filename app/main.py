from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

from .database import Base, SessionLocal, engine
from .routes.admin import router as admin_router
from .routes.auth import router as auth_router
from .routes.favorites import router as favorites_router
from .routes.products import router as products_router
from .routes.sellers import router as sellers_router
from .services.auth_service import ensure_default_admin

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"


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
    app = FastAPI(title="Marketplace", lifespan=build_lifespan(db_engine, session_factory))
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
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
        ],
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

    app.include_router(auth_router, prefix="/api")
    app.include_router(products_router, prefix="/api")
    app.include_router(sellers_router, prefix="/api")
    app.include_router(favorites_router, prefix="/api")
    app.include_router(admin_router, prefix="/api")
    return app


app = create_app()
