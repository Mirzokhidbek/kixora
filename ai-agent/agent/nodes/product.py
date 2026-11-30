import asyncio
from typing import Any
from langchain_core.messages import SystemMessage
from langchain_core.runnables import RunnableConfig
from agent.prompts import ProductSearchQuery
from agent.state import AgentState
from mcp_servers.catalog_server import filter_and_shape_products
from schemas.contracts import UIActionType
from .helpers import extract_structured

_ORDINAL_MAP = {
    "first": 0, "1st": 0, "1": 0, "one": 0,
    "second": 1, "2nd": 1, "2": 1, "two": 1,
    "third": 2, "3rd": 2, "3": 2, "three": 2,
}


async def _hydrate_batch_raw(mcp: Any, candidate_ids: list[str]) -> list[dict[str, Any]]:
    if not candidate_ids:
        return []
    if hasattr(mcp, "get_products_batch"):
        batch_res = await mcp.get_products_batch(candidate_ids)
        return batch_res.get("products", []) if isinstance(batch_res, dict) else []

    details = await asyncio.gather(
        *[mcp.get_product_detail(pid) for pid in candidate_ids],
        return_exceptions=True,
    )
    return [d["product"] for d in details if isinstance(d, dict) and "product" in d]


async def _semantic_search_and_hydrate(
    catalog_index: Any,
    mcp: Any,
    semantic_query: str,
    query_data: ProductSearchQuery,
    *,
    relax_collection_fallback: bool = False,
) -> dict[str, Any] | None:
    if catalog_index is None or not semantic_query.strip():
        return None

    candidate_ids = await catalog_index.asearch(semantic_query, limit=12, collection=query_data.collection)
    if not candidate_ids and relax_collection_fallback and query_data.collection:
        candidate_ids = await catalog_index.asearch(semantic_query, limit=12, collection=None)
    if not candidate_ids:
        return None

    raw_products = await _hydrate_batch_raw(mcp, candidate_ids)
    if not raw_products:
        return None

    return filter_and_shape_products(
        raw_products,
        query=query_data.query or semantic_query,
        collection=query_data.collection,
        color=query_data.color,
        size=query_data.size,
        max_price=query_data.max_price,
        min_price=query_data.min_price,
        sort_by=query_data.sort_by,
        apply_color_filter=bool(query_data.color),
        apply_collection_filter=False,
        limit=8,
        preserve_order=True,
    )


async def _handle_compare_mode(state: AgentState, mcp: Any, query_data: ProductSearchQuery) -> dict[str, Any]:
    compare_items: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    last_products = state.get("last_shown_products") or []

    pids_to_fetch = [pid for pid in (query_data.compare_product_ids or []) if pid and pid not in seen_ids]
    if pids_to_fetch:
        results = await asyncio.gather(*[mcp.get_product_detail(pid) for pid in pids_to_fetch], return_exceptions=True)
        for pid, detail in zip(pids_to_fetch, results):
            if isinstance(detail, dict) and "product" in detail:
                compare_items.append(detail["product"])
                seen_ids.add(pid)

    for q in (query_data.compare_queries or []):
        q_clean = q.strip().lower()
        matched_prod = None
        if q_clean in _ORDINAL_MAP:
            idx = _ORDINAL_MAP[q_clean]
            if idx < len(last_products):
                matched_prod = last_products[idx]
        else:
            for lp in last_products:
                p_name = str(lp.get("productName", "")).lower()
                if q_clean in p_name or any(w in p_name for w in q_clean.split() if len(w) > 3):
                    matched_prod = lp
                    break
        if not matched_prod:
            s_res = await mcp.search_products(query=q, limit=1)
            if s_res.get("products"):
                matched_prod = s_res["products"][0]
        if matched_prod:
            m_id = matched_prod.get("id") or matched_prod.get("_id")
            if m_id and m_id not in seen_ids:
                detail = await mcp.get_product_detail(m_id)
                compare_items.append(detail.get("product", matched_prod) if isinstance(detail, dict) else matched_prod)
                seen_ids.add(m_id)

    if len(compare_items) < 2 and last_products:
        needed = 3 - len(compare_items)
        candidates = []
        for lp in last_products:
            lp_id = lp.get("id") or lp.get("_id")
            if lp_id and lp_id not in seen_ids:
                candidates.append((lp_id, lp))
                seen_ids.add(lp_id)
            if len(candidates) >= needed:
                break
        if candidates:
            details = await asyncio.gather(*[mcp.get_product_detail(cid) for cid, _ in candidates], return_exceptions=True)
            for (_cid, fallback_lp), detail in zip(candidates, details):
                compare_items.append(detail.get("product", fallback_lp) if isinstance(detail, dict) else fallback_lp)

    compare_items = compare_items[:3]
    if len(compare_items) < 2:
        return {
            "ui_action": UIActionType.NONE.value,
            "ui_payload": None,
            "direct_response": (
                "Please specify at least two footwear models or search for shoes first "
                "so I can compare them side-by-side for you."
            ),
        }

    return {
        "ui_action": UIActionType.COMPARE_PRODUCTS.value,
        "ui_payload": {"title": "Side-by-Side Product Comparison", "products": compare_items},
        "facts": {"type": "product_comparison", "products": compare_items},
        "last_shown_products": compare_items,
    }


