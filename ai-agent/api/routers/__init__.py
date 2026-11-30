from fastapi import APIRouter
from api.routers.health import router as health_router
from api.routers.chat import router as chat_router
from api.routers.confirm import router as confirm_router
from api.routers.analytics import router as analytics_router
from api.routers.catalog import router as catalog_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(chat_router)
api_router.include_router(confirm_router)
api_router.include_router(analytics_router)
api_router.include_router(catalog_router)

__all__ = [
    "api_router",
    "health_router",
    "chat_router",
    "confirm_router",
    "analytics_router",
    "catalog_router",
]
