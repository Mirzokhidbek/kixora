from contextlib import contextmanager
from typing import Any, Iterator
import uuid
from langchain_core.messages import HumanMessage, SystemMessage
from agent.prompts import RouterDecision, VisualFootwearAnalysis
from .helpers import extract_structured


NON_FOOTWEAR_RESPONSE = (
    "It looks like that image isn't footwear. Upload a photo of sneakers, "
    "running shoes, boots, or casual shoes and I'll find the closest matches in Kixora's catalog!"
)

# Process-local ephemeral image buffer so multi-megabyte base64 payloads NEVER
# enter LangGraph AgentState or AsyncSqliteSaver checkpoints.db metadata.
_TRANSIENT_IMAGE_STORE: dict[str, tuple[str, str]] = {}


def register_transient_image(image_base64: str, image_mime_type: str) -> str:
    """Stores an uploaded image transiently in memory and returns a short opaque reference ID."""
    ref_id = f"vis_{uuid.uuid4().hex[:16]}"
    _TRANSIENT_IMAGE_STORE[ref_id] = (image_base64, image_mime_type)
    return ref_id


def consume_transient_image(ref_id: str | None) -> tuple[str, str] | None:
    """Retrieves and removes the image payload from memory after consumption."""
    if not ref_id:
        return None
    return _TRANSIENT_IMAGE_STORE.pop(ref_id, None)


def clear_transient_image(ref_id: str | None) -> None:
    """Safely discards any unconsumed image payload on error or cancellation."""
    if ref_id:
        _TRANSIENT_IMAGE_STORE.pop(ref_id, None)


@contextmanager
def transient_image_scope(image_base64: str | None, image_mime_type: str | None) -> Iterator[str | None]:
    """Context manager registering an image for a single turn and guaranteeing cleanup."""
    if not image_base64 or not image_mime_type:
        yield None
        return
    ref_id = register_transient_image(image_base64, image_mime_type)
    try:
        yield ref_id
    finally:
        clear_transient_image(ref_id)


async def analyze_footwear_image(
    image_base64: str,
    image_mime_type: str,
    user_text: str,
    llm: Any,
) -> VisualFootwearAnalysis:
    """
    Runs Gemini Vision (structured output) on an ephemeral multimodal HumanMessage.
    Raw image bytes NEVER leave this call or enter AgentState/checkpoints.
    """
    prompt_parts = [
        "Analyze the uploaded image for KIXORA Luxury Footwear catalog matching.",
        "Determine if the image primarily depicts footwear (`is_footwear`).",
        "If footwear, classify the closest catalog collection (SNEAKERS, RUNNING, BOOTS, CASUAL, or LIMITED_DROP), "
        "primary colorway in English Title Case, 3-5 style/material keywords, and a concise English description of the silhouette, upper material, sole/midsole style, and overall vibe.",
    ]
    cleaned_text = (user_text or "").strip()
    if cleaned_text:
        prompt_parts.append(f"Customer note: {cleaned_text}")

    messages = [
        SystemMessage(content="You are an expert luxury footwear merchandiser for KIXORA."),
        HumanMessage(
            content=[
                {"type": "text", "text": "\n".join(prompt_parts)},
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{image_mime_type};base64,{image_base64}"},
                },
            ]
        ),
    ]
    return await extract_structured(llm, VisualFootwearAnalysis, messages)


def build_visual_router_result(
    analysis: VisualFootwearAnalysis,
    text_decision: RouterDecision | None = None,
) -> dict[str, Any]:
    """Converts VisualFootwearAnalysis (+ optional text constraints) into router output."""
    if not analysis or not analysis.is_footwear:
        return {
            "intent": "chitchat",
            "turn_plan": None,
            "direct_response": NON_FOOTWEAR_RESPONSE,
        }

    text_plan = text_decision.to_turn_plan() if (text_decision and hasattr(text_decision, "to_turn_plan")) else {}
    pq_from_text: dict[str, Any] = (text_plan.get("product_query") or {}) if isinstance(text_plan, dict) else {}

    explicit_color = pq_from_text.get("color") or (getattr(text_decision, "color", None) if text_decision else None)
    explicit_collection = pq_from_text.get("collection") or (getattr(text_decision, "collection", None) if text_decision else None)
    size = pq_from_text.get("size") if pq_from_text.get("size") is not None else getattr(text_decision, "size", None)
    max_price = pq_from_text.get("max_price") if pq_from_text.get("max_price") is not None else getattr(text_decision, "max_price", None)
    min_price = pq_from_text.get("min_price") if pq_from_text.get("min_price") is not None else getattr(text_decision, "min_price", None)
    sort_by = pq_from_text.get("sort_by") or getattr(text_decision, "sort_by", None) or "productViews"
    explicit_query = pq_from_text.get("query") or (getattr(text_decision, "query", None) if text_decision else None)

    resolved_color = explicit_color or analysis.primary_color
    resolved_collection = explicit_collection or analysis.collection
    color_from_vision = explicit_color is None and bool(analysis.primary_color)

    visual_desc = (analysis.semantic_description or "").strip()
    if not visual_desc:
        kw_str = ", ".join(analysis.style_keywords or [])
        visual_desc = " ".join(
            part for part in [resolved_color or "", resolved_collection or "footwear", kw_str] if part
        ).strip()

    turn_plan = {
        "intent": "product",
        "confidence": 1.0,
        "product_query": {
            "query": explicit_query,
            "collection": resolved_collection,
            "color": resolved_color,
            "size": size,
            "max_price": max_price,
            "min_price": min_price,
            "sort_by": sort_by,
            "action_mode": "search",
            "visual_description": visual_desc,
            "style_keywords": list(analysis.style_keywords or []),
            "showcase_title": "Visual Match Recommendations",
            "color_from_vision": color_from_vision,
        },
        "policy_rewrite": None,
        "cart_intent": None,
        "order_action": None,
    }

    return {
        "intent": "product",
        "turn_plan": turn_plan,
    }
