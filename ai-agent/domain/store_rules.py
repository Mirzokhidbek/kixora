import time
import httpx
import logging
from typing import Tuple
from pydantic import BaseModel, Field

logger = logging.getLogger("ai_agent.domain.store_rules")

try:
    from config import settings
except ImportError:
    from ..config import settings


class StoreRules(BaseModel):
    """Authoritative Kixora Store Rules and Constants synchronized with Express BFF."""
    storeName: str = Field(default="Kixora Premium Footwear")
    currency: str = Field(default="USD")
    freeDeliveryThreshold: float = Field(default=100.0)
    deliveryFee: float = Field(default=5.0)
    pointsPerDollar: int = Field(default=10)
    returnDays: int = Field(default=30)
    euSizes: list[int] = Field(default_factory=lambda: [38, 39, 40, 41, 42, 43, 44, 45])
    collections: list[str] = Field(default_factory=lambda: ["SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"])
    orderStatuses: list[str] = Field(
        default_factory=lambda: ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"]
    )
    cancellableByMemberStatuses: list[str] = Field(default_factory=lambda: ["PENDING_PAYMENT"])


DEFAULT_STORE_RULES = StoreRules()


class StoreRulesClient:
    """
    Client for retrieving authoritative store rules from Express GET /store/rules.
    Maintains an in-memory TTL cache with graceful fallback to DEFAULT_STORE_RULES.
    """

    def __init__(self, api_url: str | None = None, ttl_seconds: float = 600.0):
        self.api_url = (api_url or settings.kixora_api_url).rstrip("/")
        self.ttl_seconds = ttl_seconds
        self._cached_rules: StoreRules = DEFAULT_STORE_RULES
        self._cached_at: float = 0.0

    async def get_rules(self) -> StoreRules:
        now = time.time()
        if self._cached_at > 0 and (now - self._cached_at) < self.ttl_seconds:
            return self._cached_rules

        url = f"{self.api_url}/store/rules"
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    self._cached_rules = StoreRules(**data)
                    self._cached_at = now
                    logger.debug(f"Refreshed store rules from {url}")
                    return self._cached_rules
        except Exception as exc:
            logger.debug(f"Could not reach {url} to fetch store rules ({exc}); using cached/default rules.")

        return self._cached_rules

    def get_rules_sync(self) -> StoreRules:
        now = time.time()
        if self._cached_at > 0 and (now - self._cached_at) < self.ttl_seconds:
            return self._cached_rules

        url = f"{self.api_url}/store/rules"
        try:
            with httpx.Client(timeout=2.0) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    self._cached_rules = StoreRules(**data)
                    self._cached_at = now
                    return self._cached_rules
        except Exception:
            pass

        return self._cached_rules


# Global singleton instance
store_rules_client = StoreRulesClient()


def calculate_order_totals(
    subtotal: float,
    rules: StoreRules | None = None
) -> Tuple[float, float, float]:
    """
    Computes order subtotal, delivery fee, and total with delivery.
    Pure domain function driven by StoreRules SSOT.
    """
    active_rules = rules or DEFAULT_STORE_RULES
    delivery_fee = 0.0 if subtotal >= active_rules.freeDeliveryThreshold else active_rules.deliveryFee
    total = round(subtotal + delivery_fee, 2)
    return (round(subtotal, 2), delivery_fee, total)


def is_member_cancellable(
    status: str,
    rules: StoreRules | None = None
) -> bool:
    """
    Determines whether an order status is eligible for cancellation by the customer.
    Pure domain function driven by StoreRules SSOT.
    """
    active_rules = rules or DEFAULT_STORE_RULES
    allowed = [s.upper() for s in active_rules.cancellableByMemberStatuses]
    return status.upper() in allowed
