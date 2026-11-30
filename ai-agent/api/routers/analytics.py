from typing import Any
from fastapi import APIRouter, Depends, Query, Request

from analytics.store import AnalyticsStore
from api.dependencies import verify_internal_secret

router = APIRouter(tags=["Analytics"])


@router.get(
    "/internal/ai/analytics/summary",
    dependencies=[Depends(verify_internal_secret)],
)
async def analytics_summary(
    request: Request,
    days: int = Query(default=30, ge=1, le=365),
) -> dict[str, Any]:
    """
    Returns aggregated zero-PII AI demand metrics over the last N days.
    """
    store: AnalyticsStore | None = getattr(request.app.state, "analytics_store", None)
    if not store:
        store = AnalyticsStore()
        await store.init_db()
    return await store.get_summary(days=days)
