import pytest
import respx
import httpx

from mcp_servers.orders_server import (
    get_member_profile_service,
    get_my_orders_service,
    create_order_service,
    cancel_order_service,
)


@pytest.mark.asyncio
async def test_auth_required_when_token_missing():
    # Calling services with empty or None token must return AUTH_REQUIRED
    res1 = await get_member_profile_service(auth_token="")
    assert res1.get("error") == "AUTH_REQUIRED"

    res2 = await get_my_orders_service(auth_token="   ")
    assert res2.get("error") == "AUTH_REQUIRED"

    res3 = await create_order_service(auth_token="", items=[{"productId": "p1", "itemQuantity": 1}], shipping={})
    assert res3.get("error") == "AUTH_REQUIRED"

    res4 = await cancel_order_service(auth_token="", order_id="ord_123")
    assert res4.get("error") == "AUTH_REQUIRED"


@pytest.mark.asyncio
@respx.mock
async def test_get_my_orders_multi_status_merge():
    # Without a status filter, every lifecycle status is requested in one call
    all_orders = [
        {"_id": "ord_p1", "orderStatus": "PENDING_PAYMENT", "createdAt": "2026-11-20T10:00:00Z"},
        {"_id": "ord_f1", "orderStatus": "DELIVERED", "createdAt": "2026-11-19T08:00:00Z"},
        {"_id": "ord_pr1", "orderStatus": "SHIPPED", "createdAt": "2026-11-22T15:00:00Z"},
    ]
    seen_params = {}

    def side_effect(request):
        seen_params.update(dict(request.url.params))
        return httpx.Response(200, json=all_orders)

    respx.get("http://testserver/order/all").mock(side_effect=side_effect)

    result = await get_my_orders_service(
        auth_token="valid_jwt_token",
        order_status=None,  # all statuses
        api_url="http://testserver",
    )

    assert seen_params["orderStatus"].split(",") == [
        "PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"
    ]
    orders = result.get("orders", [])
    assert len(orders) == 3
    # Check that orders are sorted by createdAt descending
    assert orders[0]["_id"] == "ord_pr1"  # 2026-11-22
    assert orders[1]["_id"] == "ord_p1"   # 2026-11-20
    assert orders[2]["_id"] == "ord_f1"   # 2026-11-19


@pytest.mark.asyncio
@respx.mock
async def test_cancel_order_pause_success():
    user_orders = [
        {"_id": "ord_pause_1", "orderStatus": "PENDING_PAYMENT", "orderTotal": 150.0},
    ]

    respx.get("http://testserver/order/all").mock(
        return_value=httpx.Response(200, json=user_orders)
    )
    respx.post("http://testserver/order/update").mock(
        return_value=httpx.Response(200, json={"_id": "ord_pause_1", "orderStatus": "CANCELLED"})
    )

    result = await cancel_order_service(
        auth_token="token_123",
        order_id="ord_pause_1",
        api_url="http://testserver",
    )

    assert result.get("success") is True
    assert result.get("orderId") == "ord_pause_1"


@pytest.mark.asyncio
@respx.mock
async def test_cancel_order_rejects_processing_order():
    user_orders = [
        {"_id": "ord_proc_1", "orderStatus": "PAID", "orderTotal": 200.0},
    ]

    respx.get("http://testserver/order/all").mock(
        return_value=httpx.Response(200, json=user_orders)
    )

    result = await cancel_order_service(
        auth_token="token_123",
        order_id="ord_proc_1",
        api_url="http://testserver",
    )

    # Must reject with CANNOT_CANCEL_PROCESSING business rule error
    assert result.get("error") == "CANNOT_CANCEL_PROCESSING"
    assert "PAID" in result.get("message", "")


@pytest.mark.asyncio
@respx.mock
async def test_get_member_profile_exposes_fit_preferences_without_secrets():
    respx.get("http://testserver/member/detail").mock(
        return_value=httpx.Response(
            200,
            json={
                "memberNick": "aziza_k",
                "memberPhone": "+998901234567",
                "memberAddress": "Amir Temur 45",
                "memberPoints": 220,
                "memberType": "USER",
                "memberPreferredSize": 39,
                "memberPreferredCollections": ["SNEAKERS", "RUNNING"],
                "memberPreferredColors": ["Black", "Cream"],
                "hasPassword": True,
                "memberPassword": "LEAK_CHECK_SHOULD_BE_OMITTED",
            },
        )
    )

    profile = await get_member_profile_service(
        auth_token="token_123",
        api_url="http://testserver",
    )

    assert profile["memberNick"] == "aziza_k"
    assert profile["memberPreferredSize"] == 39
    assert profile["memberPreferredCollections"] == ["SNEAKERS", "RUNNING"]
    assert profile["memberPreferredColors"] == ["Black", "Cream"]
    assert "memberPassword" not in profile
