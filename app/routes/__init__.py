from .admin import router as admin_router
from .auth import router as auth_router
from .favorites import router as favorites_router
from .products import router as products_router
from .sellers import router as sellers_router

__all__ = [
    "admin_router",
    "auth_router",
    "favorites_router",
    "products_router",
    "sellers_router",
]

