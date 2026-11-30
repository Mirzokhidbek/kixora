from typing import Any
from langchain_core.messages import SystemMessage
from langchain_core.runnables import RunnableConfig
from langgraph.types import interrupt
from pydantic import ValidationError

from agent.auth_context import extract_auth_token
from agent.prompts import OrderActionIntent
from agent.state import AgentState
from domain.store_rules import calculate_order_totals, is_member_cancellable, store_rules_client
from schemas.contracts import ConfirmActionPayload, ShippingInput, UIActionType
from .helpers import build_idempotency_key, extract_structured


def _parse_resume_decision(resume_data: Any, expected_key: str) -> tuple[bool, bool]:
    """Returns (key_mismatch, approved)."""
    if isinstance(resume_data, dict):
        res_key = resume_data.get("idempotency_key")
        if res_key and res_key != expected_key:
            return True, False
        return False, bool(resume_data.get("approved", False))
    if isinstance(resume_data, bool):
        return False, resume_data
    return False, False


async def _hydrate_verified_subtotal(mcp: Any, cart: list[dict[str, Any]]) -> tuple[float | None, str | None]:
    """
    Hydrates live DB prices from Express when reachable so confirmation totals reflect
    authoritative store pricing rather than unverified client prices.
    """
    pids = [str(i.get("productId") or "").strip() for i in cart if i.get("productId")]
    if hasattr(mcp, "get_products_batch") and pids:
        batch = await mcp.get_products_batch(pids)
        if isinstance(batch, dict) and "error" not in batch:
            by_id = {str(p.get("id") or p.get("_id")): p for p in (batch.get("products") or [])}
            missing = [pid for pid in pids if pid not in by_id]
            if missing:
                return None, "Some footwear items in your bag are no longer available. Please refresh your bag before placing the order."
            total = sum(float(by_id[str(i["productId"])].get("productPrice") or 0.0) * int(i.get("quantity") or 1) for i in cart)
            return total, None

    return sum(float(i.get("price") or 0.0) * int(i.get("quantity") or 1) for i in cart), None


async def _handle_create_order(
    state: AgentState,
    config: RunnableConfig,
    mcp: Any,
    rules: Any,
    auth_token: str,
    action_intent: OrderActionIntent,
) -> dict[str, Any]:
    cart = state.get("cart_snapshot", [])
    if not cart:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "Your shopping bag is empty. Please select and add footwear to your bag before checking out.",
        }

    if not (action_intent.recipient and action_intent.phone and action_intent.address):
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "To complete your order, please provide the recipient's full name, phone number, and delivery address.",
        }

    try:
        shipping = ShippingInput(
            recipient=action_intent.recipient,
            phone=action_intent.phone,
            address=action_intent.address,
            note=action_intent.note or "",
        )
    except ValidationError as exc:
        err_msg = exc.errors()[0].get("msg", "Invalid shipping details.")
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": f"Please double-check your shipping details: {err_msg}",
        }

    raw_subtotal, err_text = await _hydrate_verified_subtotal(mcp, cart)
    if err_text or raw_subtotal is None:
        return {"ui_action": UIActionType.NONE.value, "direct_response": err_text or "Bag items could not be verified."}

    subtotal, delivery_fee, total = calculate_order_totals(raw_subtotal, rules)
    thread_id = config.get("configurable", {}).get("thread_id", "default")
    items_sig = "|".join(f"{i.get('productId')}:{int(i.get('quantity') or 1)}:{i.get('size')}:{i.get('color') or ''}" for i in cart)
    seed = f"{thread_id}:create:{items_sig}:{shipping.recipient}:{shipping.phone}:{shipping.address}"
    idempotency_key = build_idempotency_key(seed, prefix="create")

    items_payload = [
        {
            "productId": i["productId"],
            "itemQuantity": int(i.get("quantity") or 1),
            "itemSize": i.get("size"),
            **({"itemColor": i["color"]} if i.get("color") else {}),
        }
        for i in cart
    ]
    shipping_payload = shipping.model_dump()

    confirm_payload = ConfirmActionPayload(
        actionType="CREATE_ORDER",
        summaryText=(
            f"Order summary: {len(cart)} pair(s) of footwear. "
            f"Merchandise: ${subtotal:.2f}, Delivery: ${delivery_fee:.2f}. "
            f"Total: ${total:.2f}. Shipping address: {shipping.address}. Would you like to confirm this order?"
        ),
        items=items_payload,
        subtotal=subtotal,
        deliveryFee=delivery_fee,
        total=total,
        shipping=shipping_payload,
        idempotencyKey=idempotency_key,
    )

    resume_data = interrupt(confirm_payload.model_dump(exclude_none=True))
    mismatch, approved = _parse_resume_decision(resume_data, idempotency_key)
    if mismatch:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "Security error: Confirmation key mismatch or expired request.",
        }

    if not approved:
        return {"ui_action": UIActionType.NONE.value, "direct_response": "Order creation was cancelled."}

    created = await mcp.create_order(auth_token=auth_token, items=items_payload, shipping=shipping_payload)
    if created.get("success"):
        order_id = created.get("orderId")
        return {
            "ui_action": UIActionType.ORDER_UPDATED.value,
            "ui_payload": {"orderId": order_id, "order": created.get("order")},
            "direct_response": (
                f"Thank you! Your order has been placed successfully. "
                f"Order ID: {order_id}. Estimated delivery: 24-48 hours."
            ),
        }
    return {
        "ui_action": UIActionType.NONE.value,
        "direct_response": f"Unable to create order: {created.get('message', 'Unknown error')}",
    }


