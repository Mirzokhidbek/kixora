import httpx

try:
    from config import settings
except ImportError:
    from ..config import settings

_pooled_client: httpx.AsyncClient | None = None


def get_shared_client() -> httpx.AsyncClient:
    """Process-wide async HTTP client pool with keep-alive connection reuse."""
    global _pooled_client
    if _pooled_client is None or _pooled_client.is_closed:
        _pooled_client = httpx.AsyncClient(
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
            timeout=10.0,
        )
    return _pooled_client


def normalize_api_base(api_url: str | None = None) -> str:
    return (api_url or settings.kixora_api_url).rstrip("/")


def sanitize_upstream_error(exc: Exception, fallback_message: str) -> str:
    """Returns a user-safe upstream message without leaking internal URLs or headers."""
    if isinstance(exc, httpx.HTTPStatusError) and exc.response is not None:
        try:
            body = exc.response.json()
            if isinstance(body, dict) and isinstance(body.get("message"), str) and body["message"].strip():
                return body["message"].strip()
        except Exception:
            pass
        return f"{fallback_message} (status {exc.response.status_code})."
    return fallback_message
