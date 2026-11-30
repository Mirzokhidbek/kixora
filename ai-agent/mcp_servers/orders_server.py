from typing import Any
import httpx
from mcp.server.fastmcp import FastMCP

try:
    from mcp_servers.http_pool import get_shared_client, normalize_api_base, sanitize_upstream_error
except ImportError:
    from .http_pool import get_shared_client, normalize_api_base, sanitize_upstream_error

mcp = FastMCP("kixora-orders")

# Order lifecycle (mirrors src/libs/enums/order.enum.ts in the Express backend)
ORDER_STATUSES = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"]
LEGACY_ORDER_STATUS = {"PAUSE": "PENDING_PAYMENT", "PROCESS": "PAID", "FINISH": "DELIVERED", "DELETE": "CANCELLED"}


def normalize_order_statuses(raw: str) -> list[str]:
    """Turns 'paid, shipped' / legacy names into valid API statuses; unknown values fall back to all."""
    picked = []
    for part in str(raw).split(","):
        status = LEGACY_ORDER_STATUS.get(part.strip().upper(), part.strip().upper())
        if status in ORDER_STATUSES and status not in picked:
            picked.append(status)
    return picked or ORDER_STATUSES


def _auth_header(auth_token: str | None) -> tuple[str | None, dict[str, str]]:
    cleaned = (auth_token or "").strip()
    if not cleaned:
        return None, {"Authorization": ""}
    return cleaned, {"Authorization": f"Bearer {cleaned}"}


