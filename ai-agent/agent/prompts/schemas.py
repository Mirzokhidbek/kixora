from typing import Any, Literal
from pydantic import BaseModel, Field


class ProductSearchQuery(BaseModel):
    """
    Extracted parameters for Kixora footwear search, detail view, or side-by-side comparison.
    Maps Uzbek/Russian colors and shoe types to Kixora English catalog values.
    """
    query: str | None = Field(
        default=None,
        description=(
            "Search keywords. Use ONLY for specific brand or model names (e.g. 'Air Zoom', 'Jordan 1', 'Dunk Low') "
            "or distinct materials/technologies (e.g. 'Gore-Tex', 'Carbon plate'). "
            "IMPORTANT: When the user specifies only generic category, color, size, or budget constraints "
            "(e.g. 'black sneakers under $150', 'running shoes size 42', 'qora krossovka'), "
            "leave query as None and use structured fields (collection, color, size, max_price) instead."
        )
    )
    collection: Literal["SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"] | None = Field(
        default=None,
        description="Catalog collection category. Maps: 'krossovka'/'кроссовки'->SNEAKERS, 'yugurish'/'беговые'->RUNNING, 'etik'/'ботинки'->BOOTS, 'limited'/'cheklangan'/'jordan'/'drop'/'eksklyuziv'->LIMITED_DROP.",
    )
    color: str | None = Field(
        default=None,
        description="Color in English title case: 'Black', 'White', 'Red', 'Blue', 'Grey', 'Brown'. Maps: 'qora'/'черный'->'Black', 'oq'/'белый'->'White', 'qizil'->'Red', 'ko\\'k'->'Blue'.",
    )
    size: int | None = Field(
        default=None,
        description="European shoe size (integer 38 to 45).",
    )
    max_price: float | None = Field(
        default=None,
        description="Upper budget limit in USD. Extract numbers before 'gacha'/'dollargacha' or after '$' (e.g. '$30 gacha' -> 30.0, '120 dollargacha' -> 120.0).",
    )
    min_price: float | None = Field(
        default=None,
        description="Lower budget limit in USD."
    )
    sort_by: Literal["productViews", "createdAt", "productPrice", "price_asc", "price_desc", "rating"] = Field(
        default="productViews",
        description="Sorting key."
    )
    action_mode: Literal["search", "detail", "compare"] = Field(
        default="search",
        description="'search' to list products, 'detail' if user asks for specific shoe details, 'compare' if user asks to compare 2 or 3 products side-by-side."
    )
    target_product_id: str | None = Field(
        default=None,
        description="Product ID if specifically mentioned or referenced."
    )
    compare_product_ids: list[str] = Field(
        default_factory=list,
        description="List of product IDs to compare if specifically mentioned."
    )
    compare_queries: list[str] = Field(
        default_factory=list,
        description="List of product names, indices ('first', 'second', '1', '2'), or keywords to compare side-by-side."
    )
    visual_description: str | None = Field(
        default=None,
        description="Visual footwear description extracted from an uploaded photo."
    )
    style_keywords: list[str] = Field(
        default_factory=list,
        description="Visual style/material keywords extracted from an uploaded photo."
    )
    showcase_title: str | None = Field(
        default=None,
        description="Optional custom title for AI Showcase results (e.g. 'Visual Match Recommendations')."
    )
    color_from_vision: bool = Field(
        default=False,
        description="Internal flag indicating color was inferred from vision rather than explicit user text."
    )


class VisualFootwearAnalysis(BaseModel):
    """Structured footwear analysis extracted from a customer-uploaded shoe photo."""
    is_footwear: bool = Field(
        description="True only if the uploaded image primarily shows footwear."
    )
    collection: Literal["SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"] | None = Field(
        default=None,
        description="Closest matching Kixora footwear collection."
    )
    primary_color: str | None = Field(
        default=None,
        description="Primary color in English title case (e.g. 'Black', 'White', 'Red', 'Blue', 'Grey', 'Brown')."
    )
    style_keywords: list[str] = Field(
        default_factory=list,
        description="Concise style and material tags (e.g. ['low-top', 'leather', 'minimalist'])."
    )
    semantic_description: str = Field(
        default="",
        description="Concise English description of silhouette, upper material, sole/midsole style, and aesthetic."
    )


