import httpx
import pytest
import respx

from domain.store_rules import (
    DEFAULT_STORE_RULES,
    StoreRules,
    StoreRulesClient,
    calculate_order_totals,
    is_member_cancellable,
)


def test_default_store_rules_schema():
    rules = DEFAULT_STORE_RULES
    assert rules.currency == "USD"
    assert rules.freeDeliveryThreshold == 100.0
    assert rules.deliveryFee == 5.0
    assert "PENDING_PAYMENT" in rules.cancellableByMemberStatuses
    assert "PAID" not in rules.cancellableByMemberStatuses
    assert rules.pointsPerDollar == 10
    assert rules.returnDays == 30


def test_calculate_order_totals_standard_fee():
    subtotal, delivery, total = calculate_order_totals(50.0, DEFAULT_STORE_RULES)
    assert subtotal == 50.0
    assert delivery == 5.0
    assert total == 55.0


def test_calculate_order_totals_free_delivery():
    subtotal, delivery, total = calculate_order_totals(120.0, DEFAULT_STORE_RULES)
    assert subtotal == 120.0
    assert delivery == 0.0
    assert total == 120.0


def test_calculate_order_totals_exact_threshold():
    subtotal, delivery, total = calculate_order_totals(100.0, DEFAULT_STORE_RULES)
    assert subtotal == 100.0
    assert delivery == 0.0
    assert total == 100.0


def test_is_member_cancellable():
    assert is_member_cancellable("PENDING_PAYMENT", DEFAULT_STORE_RULES) is True
    assert is_member_cancellable("pending_payment", DEFAULT_STORE_RULES) is True
    assert is_member_cancellable("PAID", DEFAULT_STORE_RULES) is False
    assert is_member_cancellable("DELIVERED", DEFAULT_STORE_RULES) is False
    assert is_member_cancellable("UNKNOWN", DEFAULT_STORE_RULES) is False


@pytest.mark.asyncio
@respx.mock
async def test_store_rules_client_fetch_and_cache():
    remote_rules = {
        "storeName": "Kixora Global",
        "currency": "EUR",
        "freeDeliveryThreshold": 80.0,
        "deliveryFee": 7.0,
        "pointsPerDollar": 15,
        "returnDays": 45,
        "euSizes": [40, 41, 42],
        "collections": ["RUNNING"],
        "orderStatuses": ["PENDING_PAYMENT", "PAID"],
        "cancellableByMemberStatuses": ["PENDING_PAYMENT"],
    }
    route = respx.get("http://localhost:3001/store/rules").mock(
        return_value=httpx.Response(200, json=remote_rules)
    )

    client = StoreRulesClient(api_url="http://localhost:3001", ttl_seconds=60)
    fetched = await client.get_rules()

    assert fetched.currency == "EUR"
    assert fetched.freeDeliveryThreshold == 80.0
    assert fetched.deliveryFee == 7.0
    assert route.call_count == 1

    # Second call uses cache within TTL
    cached = await client.get_rules()
    assert cached.currency == "EUR"
    assert route.call_count == 1


@pytest.mark.asyncio
@respx.mock
async def test_store_rules_client_offline_fallback():
    respx.get("http://localhost:3001/store/rules").mock(
        return_value=httpx.Response(500)
    )

    client = StoreRulesClient(api_url="http://localhost:3001", ttl_seconds=60)
    fallback_rules = await client.get_rules()

    assert fallback_rules.currency == "USD"
    assert fallback_rules.freeDeliveryThreshold == 100.0
