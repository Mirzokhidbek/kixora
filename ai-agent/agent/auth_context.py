import secrets
import threading
from typing import Any
from langchain_core.runnables import RunnableConfig

_REGISTRY_LOCK = threading.Lock()
_AUTH_TOKEN_REGISTRY: dict[str, str] = {}


def register_auth_token(token: str) -> str:
    """
    Stores a user JWT/Bearer token in process memory for a single request lifecycle
    and returns an opaque 24-char reference ID so the raw token never touches checkpoints.db.
    """
    cleaned = (token or "").strip()
    if not cleaned:
        return ""
    ref_id = secrets.token_urlsafe(18)  # 24 URL-safe characters
    with _REGISTRY_LOCK:
        _AUTH_TOKEN_REGISTRY[ref_id] = cleaned
    return ref_id


def resolve_auth_token(ref: str | None) -> str | None:
    """Resolves an opaque `auth_ref` back to its in-memory Bearer token."""
    if not ref or not isinstance(ref, str):
        return None
    with _REGISTRY_LOCK:
        return _AUTH_TOKEN_REGISTRY.get(ref)


def revoke_auth_token(ref: str | None) -> None:
    """Immediately deletes an `auth_ref` entry after the request completes or fails."""
    if not ref or not isinstance(ref, str):
        return
    with _REGISTRY_LOCK:
        _AUTH_TOKEN_REGISTRY.pop(ref, None)


def extract_auth_token(config: RunnableConfig | dict[str, Any] | None) -> str:
    """
    Safely retrieves the caller's live Bearer token for authenticated MCP calls.
    Prefers ephemeral `auth_ref` resolution; falls back to `auth_token` only when
    injected directly by isolated unit tests.
    """
    cfg = (config or {}).get("configurable") or {}
    auth_ref = cfg.get("auth_ref")
    if auth_ref:
        resolved = resolve_auth_token(auth_ref)
        if resolved:
            return resolved
    raw = cfg.get("auth_token", "")
    return str(raw).strip() if raw else ""
