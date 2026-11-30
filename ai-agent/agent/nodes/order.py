from typing import Any
from langchain_core.runnables import RunnableConfig
from agent.auth_context import extract_auth_token
from agent.state import AgentState
from schemas.contracts import UIActionType


async def order_node(state: AgentState, config: RunnableConfig, mcp: Any) -> dict[str, Any]:
    """Fetches customer order history; handles auth and upstream failures accurately."""
    auth_token = extract_auth_token(config)
    if not auth_token or not str(auth_token).strip():
        return {
            "ui_action": UIActionType.OPEN_AUTH_MODAL.value,
            "direct_response": "To view your orders and delivery status, please sign in to your account first.",
        }

    orders_data = await mcp.get_my_orders(auth_token=auth_token, limit=10)
    if "error" in orders_data:
        if orders_data.get("error") == "AUTH_REQUIRED":
            return {
                "ui_action": UIActionType.OPEN_AUTH_MODAL.value,
                "direct_response": "Your session has expired. Please sign in to check your orders.",
            }
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": orders_data.get("message") or "I couldn't retrieve your orders right now. Please try again shortly.",
        }

    orders = orders_data.get("orders", [])
    if not orders:
        return {
            "ui_action": UIActionType.OPEN_ORDERS.value,
            "ui_payload": {"orders": []},
            "direct_response": "You do not have any past or active orders yet. May I recommend our latest footwear collection?",
            "facts": {"type": "orders_view", "orders": []},
        }

    return {
        "ui_action": UIActionType.OPEN_ORDERS.value,
        "ui_payload": {"orders": orders},
        "facts": {"type": "orders_view", "orders": orders},
    }
