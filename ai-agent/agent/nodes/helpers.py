import hashlib
from typing import Any
from agent.prompts import (
    CartIntent,
    OrderActionIntent,
    PolicyRewrite,
    ProductSearchQuery,
    RouterDecision,
    VisualFootwearAnalysis,
)
from config import settings


def is_rate_limit_error(exc: Exception) -> bool:
    """Classifies if an exception represents rate-limiting, quota exhaustion, or timeout."""
    err_str = str(exc)
    lower = err_str.lower()
    return (
        "429" in err_str
        or "RESOURCE_EXHAUSTED" in err_str
        or "rate limit" in lower
        or "quota" in lower
        or "timeout" in lower
    )


def _thinking_kwargs_for_model(model: str, model_fields: Any) -> dict[str, Any]:
    """Configures zero thinking tokens cleanly per Gemini 3.x model family."""
    if not model_fields:
        return {}
    is_lite = "lite" in model.lower()
    if is_lite and "reasoning_effort" in model_fields:
        return {"reasoning_effort": getattr(settings, "gemini_reasoning_effort", "minimal")}
    if "thinking_budget" in model_fields:
        return {"thinking_budget": settings.gemini_thinking_budget}
    if "reasoning_effort" in model_fields:
        return {"reasoning_effort": getattr(settings, "gemini_reasoning_effort", "minimal")}
    return {}


def get_default_llm(max_output_tokens: int = 512) -> Any:
    """Instantiate production Gemini LLM with zero thinking overhead for fast generation."""
    from langchain_google_genai import ChatGoogleGenerativeAI

    model = settings.gemini_model
    kwargs: dict[str, Any] = {
        "model": model,
        "google_api_key": settings.google_api_key or "DUMMY_KEY",
        "temperature": 0.2,
        "max_output_tokens": max_output_tokens,
    }
    kwargs.update(_thinking_kwargs_for_model(model, getattr(ChatGoogleGenerativeAI, "model_fields", None)))
    return ChatGoogleGenerativeAI(**kwargs)


def get_router_llm(max_output_tokens: int = 256) -> Any:
    """Instantiate low-latency LLM dedicated for fast routing and classification."""
    from langchain_google_genai import ChatGoogleGenerativeAI

    model = settings.gemini_router_model if settings.gemini_router_model else settings.gemini_model
    kwargs: dict[str, Any] = {
        "model": model,
        "google_api_key": settings.google_api_key or "DUMMY_KEY",
        "temperature": 0.0,
        "max_retries": 1,
        "max_output_tokens": max_output_tokens,
    }
    kwargs.update(_thinking_kwargs_for_model(model, getattr(ChatGoogleGenerativeAI, "model_fields", None)))
    return ChatGoogleGenerativeAI(**kwargs)


def _default_schema_instance(schema_cls: Any) -> Any:
    if schema_cls is RouterDecision:
        return RouterDecision(intent="product")
    if schema_cls is CartIntent:
        return CartIntent(operation="view")
    if schema_cls is OrderActionIntent:
        return OrderActionIntent(action_type="CREATE_ORDER")
    if schema_cls is VisualFootwearAnalysis:
        return VisualFootwearAnalysis(is_footwear=False)
    if schema_cls is PolicyRewrite:
        return PolicyRewrite()
    if schema_cls is ProductSearchQuery:
        return ProductSearchQuery()
    return schema_cls()


async def extract_structured(llm: Any, schema_cls: Any, messages: list[Any]) -> Any:
    """Invokes structured LLM output safely, never returning None and propagating rate-limit errors."""
    if hasattr(llm, "with_structured_output"):
        try:
            structured_llm = llm.with_structured_output(schema_cls)
            result = await structured_llm.ainvoke(messages)
            if result is not None:
                return result
        except Exception as exc:
            if is_rate_limit_error(exc):
                raise
    return _default_schema_instance(schema_cls)


def build_idempotency_key(seed: str, prefix: str = "action") -> str:
    """Generates a deterministic 12-char SHA-256 idempotency key."""
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}_{digest}"
