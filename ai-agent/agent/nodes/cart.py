from typing import Any
from langchain_core.messages import SystemMessage
from langchain_core.runnables import RunnableConfig
from agent.prompts import CartIntent
from agent.state import AgentState
from domain.store_rules import calculate_order_totals, store_rules_client
from schemas.contracts import UIActionType
from .helpers import extract_structured


async def cart_node(
    state: AgentState,
    config: RunnableConfig,
    llm: Any,
    mcp: Any,
    rules_client: Any = None,
) -> dict[str, Any]:
    """Handles viewing bag and adding items with strict EU size availability checks."""
    history = state.get("messages", [])
    cart = state.get("cart_snapshot", [])
    intent_data: CartIntent | None = None

    turn_plan = state.get("turn_plan")
    if turn_plan and turn_plan.get("cart_intent"):
        try:
            intent_data = CartIntent(**turn_plan["cart_intent"])
        except Exception:
            intent_data = None

    if intent_data is None:
        messages = [
            SystemMessage(content="Analyze the shopping bag operation (view or add, product ID/hint, and size)."),
            *history[-3:],
        ]
        intent_data = await extract_structured(llm, CartIntent, messages)

    operation = getattr(intent_data, "operation", None) or "view"

    if operation == "view":
        if not cart:
            return {
                "ui_action": UIActionType.OPEN_CART.value,
                "direct_response": "Your shopping bag is currently empty. May I help you find a pair of premium shoes?",
                "facts": {"type": "cart_view", "cart": []},
            }

        client = rules_client or store_rules_client
        rules = await client.get_rules() if hasattr(client, "get_rules") else client.get_rules_sync()
        raw_subtotal = sum(float(i.get("price") or 0.0) * int(i.get("quantity") or 1) for i in cart)
        subtotal, delivery_fee, _ = calculate_order_totals(raw_subtotal, rules)

        return {
            "ui_action": UIActionType.OPEN_CART.value,
            "facts": {
                "type": "cart_view",
                "items": cart,
                "subtotal": subtotal,
                "free_delivery": delivery_fee == 0.0,
            },
        }

    product_id = intent_data.product_id
    size = intent_data.size

    if not product_id and intent_data.product_name_hint:
        search_res = await mcp.search_products(query=intent_data.product_name_hint, limit=1)
        found = search_res.get("products", [])
        if found:
            product_id = found[0].get("id") or found[0].get("_id")

    if not product_id:
        facts = state.get("facts")
        if isinstance(facts, dict) and facts.get("type") == "product_search" and facts.get("products"):
            first = facts["products"][0]
            product_id = first.get("id") or first.get("_id")

    if not product_id:
        last_shown = state.get("last_shown_products") or []
        if last_shown:
            product_id = last_shown[0].get("id") or last_shown[0].get("_id")

    if not product_id:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "Which footwear model would you like to add to your bag? Please specify the shoe name.",
        }

    if size is None:
        avail = await mcp.check_size_availability(product_id, size=42)
        if "error" in avail:
            return {
                "ui_action": UIActionType.NONE.value,
                "direct_response": avail.get("message") or "I couldn't verify stock for that shoe right now. Please try again.",
            }
        alt_sizes = avail.get("available_alternative_sizes", [])
        return {
            "ui_action": UIActionType.OPEN_PRODUCT_DETAIL.value,
            "ui_payload": {"productId": product_id},
            "direct_response": (
                f"Please specify your European shoe size (EU 38 to 45). "
                f"Currently available sizes: {', '.join(map(str, alt_sizes)) if alt_sizes else 'out of stock'}."
            ),
        }

    avail_check = await mcp.check_size_availability(product_id, size=size)
    if "error" in avail_check:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": avail_check.get("message") or "Unable to check size availability right now.",
        }
    if not avail_check.get("is_available"):
        alt_sizes = avail_check.get("available_alternative_sizes", [])
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": (
                f"Unfortunately, size EU {size} is currently out of stock for this model. "
                f"Available sizes: {', '.join(map(str, alt_sizes)) if alt_sizes else 'none currently available'}."
            ),
        }

    detail = await mcp.get_product_detail(product_id)
    product_data = detail.get("product", {})
    qty = max(1, min(int(intent_data.quantity or 1), 20))

    return {
        "ui_action": UIActionType.ADD_TO_CART.value,
        "ui_payload": {
            "product": product_data,
            "size": size,
            "quantity": qty,
        },
        "facts": {
            "type": "add_to_cart",
            "productName": product_data.get("productName"),
            "size": size,
            "quantity": qty,
        },
    }