async def _handle_cancel_order(
    config: RunnableConfig,
    mcp: Any,
    rules: Any,
    auth_token: str,
    action_intent: OrderActionIntent,
) -> dict[str, Any]:
    order_id = action_intent.order_id
    if not order_id:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "Please specify the order ID you wish to cancel.",
        }

    my_orders_res = await mcp.get_my_orders(auth_token=auth_token, limit=50)
    if "error" in my_orders_res:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": my_orders_res.get("message") or "Unable to verify your orders right now.",
        }

    target_order = next((o for o in my_orders_res.get("orders", []) if str(o.get("_id")) == order_id), None)
    if not target_order:
        return {"ui_action": UIActionType.NONE.value, "direct_response": "Order not found in your account."}

    order_status = str(target_order.get("orderStatus", "")).upper()
    if not is_member_cancellable(order_status, rules):
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": (
                f"Order is currently in '{order_status}' status. Per KIXORA store policies, "
                "only unpaid orders (PENDING_PAYMENT) can be cancelled online. Paid, packed or shipped orders "
                "cannot be cancelled online; please contact KIXORA support."
            ),
        }

    thread_id = config.get("configurable", {}).get("thread_id", "default")
    idempotency_key = build_idempotency_key(f"{thread_id}:cancel:{order_id}", prefix="cancel")
    order_total = float(target_order.get("orderTotal") or 0.0)
    confirm_cancel = ConfirmActionPayload(
        actionType="CANCEL_ORDER",
        summaryText=f"Are you sure you want to cancel order {order_id} (Total: ${order_total:.2f})?",
        orderId=order_id,
        idempotencyKey=idempotency_key,
    )

    resume_data = interrupt(confirm_cancel.model_dump(exclude_none=True))
    mismatch, approved = _parse_resume_decision(resume_data, idempotency_key)
    if mismatch:
        return {
            "ui_action": UIActionType.NONE.value,
            "direct_response": "Security error: Confirmation key mismatch or expired request.",
        }

    if not approved:
        return {"ui_action": UIActionType.NONE.value, "direct_response": "Order cancellation was aborted."}

    res = await mcp.cancel_order(auth_token=auth_token, order_id=order_id)
    if res.get("success"):
        return {
            "ui_action": UIActionType.ORDER_UPDATED.value,
            "ui_payload": {"orderId": order_id, "status": "CANCELLED"},
            "direct_response": f"Your order ({order_id}) has been cancelled successfully.",
        }
    return {
        "ui_action": UIActionType.NONE.value,
        "direct_response": res.get("message", "An error occurred while cancelling the order."),
    }


async def action_node(
    state: AgentState,
    config: RunnableConfig,
    llm: Any,
    mcp: Any,
    rules_client: Any = None,
) -> dict[str, Any]:
    """Human-in-the-Loop order creation and cancellation with interrupt()."""
    auth_token = extract_auth_token(config)
    if not auth_token or not str(auth_token).strip():
        return {
            "ui_action": UIActionType.OPEN_AUTH_MODAL.value,
            "direct_response": "To create or cancel an order, please sign in to your account first.",
        }

    action_intent: OrderActionIntent | None = None
    turn_plan = state.get("turn_plan")
    if turn_plan and turn_plan.get("order_action"):
        try:
            action_intent = OrderActionIntent(**turn_plan["order_action"])
        except Exception:
            action_intent = None

    if action_intent is None:
        messages = [
            SystemMessage(content="Analyze user order action (CREATE_ORDER or CANCEL_ORDER, shipping details or order ID)."),
            *(state.get("messages", [])[-3:]),
        ]
        action_intent = await extract_structured(llm, OrderActionIntent, messages)

    client = rules_client or store_rules_client
    rules = await client.get_rules() if hasattr(client, "get_rules") else client.get_rules_sync()

    if action_intent.action_type == "CREATE_ORDER":
        return await _handle_create_order(state, config, mcp, rules, auth_token, action_intent)
    return await _handle_cancel_order(config, mcp, rules, auth_token, action_intent)
