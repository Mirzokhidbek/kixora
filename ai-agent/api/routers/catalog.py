import logging
from typing import Any
from fastapi import APIRouter, Body, Depends, HTTPException, Path, Request, status

from api.dependencies import verify_internal_secret
from rag.catalog_index import CatalogSemanticIndex

logger = logging.getLogger("kixora-ai-gateway.catalog")
router = APIRouter(tags=["Catalog"])


def _get_catalog_index(request: Request) -> CatalogSemanticIndex:
    catalog_index: CatalogSemanticIndex | None = getattr(request.app.state, "catalog_index", None)
    if catalog_index is None:
        catalog_index = CatalogSemanticIndex()
        request.app.state.catalog_index = catalog_index
    return catalog_index


@router.post(
    "/internal/ai/catalog/reindex",
    dependencies=[Depends(verify_internal_secret)],
)
async def reindex_catalog(request: Request) -> dict[str, Any]:
    """
    Fetches active catalog items from Express and refreshes the `kixora_catalog` Chroma index.
    """
    catalog_index = _get_catalog_index(request)

    try:
        catalog_index.clear_cache()
        indexed = await catalog_index.sync_from_express()
    except Exception as exc:
        logger.warning(f"Catalog reindex failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Failed to reindex catalog from the store service.",
        ) from exc

    return {
        "status": "ok",
        "collection": catalog_index.collection_name,
        "indexed_count": indexed,
        "total_count": catalog_index.count(),
    }


@router.post(
    "/internal/ai/catalog/upsert",
    dependencies=[Depends(verify_internal_secret)],
)
async def upsert_catalog_product(
    request: Request,
    product: dict[str, Any] = Body(...),
) -> dict[str, Any]:
    """
    Embeds/updates a single active product into `kixora_catalog` (or deletes it if not PROCESS)
    and evicts stale TTL query caches immediately.
    """
    pid = str(product.get("_id") or product.get("id") or "").strip()
    if not pid or len(pid) > 128:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Product payload must include a valid '_id' or 'id'.",
        )

    catalog_index = _get_catalog_index(request)
    try:
        action = await catalog_index.aupsert_product(product)
    except Exception as exc:
        logger.warning(f"Catalog upsert failed for {pid}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Failed to sync product to catalog search index.",
        ) from exc

    return {
        "status": "ok",
        "action": action,
        "product_id": pid,
        "catalog_count": catalog_index.count(),
    }


@router.delete(
    "/internal/ai/catalog/{product_id}",
    dependencies=[Depends(verify_internal_secret)],
)
async def delete_catalog_product(
    request: Request,
    product_id: str = Path(..., min_length=1, max_length=128),
) -> dict[str, Any]:
    """
    Removes a paused or deleted product from `kixora_catalog` and clears the TTL cache.
    """
    catalog_index = _get_catalog_index(request)
    await catalog_index.adelete_product(product_id)

    return {
        "status": "ok",
        "action": "deleted",
        "product_id": product_id,
        "catalog_count": catalog_index.count(),
    }
