from typing import Any
from fastapi import APIRouter, Depends, Request

from config import settings
from api.dependencies import verify_internal_secret

router = APIRouter(tags=["Health"])


@router.get("/healthz")
async def healthz() -> dict[str, str]:
    """Unauthenticated liveness probe for Docker, Kubernetes, and Cloud healthchecks."""
    return {"status": "ok", "service": "kixora-ai-agent"}


@router.get("/internal/ai/health")
async def health_check(
    request: Request,
    _: str = Depends(verify_internal_secret),
) -> dict[str, Any]:
    """Healthcheck endpoint for Express BFF and monitoring probes."""
    has_graph = getattr(request.app.state, "graph", None) is not None
    retriever = getattr(request.app.state, "retriever", None)
    policies_count = 0
    if retriever and hasattr(retriever, "collection"):
        try:
            policies_count = retriever.collection.count()
        except Exception:
            policies_count = 0

    has_analytics = getattr(request.app.state, "analytics_store", None) is not None
    mcp_mode = "stdio" if settings.use_mcp_stdio else "inprocess"
    catalog_index = getattr(request.app.state, "catalog_index", None)
    catalog_count = catalog_index.count() if catalog_index and hasattr(catalog_index, "count") else 0

    return {
        "status": "healthy",
        "service": "kixora-ai-gateway",
        "graph_ready": has_graph,
        "policies_count": policies_count,
        "catalog_count": catalog_count,
        "analytics_ready": has_analytics,
        "mcp_mode": mcp_mode,
    }


@router.get("/internal/ai/ready")
async def readiness_check(
    request: Request,
    _: str = Depends(verify_internal_secret),
) -> dict[str, Any]:
    """Detailed readiness check for container orchestration and internal diagnostics."""
    return await health_check(request, _)