class PolicyRewrite(BaseModel):
    """
    Translates or rewrites customer policy inquiry into a clean search query formulated in English
    so Chroma RAG retrieves matching policy chunks accurately.
    """
    english_query: str = Field(
        default="",
        description="Clean search query formulated in English matching store policies (sizing, shipping, returns, payment, authenticity)."
    )
    uzbek_query: str | None = Field(
        default=None,
        description="Deprecated alias for backwards compatibility."
    )

    @property
    def query(self) -> str:
        return self.english_query or self.uzbek_query or ""


class CartIntent(BaseModel):
    """Customer intent regarding shopping cart/bag."""
    operation: Literal["add", "view"] = Field(
        description="'add' to place item in cart, 'view' to inspect current cart items."
    )
    product_id: str | None = Field(
        default=None,
        description="MongoDB product ID to add if known."
    )
    product_name_hint: str | None = Field(
        default=None,
        description="Name or model hint if product ID is not explicitly provided."
    )
    size: int | None = Field(
        default=None,
        description="Shoe size (EU 38 to 45) to add."
    )
    quantity: int = Field(
        default=1,
        description="Quantity of shoes to add."
    )


class OrderActionIntent(BaseModel):
    """Customer intent to create or cancel an order requiring confirmation."""
    action_type: Literal["CREATE_ORDER", "CANCEL_ORDER"] = Field(
        description="Action type."
    )
    order_id: str | None = Field(
        default=None,
        description="Order ID to cancel (required for CANCEL_ORDER)."
    )
    recipient: str | None = Field(
        default=None,
        description="Recipient full name for delivery."
    )
    phone: str | None = Field(
        default=None,
        description="Contact phone number."
    )
    address: str | None = Field(
        default=None,
        description="Delivery address (city, street, building)."
    )
    note: str | None = Field(
        default=None,
        description="Optional delivery instructions or notes."
    )


