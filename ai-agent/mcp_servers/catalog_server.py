import os
from typing import Any
import httpx
from mcp.server.fastmcp import FastMCP

try:
    from schemas.contracts import ProductCardDTO
    from mcp_servers.catalog_shaping import (
        SORT_ORDER_ALIAS_MAP,
        VALID_COLLECTIONS,
        filter_and_shape_products,
        normalize_collection,
        safe_int,
        sanitize_product_data,
        sanitize_text,
    )
    from mcp_servers.http_pool import get_shared_client, normalize_api_base, sanitize_upstream_error
except ImportError:
    from ..schemas.contracts import ProductCardDTO
    from .catalog_shaping import (
        SORT_ORDER_ALIAS_MAP,
        VALID_COLLECTIONS,
        filter_and_shape_products,
        normalize_collection,
        safe_int,
        sanitize_product_data,
        sanitize_text,
    )
    from .http_pool import get_shared_client, normalize_api_base, sanitize_upstream_error

mcp = FastMCP("kixora-catalog")

__all__ = [
    "MOCK_CATALOG_DATA",
    "VALID_COLLECTIONS",
    "check_size_availability",
    "check_size_availability_service",
    "filter_and_shape_products",
    "get_product_detail",
    "get_product_detail_service",
    "get_products_batch",
    "get_products_batch_service",
    "get_shared_client",
    "mcp",
    "normalize_collection",
    "sanitize_product_data",
    "sanitize_text",
    "search_products",
    "search_products_service",
]

MOCK_CATALOG_DATA = [
    {
        "_id": "stdio_shoe_1",
        "productName": "Subprocess Runner",
        "productPrice": 110.0,
        "productCollection": "RUNNING",
        "productLeftCount": 6,
        "productSizes": [41, 42],
        "productSizeStock": [
            {"size": 41, "count": 2},
            {"size": 42, "count": 4},
        ],
        "productImages": ["/img/kixora/running.jpg"],
    }
]