async def get_member_profile_service(
    auth_token: str,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    token, headers = _auth_header(auth_token)
    if not token:
        return {"error": "AUTH_REQUIRED", "message": "Authentication is required."}

    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        response = await http_client.get(f"{base_url}/member/detail", headers=headers)
        if response.status_code == 401:
            return {"error": "AUTH_REQUIRED", "message": "Your session has expired. Please sign in again."}
        response.raise_for_status()
        member_data = response.json()
        return {
            "memberNick": member_data.get("memberNick"),
            "memberPhone": member_data.get("memberPhone"),
            "memberAddress": member_data.get("memberAddress"),
            "memberPoints": member_data.get("memberPoints", 0),
            "memberType": member_data.get("memberType"),
            "memberPreferredSize": member_data.get("memberPreferredSize"),
            "memberPreferredCollections": member_data.get("memberPreferredCollections") or [],
            "memberPreferredColors": member_data.get("memberPreferredColors") or [],
        }
    except Exception as exc:
        return {
            "error": "PROFILE_FETCH_FAILED",
            "message": sanitize_upstream_error(exc, "Unable to fetch member profile right now."),
        }


async def get_my_orders_service(
    auth_token: str,
    order_status: str | None = None,
    limit: int = 10,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    token, headers = _auth_header(auth_token)
    if not token:
        return {"error": "AUTH_REQUIRED", "message": "Authentication is required."}

    safe_limit = max(1, min(int(limit or 10), 50))
    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        statuses = normalize_order_statuses(order_status) if order_status else ORDER_STATUSES
        resp = await http_client.get(
            f"{base_url}/order/all",
            params={"orderStatus": ",".join(statuses), "page": 1, "limit": safe_limit},
            headers=headers,
        )
        if resp.status_code == 401:
            return {"error": "AUTH_REQUIRED", "message": "Your session has expired. Please sign in again."}
        resp.raise_for_status()
        orders = resp.json()
        orders.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
        final_list = orders[:safe_limit]
        return {"orders": final_list, "count": len(final_list)}
    except Exception as exc:
        return {
            "error": "ORDERS_FETCH_FAILED",
            "message": sanitize_upstream_error(exc, "Unable to load your orders right now."),
        }


async def create_order_service(
    auth_token: str,
    items: list[dict[str, Any]],
    shipping: dict[str, Any],
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    token, headers = _auth_header(auth_token)
    if not token:
        return {"error": "AUTH_REQUIRED", "message": "Authentication is required."}

    if not items:
        return {"error": "EMPTY_ITEMS", "message": "An order must include at least one item."}

    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        response = await http_client.post(
            f"{base_url}/order/create",
            json={"items": items, "shipping": shipping},
            headers=headers,
        )
        if response.status_code == 401:
            return {"error": "AUTH_REQUIRED", "message": "Your session has expired. Please sign in again."}
        response.raise_for_status()
        created_order = response.json()
        return {
            "success": True,
            "order": created_order,
            "orderId": created_order.get("_id"),
            "orderTotal": created_order.get("orderTotal"),
            "orderDelivery": created_order.get("orderDelivery"),
            "orderStatus": created_order.get("orderStatus"),
        }
    except Exception as exc:
        return {
            "error": "ORDER_CREATION_FAILED",
            "message": sanitize_upstream_error(exc, "Unable to place your order right now."),
        }


async def cancel_order_service(
    auth_token: str,
    order_id: str,
    api_url: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    token, headers = _auth_header(auth_token)
    if not token:
        return {"error": "AUTH_REQUIRED", "message": "Authentication is required."}

    base_url = normalize_api_base(api_url)
    http_client = client or get_shared_client()
    try:
        orders_result = await get_my_orders_service(
            auth_token=token,
            api_url=api_url,
            client=http_client,
            limit=50,
        )
        if "error" in orders_result:
            return orders_result

        target_order = next(
            (o for o in orders_result.get("orders", []) if str(o.get("_id")) == order_id),
            None,
        )
        if not target_order:
            return {
                "error": "ORDER_NOT_FOUND",
                "message": "Order not found or does not belong to your account.",
            }

        current_status = str(target_order.get("orderStatus", "")).upper()
        if current_status == "CANCELLED":
            return {"error": "ALREADY_CANCELLED", "message": "This order is already cancelled."}

        if current_status != "PENDING_PAYMENT":
            return {
                "error": "CANNOT_CANCEL_PROCESSING",
                "message": (
                    f"Order is currently '{current_status}'. Only unpaid (PENDING_PAYMENT) orders "
                    "can be cancelled online; please contact KIXORA support for further assistance."
                ),
            }

        response = await http_client.post(
            f"{base_url}/order/update",
            json={"orderId": order_id, "orderStatus": "CANCELLED"},
            headers=headers,
        )
        if response.status_code == 401:
            return {"error": "AUTH_REQUIRED", "message": "Your session has expired. Please sign in again."}
        response.raise_for_status()
        updated = response.json()
        return {
            "success": True,
            "order": updated,
            "orderId": order_id,
            "message": "Order cancelled successfully.",
        }
    except Exception as exc:
        return {
            "error": "ORDER_CANCEL_FAILED",
            "message": sanitize_upstream_error(exc, "Unable to cancel this order right now."),
        }


@mcp.tool()
async def get_member_profile(auth_token: str) -> dict:
    """Get authenticated member profile details including nickname, phone, address, loyalty points, and fit preferences."""
    return await get_member_profile_service(auth_token=auth_token)


@mcp.tool()
async def get_my_orders(auth_token: str, order_status: str | None = None, limit: int = 10) -> dict:
    """Retrieve customer order history optionally filtered by comma-separated order statuses."""
    return await get_my_orders_service(auth_token=auth_token, order_status=order_status, limit=limit)


@mcp.tool()
async def create_order(auth_token: str, items: list[dict], shipping: dict) -> dict:
    """Create a new footwear order with server-calculated totals, delivery fee, and reserved stock."""
    return await create_order_service(auth_token=auth_token, items=items, shipping=shipping)


@mcp.tool()
async def cancel_order(auth_token: str, order_id: str) -> dict:
    """Cancel an unpaid order (PENDING_PAYMENT). Paid, packed, or shipped orders cannot be cancelled online."""
    return await cancel_order_service(auth_token=auth_token, order_id=order_id)


if __name__ == "__main__":
    mcp.run()