class UnifiedRouterPlan(BaseModel):
    """
    Unified router decision and intent slot extraction in a single LLM call.
    Uses a flat, single-level schema without reasoning prose to minimize decoding latency.
    """
    intent: Literal["product", "policy", "order", "cart", "action", "chitchat", "handoff"] = Field(
        description="Intent class for the current turn."
    )
    confidence: float = Field(
        default=1.0,
        description="Confidence score between 0.0 and 1.0."
    )
    # Product slots
    query: str | None = Field(
        default=None,
        description="Brand/model keywords ONLY (leave None when only generic category/color/size/budget given)."
    )
    collection: Literal["SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"] | None = Field(
        default=None,
        description="Catalog collection category."
    )
    color: str | None = Field(
        default=None,
        description="Color in English title case ('Black', 'White', 'Red', 'Blue', 'Grey', 'Brown')."
    )
    size: int | None = Field(
        default=None,
        description="European shoe size (38-45)."
    )
    max_price: float | None = Field(
        default=None,
        description="Upper budget limit in USD."
    )
    min_price: float | None = Field(
        default=None,
        description="Lower budget limit in USD."
    )
    sort_by: Literal["productViews", "createdAt", "productPrice", "price_asc", "price_desc", "rating"] = Field(
        default="productViews",
        description="Sorting key."
    )
    action_mode: Literal["search", "detail", "compare"] = Field(
        default="search",
        description="'search' for catalog browse, 'detail' for shoe specs, 'compare' for side-by-side comparison."
    )
    target_product_id: str | None = Field(
        default=None,
        description="Product ID if specifically referenced."
    )
    compare_product_ids: list[str] = Field(
        default_factory=list,
        description="Product IDs to compare if specifically referenced."
    )
    compare_queries: list[str] = Field(
        default_factory=list,
        description="Product names, ordinals ('first', 'second'), or keywords to compare."
    )
    # Policy slots
    policy_query: str | None = Field(
        default=None,
        description="Concise English search query for store policies (shipping, returns, sizing, authenticity)."
    )
    # Cart slots
    cart_operation: Literal["add", "view"] | None = Field(
        default=None,
        description="'add' to place item in bag, 'view' to inspect bag."
    )
    product_name_hint: str | None = Field(
        default=None,
        description="Model name hint if product ID is not given."
    )
    quantity: int = Field(
        default=1,
        description="Quantity of shoes to add."
    )
    # Order action slots
    order_action_type: Literal["CREATE_ORDER", "CANCEL_ORDER"] | None = Field(
        default=None,
        description="Order action type requiring confirmation."
    )
    order_id: str | None = Field(
        default=None,
        description="Order ID to cancel."
    )
    recipient: str | None = Field(
        default=None,
        description="Recipient full name for delivery."
    )
    phone: str | None = Field(
        default=None,
        description="Contact phone number."
    )
    address: str | None = Field(
        default=None,
        description="Delivery address."
    )
    note: str | None = Field(
        default=None,
        description="Optional delivery instructions."
    )

    def to_turn_plan(self) -> dict[str, Any]:
        """Maps flat extraction slots into typed dictionaries for downstream worker nodes."""
        plan: dict[str, Any] = {
            "intent": self.intent,
            "confidence": self.confidence,
            "product_query": None,
            "policy_rewrite": None,
            "cart_intent": None,
            "order_action": None,
        }

        if self.intent == "product":
            has_slots = any([
                self.query,
                self.collection,
                self.color,
                self.size is not None,
                self.max_price is not None,
                self.min_price is not None,
                self.action_mode != "search",
                self.target_product_id,
                bool(self.compare_product_ids),
                bool(self.compare_queries),
            ])
            if has_slots:
                plan["product_query"] = {
                    "query": self.query,
                    "collection": self.collection,
                    "color": self.color,
                    "size": self.size,
                    "max_price": self.max_price,
                    "min_price": self.min_price,
                    "sort_by": self.sort_by,
                    "action_mode": self.action_mode,
                    "target_product_id": self.target_product_id,
                    "compare_product_ids": self.compare_product_ids or [],
                    "compare_queries": self.compare_queries or [],
                }
        elif self.intent == "policy":
            if self.policy_query or self.query:
                plan["policy_rewrite"] = {
                    "english_query": self.policy_query or self.query or "",
                    "uzbek_query": None,
                }
        elif self.intent == "cart":
            if self.cart_operation or self.product_name_hint or self.target_product_id or self.size is not None:
                plan["cart_intent"] = {
                    "operation": self.cart_operation or "view",
                    "product_id": self.target_product_id,
                    "product_name_hint": self.product_name_hint or self.query,
                    "size": self.size,
                    "quantity": self.quantity or 1,
                }
        elif self.intent == "action":
            if self.order_action_type or self.order_id or self.recipient or self.phone or self.address:
                plan["order_action"] = {
                    "action_type": self.order_action_type or "CREATE_ORDER",
                    "order_id": self.order_id,
                    "recipient": self.recipient,
                    "phone": self.phone,
                    "address": self.address,
                    "note": self.note,
                }

        return plan

    @property
    def product_query(self) -> ProductSearchQuery | None:
        has_slots = any([
            self.query,
            self.collection,
            self.color,
            self.size is not None,
            self.max_price is not None,
            self.min_price is not None,
            self.action_mode != "search",
            self.target_product_id,
            bool(self.compare_product_ids),
            bool(self.compare_queries),
        ])
        if has_slots:
            return ProductSearchQuery(
                query=self.query,
                collection=self.collection,
                color=self.color,
                size=self.size,
                max_price=self.max_price,
                min_price=self.min_price,
                sort_by=self.sort_by,
                action_mode=self.action_mode,
                target_product_id=self.target_product_id,
                compare_product_ids=self.compare_product_ids or [],
                compare_queries=self.compare_queries or [],
            )
        return None

    @property
    def policy_rewrite(self) -> PolicyRewrite | None:
        if self.policy_query or self.query:
            return PolicyRewrite(english_query=self.policy_query or self.query or "")
        return None

    @property
    def cart_intent(self) -> CartIntent | None:
        if self.cart_operation or self.product_name_hint or self.target_product_id or self.size is not None:
            return CartIntent(
                operation=self.cart_operation or "view",
                product_id=self.target_product_id,
                product_name_hint=self.product_name_hint or self.query,
                size=self.size,
                quantity=self.quantity or 1,
            )
        return None

    @property
    def order_action(self) -> OrderActionIntent | None:
        if self.order_action_type or self.order_id or self.recipient or self.phone or self.address:
            return OrderActionIntent(
                action_type=self.order_action_type or "CREATE_ORDER",
                order_id=self.order_id,
                recipient=self.recipient,
                phone=self.phone,
                address=self.address,
                note=self.note,
            )
        return None


class RouterDecision(UnifiedRouterPlan):
    """Router decision classifying user intent and pre-extracting intent slots."""
    pass
