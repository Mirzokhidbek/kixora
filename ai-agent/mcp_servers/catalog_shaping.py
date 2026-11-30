import re
from typing import Any

try:
    from schemas.contracts import ProductCardDTO, _normalize_image_path
except ImportError:
    from ..schemas.contracts import ProductCardDTO, _normalize_image_path

VALID_COLLECTIONS = {"SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"}

SORT_ORDER_ALIAS_MAP = {
    "productViews": "productViews",
    "createdAt": "createdAt",
    "productPrice": "productPrice",
    "price_asc": "productPrice",
    "price_desc": "productViews",  # Express sorts ascending on productPrice; fetch popular pool and sort desc locally
    "rating": "ratingAvg",
    "ratingAvg": "ratingAvg",
    "productLikes": "productLikes",
}

_COLLECTION_ALIASES = {
    "SNEAKER": "SNEAKERS",
    "KROSSOVKA": "SNEAKERS",
    "KROSSOVKALAR": "SNEAKERS",
    "RUN": "RUNNING",
    "YUGURISH": "RUNNING",
    "BOOT": "BOOTS",
    "ETIK": "BOOTS",
    "ETIKLAR": "BOOTS",
    "LIMITED": "LIMITED_DROP",
    "LIMITED_DROPS": "LIMITED_DROP",
    "DROPS": "LIMITED_DROP",
}


def safe_int(value: Any, default: int = 0) -> int:
    try:
        return int(value) if value is not None else default
    except (TypeError, ValueError):
        return default


def safe_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value) if value is not None else default
    except (TypeError, ValueError):
        return default


def normalize_collection(raw_collection: str | None) -> str | None:
    if not raw_collection:
        return None
    cleaned = raw_collection.strip().upper()
    if cleaned in VALID_COLLECTIONS:
        return cleaned
    return _COLLECTION_ALIASES.get(cleaned)


def sanitize_text(text: str | None) -> str:
    """Strips control chars and fenced code markers from catalog text before LLM synthesis."""
    if not text:
        return ""
    sanitized = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", text)
    return sanitized.replace("```", "'''").strip()


def sanitize_product_data(p: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(p)
    if "_id" in cleaned and "id" not in cleaned:
        cleaned["id"] = str(cleaned["_id"])
    cleaned["productName"] = sanitize_text(str(cleaned.get("productName") or ""))
    if cleaned.get("productDesc"):
        cleaned["productDesc"] = sanitize_text(str(cleaned["productDesc"]))
    if cleaned.get("productWeight"):
        cleaned["productWeight"] = sanitize_text(str(cleaned["productWeight"]))

    raw_images = cleaned.get("productImages")
    image_candidates = (
        list(raw_images)
        if isinstance(raw_images, (list, tuple))
        else ([raw_images] if isinstance(raw_images, str) else [])
    )
    if not image_candidates:
        fallback_img = cleaned.get("image_url") or cleaned.get("productImage")
        if isinstance(fallback_img, str):
            image_candidates.append(fallback_img)

    cleaned["productImages"] = [
        img
        for raw in image_candidates
        if isinstance(raw, str)
        for img in [_normalize_image_path(sanitize_text(raw))]
        if img
    ]
    return cleaned


def has_size_stock(item: dict[str, Any], size: int, norm_color: str | None = None) -> bool:
    """Checks variant stock first, then per-size stock buckets, then offered size list."""
    variants = item.get("productVariants") or []
    if variants:
        for v in variants:
            if safe_int(v.get("size"), -1) != size:
                continue
            if norm_color and norm_color.lower() not in str(v.get("color") or "").lower():
                continue
            if safe_int(v.get("stock"), 0) > 0:
                return True
        return False

    size_stock_list = item.get("productSizeStock") or []
    if size_stock_list:
        entry = next((s for s in size_stock_list if safe_int(s.get("size"), -1) == size), None)
        return bool(entry and safe_int(entry.get("count"), 0) > 0)

    available_sizes = [safe_int(s, -1) for s in (item.get("productSizes") or [])]
    return size in available_sizes


def filter_and_shape_products(
    raw_products: list[dict[str, Any]],
    *,
    query: str | None = None,
    collection: str | None = None,
    color: str | None = None,
    size: int | None = None,
    max_price: float | None = None,
    min_price: float | None = None,
    sort_by: str | None = None,
    apply_color_filter: bool = False,
    apply_collection_filter: bool = False,
    limit: int = 8,
    preserve_order: bool = True,
) -> dict[str, Any]:
    """Applies live stock, per-size/variant inventory, color, collection, and budget filtering."""
    normalized_col = normalize_collection(collection)
    norm_color = color.strip().title() if color and color.strip() else None

    in_stock_products: list[dict[str, Any]] = []
    budget_exceeded: list[dict[str, Any]] = []

    for item in raw_products:
        item = sanitize_product_data(item)
        if safe_int(item.get("productLeftCount"), 0) <= 0:
            continue

        if apply_collection_filter and normalized_col:
            if str(item.get("productCollection") or "").upper() != normalized_col:
                continue

        if apply_color_filter and norm_color:
            colors_list = [str(c).strip().lower() for c in (item.get("productColors") or [])]
            p_name = str(item.get("productName") or "").lower()
            target_c = norm_color.lower()
            if not (any(target_c in c for c in colors_list) or target_c in p_name):
                continue

        if size is not None and not has_size_stock(item, size, norm_color if apply_color_filter else None):
            continue

        price = safe_float(item.get("productPrice"), 0.0)
        dto = ProductCardDTO.model_validate(item).model_dump(by_alias=False)

        matches_budget = (max_price is None or price <= max_price) and (min_price is None or price >= min_price)
        if matches_budget:
            in_stock_products.append(dto)
        elif max_price is not None and price > max_price:
            budget_exceeded.append(dto)

    if sort_by in ("price_asc", "productPrice"):
        in_stock_products.sort(key=lambda p: safe_float(p.get("productPrice"), 0.0))
    elif sort_by == "price_desc":
        in_stock_products.sort(key=lambda p: safe_float(p.get("productPrice"), 0.0), reverse=True)
    elif sort_by in ("rating", "ratingAvg"):
        in_stock_products.sort(key=lambda p: safe_float(p.get("ratingAvg"), 0.0), reverse=True)
    elif not preserve_order and sort_by == "productViews":
        in_stock_products.sort(key=lambda p: safe_int(p.get("productViews"), 0), reverse=True)

    matched = in_stock_products[:limit]
    if not matched and budget_exceeded and sort_by not in ("price_desc", "rating", "ratingAvg"):
        budget_exceeded.sort(key=lambda p: safe_float(p.get("productPrice"), 0.0))
    budget_alternatives = budget_exceeded[:limit] if not matched else []

    return {
        "products": matched,
        "total_matched": len(matched),
        "budget_exceeded_alternatives": budget_alternatives,
        "has_over_budget_alternatives": len(budget_alternatives) > 0,
        "filters_applied": {
            "query": query,
            "collection": normalized_col,
            "color": norm_color,
            "size": size,
            "min_price": min_price,
            "max_price": max_price,
        },
    }
