import asyncio
from typing import Any
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage

from agent.nodes.helpers import is_rate_limit_error
from analytics.store import AnalyticsStore
from schemas.contracts import ChatResponse, UIActionType


def extract_message_text(raw_content: Any) -> str:
    """Converts raw LangChain message content (string or block list) into plain text."""
    if isinstance(raw_content, list):
        parts: list[str] = []
        for p in raw_content:
            if isinstance(p, dict) and "text" in p:
                parts.append(str(p["text"]))
            elif isinstance(p, str):
                parts.append(p)
            elif hasattr(p, "text"):
                parts.append(str(getattr(p, "text")))
        return "\n".join(parts) if parts else str(raw_content)
    return str(raw_content) if raw_content else ""


def extract_last_ai_message_text(messages: list[Any]) -> str:
    """
    Extracts the text of the latest assistant reply only.
    Never reflects HumanMessage, SystemMessage, or raw ToolMessage content as an AI reply.
    """
    for msg in reversed(messages or []):
        if isinstance(msg, AIMessage):
            if msg.content:
                return extract_message_text(msg.content)
        elif isinstance(msg, dict):
            msg_type = str(msg.get("type") or msg.get("role") or "").lower()
            if msg_type in ("human", "system", "tool", "user"):
                continue
            if msg.get("content"):
                return extract_message_text(msg.get("content"))
        elif not isinstance(msg, (HumanMessage, SystemMessage, ToolMessage)) and getattr(msg, "content", None):
            return extract_message_text(getattr(msg, "content"))
    return ""


def parse_ui_action(raw_action: Any) -> UIActionType:
    """Coerces a raw graph action string into UIActionType safely."""
    try:
        return UIActionType(raw_action)
    except ValueError:
        return UIActionType.NONE


def build_rate_limit_response(thread_id: str) -> ChatResponse:
    return ChatResponse(
        chat_message="We are currently experiencing high request volumes. Please try again shortly.",
        ui_action=UIActionType.NONE,
        ui_payload=None,
        sources=[],
        thread_id=thread_id,
        requires_confirmation=False,
    )


def record_chat_analytics(
    store_or_app: Any,
    intent: str,
    ui_action: str,
    ui_payload: dict[str, Any] | None,
    latency_ms: int,
    is_authenticated: bool,
) -> None:
    """Safely queues a zero-PII demand analytics event in the background."""
    if store_or_app is None:
        return
    store = (
        store_or_app
        if isinstance(store_or_app, AnalyticsStore)
        else getattr(getattr(store_or_app, "state", None), "analytics_store", None)
    )
    if not store:
        return

    payload = ui_payload or {}
    filters = payload.get("filters") or {}
    col = filters.get("collection")
    color = filters.get("color")
    sz = filters.get("size")
    max_p = filters.get("max_price")
    products = payload.get("products") or []

    asyncio.create_task(
        store.record_event(
            intent=intent,
            ui_action=ui_action,
            query_collection=str(col) if col else None,
            query_color=str(color) if color else None,
            query_size=int(sz) if sz is not None else None,
            query_max_price=float(max_p) if max_p is not None else None,
            result_count=len(products),
            zero_results=(len(products) == 0) if intent == "product" else False,
            budget_exceeded=bool(payload.get("budgetExceeded", False)),
            latency_ms=latency_ms,
            is_authenticated=is_authenticated,
        )
    )