async def _mcp_search(mcp: Any, q: ProductSearchQuery) -> dict[str, Any]:
    return await mcp.search_products(
        query=q.query,
        collection=q.collection,
        color=q.color,
        size=q.size,
        max_price=q.max_price,
        min_price=q.min_price,
        sort_by=q.sort_by,
        limit=8,
    )


async def product_node(
    state: AgentState,
    config: RunnableConfig,
    llm: Any,
    mcp: Any,
    catalog_index: Any = None,
) -> dict[str, Any]:
    """Handles footwear catalog searches, detail lookup, and side-by-side comparison."""
    history = state.get("messages", [])
    query_data: ProductSearchQuery | None = None

    turn_plan = state.get("turn_plan")
    if turn_plan and turn_plan.get("product_query"):
        try:
            query_data = ProductSearchQuery(**turn_plan["product_query"])
        except Exception:
            query_data = None

    if query_data is None:
        messages = [
            SystemMessage(
                content=(
                    "Extract footwear search parameters from the user's inquiry:\n"
                    "- Map budget to max_price, EU shoe size (38-45) to size, colors to English Title Case, "
                    "and categories to SNEAKERS, RUNNING, BOOTS, CASUAL, or LIMITED_DROP."
                )
            ),
            *history[-3:],
        ]
        query_data = await extract_structured(llm, ProductSearchQuery, messages)

    if query_data.action_mode == "detail" and query_data.target_product_id:
        detail = await mcp.get_product_detail(query_data.target_product_id)
        if "product" in detail:
            prod = detail["product"]
            return {
                "ui_action": UIActionType.OPEN_PRODUCT_DETAIL.value,
                "ui_payload": {"product": prod},
                "facts": {"type": "product_detail", "product": prod},
                "last_shown_products": [prod],
            }

    if query_data.action_mode == "compare":
        return await _handle_compare_mode(state, mcp, query_data)

    visual_description = getattr(query_data, "visual_description", None)
    style_keywords = getattr(query_data, "style_keywords", None) or []
    showcase_title = getattr(query_data, "showcase_title", None)

    search_result: dict[str, Any] | None = None
    if visual_description:
        visual_parts = [visual_description, " ".join(style_keywords[:5]), query_data.query or ""]
        visual_query = " ".join(part.strip() for part in visual_parts if part and part.strip())
        search_result = await _semantic_search_and_hydrate(
            catalog_index, mcp, visual_query, query_data, relax_collection_fallback=True
        )
        if (
            search_result is not None
            and not search_result.get("products")
            and not search_result.get("has_over_budget_alternatives")
            and query_data.color
            and getattr(query_data, "color_from_vision", False)
        ):
            relaxed_q = query_data.model_copy(update={"color": None})
            search_result = await _semantic_search_and_hydrate(
                catalog_index, mcp, visual_query, relaxed_q, relax_collection_fallback=True
            )
        if not search_result or (
            not search_result.get("products") and not search_result.get("has_over_budget_alternatives")
        ):
            search_result = await _mcp_search(mcp, query_data)
    else:
        search_result = await _mcp_search(mcp, query_data)
        if (
            catalog_index is not None
            and query_data.query
            and not search_result.get("error")
            and not search_result.get("has_over_budget_alternatives")
            and (not search_result.get("products") or search_result.get("used_broad_fallback", False))
        ):
            semantic_result = await _semantic_search_and_hydrate(
                catalog_index, mcp, query_data.query, query_data, relax_collection_fallback=False
            )
            if semantic_result and (
                semantic_result.get("products") or semantic_result.get("has_over_budget_alternatives")
            ):
                search_result = semantic_result

    if search_result.get("error") == "FETCH_FAILED" and not search_result.get("products"):
        return {
            "ui_action": UIActionType.NONE.value,
            "ui_payload": None,
            "direct_response": "I'm temporarily unable to reach the Kixora catalog right now. Please try again in a moment.",
        }

    products = search_result.get("products", [])
    is_budget_exceeded = search_result.get("has_over_budget_alternatives", False)
    display_products = products or search_result.get("budget_exceeded_alternatives", [])

    title = showcase_title or "Recommended Footwear"
    if is_budget_exceeded:
        title = f"{showcase_title} (Above Budget)" if showcase_title else "Recommended Alternatives (Above Budget)"
    elif not display_products:
        title = "No Matching Footwear Found"

    return {
        "ui_action": UIActionType.SHOW_PRODUCTS.value if display_products else UIActionType.NONE.value,
        "ui_payload": {
            "title": title,
            "products": display_products,
            "filters": search_result.get("filters_applied"),
            "budgetExceeded": is_budget_exceeded,
        },
        "facts": {
            "type": "product_search",
            "products": display_products,
            "has_over_budget_alternatives": is_budget_exceeded,
            "filters": search_result.get("filters_applied"),
        },
        "last_shown_products": display_products,
    }
