import hmac
from typing import Any, Optional
from fastapi import Header, HTTPException, Request, status

from config import settings
from api.services.lock_manager import (
    LockManager,
    get_thread_lock,
    _default_lock_manager,
)


def get_canonical_thread_id(user_id: str, session_id: str) -> str:
    """Builds a deterministic, isolated thread_id based on auth status and session."""
    clean_session = session_id.strip() or "default"
    if user_id and user_id.strip() != "guest":
        return f"member:{user_id.strip()}:{clean_session}"
    return f"guest:{clean_session}"


async def verify_internal_secret(
    x_internal_secret: Optional[str] = Header(None, alias="X-Internal-Secret")
) -> str:
    """Enforces fail-closed constant-time HMAC check on the internal secret between Express and Python."""
    expected_secret = (settings.internal_api_secret or "").strip()
    if not expected_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal API secret is not configured.",
        )
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret.strip(), expected_secret):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Invalid or missing internal security secret.",
        )
    return x_internal_secret


async def get_user_id(
    x_kixora_user_id: Optional[str] = Header("guest", alias="X-Kixora-User-Id")
) -> str:
    """Extracts Kixora user ID or defaults to 'guest'."""
    return x_kixora_user_id.strip() if x_kixora_user_id else "guest"


async def get_auth_token(
    authorization: Optional[str] = Header(None, alias="Authorization")
) -> str:
    """Extracts Bearer token forwarded by Express BFF."""
    if authorization and authorization.startswith("Bearer "):
        return authorization[7:].strip()
    return ""


async def get_agent_graph(request: Request) -> Any:
    """Retrieves compiled LangGraph instance from app.state or raises 503 if unavailable."""
    graph = getattr(request.app.state, "graph", None)
    if graph is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The AI assistant service is temporarily unavailable.",
        )
    return graph


async def get_analytics_store(request: Request) -> Any:
    """Retrieves AnalyticsStore instance from app.state."""
    return getattr(request.app.state, "analytics_store", None)


async def get_lock_manager(request: Request) -> LockManager:
    """Retrieves LockManager instance from app.state or default."""
    return getattr(request.app.state, "lock_manager", None) or _default_lock_manager