async def search_products_service(
    query: str | None = None,
    collection: str | None = None,
    color: str | None = None,
    size: int | None = None,
    max_price: float | None = None,
    min_price: float | None = None,
    sort_by: str = "productViews",
    limit: int = 8,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    base_url = normalize_api_base(api_url)
    normalized_col = normalize_collection(collection)
    if color:
        color = color.strip().title()

    express_order = SORT_ORDER_ALIAS_MAP.get(sort_by or "productViews", "productViews")
    fetch_limit = max(limit * 4, 50) if sort_by == "price_desc" else max(limit * 2, 20)
    params: dict[str, Any] = {
        "order": express_order,
        "page": 1,
        "limit": min(fetch_limit, 50),
    }
    if query:
        params["search"] = query
    if normalized_col:
        params["productCollection"] = normalized_col
    if color:
        params["color"] = color
    if size is not None:
        params["size"] = size
    if min_price is not None:
        params["minPrice"] = min_price

    used_broad_fallback = False

    if os.environ.get("MOCK_CATALOG") == "1":
        raw_products = list(MOCK_CATALOG_DATA)
        if query:
            filtered = [p for p in raw_products if query.lower() in p.get("productName", "").lower()]
            if not filtered and (normalized_col or color or size is not None or max_price is not None):
                filtered = raw_products
                used_broad_fallback = True
            raw_products = filtered
        if normalized_col:
            raw_products = [p for p in raw_products if p.get("productCollection") == normalized_col]
        if color:
            raw_products = [p for p in raw_products if any(color.lower() in c.lower() for c in p.get("productColors", []))]
    else:
        http_client = client or get_shared_client()
        try:
            response = await http_client.get(f"{base_url}/product/all", params=params)
            response.raise_for_status()
            raw_products = response.json()

            if not raw_products and params.get("search"):
                if params.get("productCollection"):
                    fallback_params = dict(params)
                    del fallback_params["productCollection"]
                    fallback_resp = await http_client.get(f"{base_url}/product/all", params=fallback_params)
                    if fallback_resp.status_code == 200 and fallback_resp.json():
                        raw_products = fallback_resp.json()

                if not raw_products:
                    fallback_params2 = dict(params)
                    del fallback_params2["search"]
                    fallback_resp2 = await http_client.get(f"{base_url}/product/all", params=fallback_params2)
                    if fallback_resp2.status_code == 200 and fallback_resp2.json():
                        raw_products = fallback_resp2.json()
                        used_broad_fallback = True
        except Exception as exc:
            return {
                "error": "FETCH_FAILED",
                "message": sanitize_upstream_error(exc, "Unable to fetch Kixora catalog at this time."),
                "products": [],
                "budget_exceeded_alternatives": [],
            }

    result = filter_and_shape_products(
        raw_products,
        query=query,
        collection=normalized_col,
        color=color,
        size=size,
        max_price=max_price,
        min_price=min_price,
        sort_by=sort_by,
        limit=limit,
        preserve_order=(sort_by not in ("price_asc", "price_desc", "productPrice", "rating", "ratingAvg")),
    )
    result["used_broad_fallback"] = used_broad_fallback
    return result


async def get_products_batch_service(
    product_ids: list[str],
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """Hydrates verified live product documents from Express preserving input order."""
    unique_ids: list[str] = []
    seen: set[str] = set()
    for pid in product_ids or []:
        cleaned_pid = str(pid or "").strip()
        if cleaned_pid and cleaned_pid not in seen:
            seen.add(cleaned_pid)
            unique_ids.append(cleaned_pid)
        if len(unique_ids) >= 50:
            break

    if not unique_ids:
        return {"products": []}

    if os.environ.get("MOCK_CATALOG") == "1":
        id_set = set(unique_ids)
        by_id = {
            str(p.get("_id") or p.get("id")): sanitize_product_data(p)
            for p in MOCK_CATALOG_DATA
            if str(p.get("_id") or p.get("id")) in id_set
        }
        return {"products": [by_id[pid] for pid in unique_ids if pid in by_id]}

    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        response = await http_client.get(
            f"{base_url}/product/batch",
            params={"ids": ",".join(unique_ids)},
        )
        response.raise_for_status()
        data = response.json()
        raw_items = data if isinstance(data, list) else []
        by_id = {
            str(item.get("_id") or item.get("id")): sanitize_product_data(item)
            for item in raw_items
            if isinstance(item, dict) and (item.get("_id") or item.get("id"))
        }
        return {"products": [by_id[pid] for pid in unique_ids if pid in by_id]}
    except Exception as exc:
        return {
            "error": "BATCH_FETCH_FAILED",
            "message": sanitize_upstream_error(exc, "Unable to verify catalog items right now."),
            "products": [],
        }


async def get_product_detail_service(
    product_id: str,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    if os.environ.get("MOCK_CATALOG") == "1":
        matching = next((p for p in MOCK_CATALOG_DATA if str(p.get("_id")) == product_id), None)
        if matching:
            sanitized = sanitize_product_data(matching)
            dto = ProductCardDTO.model_validate(sanitized).model_dump(by_alias=False)
            return {"product": dto}
        return {"error": "PRODUCT_NOT_FOUND", "message": "Product not found."}

    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        response = await http_client.get(f"{base_url}/product/{product_id}")
        response.raise_for_status()
        sanitized = sanitize_product_data(response.json())
        dto = ProductCardDTO.model_validate(sanitized).model_dump(by_alias=False)
        return {"product": dto}
    except Exception as exc:
        return {
            "error": "PRODUCT_NOT_FOUND",
            "message": sanitize_upstream_error(exc, "Product not found or unavailable."),
        }


async def check_size_availability_service(
    product_id: str,
    size: int,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    detail = await get_product_detail_service(product_id, api_url=api_url, client=client)
    if "error" in detail:
        return detail

    product = detail["product"]
    size_stocks: list[dict[str, Any]] = product.get("productSizeStock") or []
    available_sizes: list[int] = []
    remaining_count = 0
    is_available = False

    if size_stocks:
        for entry in size_stocks:
            s_val = safe_int(entry.get("size"), 0)
            count = safe_int(entry.get("count"), 0)
            if count > 0:
                available_sizes.append(s_val)
            if s_val == size:
                remaining_count = count
                is_available = count > 0
    else:
        sizes_list = [safe_int(s, 0) for s in (product.get("productSizes") or [])]
        total_left = safe_int(product.get("productLeftCount"), 0)
        available_sizes = sizes_list if total_left > 0 else []
        is_available = size in available_sizes and total_left > 0
        remaining_count = total_left if is_available else 0

    return {
        "product_id": product_id,
        "product_name": product.get("productName", ""),
        "requested_size": size,
        "is_available": is_available,
        "remaining_count": remaining_count,
        "available_alternative_sizes": sorted(available_sizes),
    }


@mcp.tool()
async def search_products(
    query: str | None = None,
    collection: str | None = None,
    color: str | None = None,
    size: int | None = None,
    max_price: float | None = None,
    min_price: float | None = None,
    sort_by: str = "productViews",
    limit: int = 8,
) -> dict:
    """Search footwear in Kixora catalog with collection, color, size, and price filtering."""
    return await search_products_service(
        query=query,
        collection=collection,
        color=color,
        size=size,
        max_price=max_price,
        min_price=min_price,
        sort_by=sort_by,
        limit=limit,
    )


@mcp.tool()
async def get_product_detail(product_id: str) -> dict:
    """Retrieve full details of a single footwear product by ID."""
    return await get_product_detail_service(product_id=product_id)


@mcp.tool()
async def get_products_batch(product_ids: list[str]) -> dict:
    """Hydrate live verified footwear documents in bulk by product IDs, preserving order."""
    return await get_products_batch_service(product_ids=product_ids)


@mcp.tool()
async def check_size_availability(product_id: str, size: int) -> dict:
    """Check remaining stock for a specific EU shoe size and list available alternative sizes."""
    return await check_size_availability_service(product_id=product_id, size=size)


if __name__ == "__main__":
    mcp.run()
