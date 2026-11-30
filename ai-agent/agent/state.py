from typing import Annotated, Any, Literal, TypedDict
from langchain_core.messages import AnyMessage
from langgraph.graph.message import add_messages

try:
    from schemas.contracts import UIActionType
except ImportError:
    from ..schemas.contracts import UIActionType

IntentType = Literal[
    "product",
    "policy",
    "order",
    "cart",
    "action",
    "chitchat",
    "handoff",
]


class AgentState(TypedDict, total=False):
    """
    Main state for Kixora LangGraph shopping assistant.

    SECURITY RULE: auth_token MUST NEVER live in AgentState, LLM messages, or checkpoints.
    Read it ONLY via extract_auth_token(config) using ephemeral `auth_ref`.
    """
    messages: Annotated[list[AnyMessage], add_messages]
    cart_snapshot: list[dict[str, Any]]
    current_route: str
    intent: IntentType
    facts: dict[str, Any] | None
    ui_action: str
    ui_payload: dict[str, Any] | None
    sources: list[dict[str, Any]]
    direct_response: str | None
    last_shown_products: list[dict[str, Any]]
    turn_plan: dict[str, Any] | None
