import base64
import binascii
from enum import Enum
import re
from typing import Any, Literal
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_IMAGE_BASE64_CHARS = 1_500_000
MAX_RAW_IMAGE_INPUT_CHARS = 2_000_000
_ALLOWED_DATA_URL_RE = re.compile(r"^data:(image/(?:jpeg|png|webp));base64,", re.IGNORECASE)
_SAFE_INLINE_IMAGE_RE = re.compile(r"^data:image/(?:jpeg|png|webp|gif);base64,", re.IGNORECASE)
_URL_SCHEME_RE = re.compile(r"^[a-z][a-z0-9+.-]*:", re.IGNORECASE)
_CLEAN_B64_RE = re.compile(r"^[A-Za-z0-9+/]+={0,2}$")
_PHONE_RE = re.compile(r"^\+?[0-9\s()-]{5,24}$")


class UIActionType(str, Enum):
    SHOW_PRODUCTS = "SHOW_PRODUCTS"
    OPEN_PRODUCT_DETAIL = "OPEN_PRODUCT_DETAIL"
    COMPARE_PRODUCTS = "COMPARE_PRODUCTS"
    ADD_TO_CART = "ADD_TO_CART"
    OPEN_CART = "OPEN_CART"
    OPEN_ORDERS = "OPEN_ORDERS"
    SHOW_CONFIRM_MODAL = "SHOW_CONFIRM_MODAL"
    SHOW_POLICY_CARD = "SHOW_POLICY_CARD"
    OPEN_AUTH_MODAL = "OPEN_AUTH_MODAL"
    ORDER_UPDATED = "ORDER_UPDATED"
    NONE = "NONE"


def _normalize_image_path(value: Any) -> str:
    """Normalizes product image paths and blocks unsafe URI schemes or traversal segments."""
    if not isinstance(value, str):
        return ""
    cleaned = value.strip()
    if not cleaned:
        return ""
    if cleaned.startswith(("http://", "https://", "blob:")) or _SAFE_INLINE_IMAGE_RE.match(cleaned):
        return cleaned
    if _URL_SCHEME_RE.match(cleaned) or ".." in cleaned.replace("\\", "/").split("/"):
        return ""
    return cleaned.replace("\\", "/")


class ProductCardDTO(BaseModel):
    id: str = Field(alias="_id")
    productName: str
    productPrice: float
    productCollection: str
    productColors: list[str] = Field(default_factory=list)
    productSizes: list[int] = Field(default_factory=list)
    productSizeStock: list[dict[str, Any]] = Field(default_factory=list)
    productLeftCount: int = 0
    productImages: list[str] = Field(default_factory=list)
    image_url: str | None = None
    productDesc: str | None = None
    productMaterial: str | None = None
    productMidsole: str | None = None
    productOutsole: str | None = None
    productWeight: str | None = None
    ratingAvg: float | None = 0.0
    reviewCount: int | None = 0
    aiBadge: str | None = None

    model_config = ConfigDict(
        populate_by_name=True,
        serialize_by_alias=False,
    )

    @classmethod
    def model_validate(cls, obj: Any, *args: Any, **kwargs: Any) -> "ProductCardDTO":
        if isinstance(obj, dict):
            obj_copy = dict(obj)
            if ("_id" not in obj_copy or obj_copy["_id"] is None) and "id" in obj_copy and obj_copy["id"] is not None:
                obj_copy["_id"] = str(obj_copy["id"])
            elif ("id" not in obj_copy or obj_copy["id"] is None) and "_id" in obj_copy and obj_copy["_id"] is not None:
                obj_copy["id"] = str(obj_copy["_id"])

            raw_images = obj_copy.get("productImages")
            normalized_images: list[str] = []
            if isinstance(raw_images, str):
                img = _normalize_image_path(raw_images)
                if img:
                    normalized_images.append(img)
            elif isinstance(raw_images, (list, tuple)):
                for item in raw_images:
                    img = _normalize_image_path(item)
                    if img:
                        normalized_images.append(img)

            single_url = _normalize_image_path(
                obj_copy.get("image_url") or obj_copy.get("productImage")
            )
            if not normalized_images and single_url:
                normalized_images.append(single_url)

            obj_copy["productImages"] = normalized_images
            if "image_url" in obj_copy:
                obj_copy["image_url"] = single_url or None
            elif not obj_copy.get("image_url") and normalized_images:
                obj_copy["image_url"] = normalized_images[0]

            return super().model_validate(obj_copy, *args, **kwargs)
        return super().model_validate(obj, *args, **kwargs)


class CartSnapshotItem(BaseModel):
    productId: str = Field(min_length=1, max_length=64)
    quantity: int = Field(ge=1, le=20)
    size: int | None = Field(default=None, ge=10, le=60)
    color: str | None = Field(default=None, max_length=30)
    name: str | None = Field(default=None, max_length=120)
    price: float | None = Field(default=None, ge=0.0, le=100_000.0)


class ShippingInput(BaseModel):
    recipient: str = Field(min_length=2, max_length=80)
    phone: str
    address: str = Field(min_length=5, max_length=300)
    note: str | None = Field(default="", max_length=300)

    @field_validator("recipient", "address")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        cleaned = (value or "").strip()
        if not _PHONE_RE.match(cleaned):
            raise ValueError("Invalid shipping phone number")
        return cleaned


class ConfirmActionPayload(BaseModel):
    actionType: Literal["CREATE_ORDER", "CANCEL_ORDER"]
    summaryText: str
    items: list[dict[str, Any]] = Field(default_factory=list)
    subtotal: float | None = None
    deliveryFee: float | None = None
    total: float | None = None
    shipping: dict[str, Any] | None = None
    orderId: str | None = None
    idempotencyKey: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: str = Field(
        min_length=1,
        max_length=128,
        validation_alias=AliasChoices("session_id", "sessionId"),
    )
    cart_snapshot: list[CartSnapshotItem] = Field(
        default_factory=list,
        max_length=50,
        validation_alias=AliasChoices("cart_snapshot", "cartSnapshot"),
    )
    current_route: str = Field(
        default="/",
        max_length=256,
        validation_alias=AliasChoices("current_route", "currentRoute"),
    )
    image_base64: str | None = Field(
        default=None,
        validation_alias=AliasChoices("image_base64", "imageBase64"),
    )
    image_mime_type: Literal["image/jpeg", "image/png", "image/webp"] | None = Field(
        default=None,
        validation_alias=AliasChoices("image_mime_type", "imageMimeType"),
    )

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("message", "session_id")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("image_base64")
    @classmethod
    def validate_image_base64(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if len(value) > MAX_RAW_IMAGE_INPUT_CHARS:
            raise ValueError(f"image_base64 exceeds maximum allowed length of {MAX_RAW_IMAGE_INPUT_CHARS} chars")
        trimmed = value.strip()
        if not trimmed:
            return None

        match = _ALLOWED_DATA_URL_RE.match(trimmed)
        if trimmed.startswith("data:") and not match:
            raise ValueError("Unsupported data URL MIME type. Allowed: image/jpeg, image/png, image/webp")
        if match:
            trimmed = trimmed[match.end():]

        cleaned = re.sub(r"\s+", "", trimmed)
        if len(cleaned) < 4 or len(cleaned) > MAX_IMAGE_BASE64_CHARS:
            raise ValueError(f"image_base64 length must be between 4 and {MAX_IMAGE_BASE64_CHARS} characters")
        if len(cleaned) % 4 != 0 or not _CLEAN_B64_RE.match(cleaned):
            raise ValueError("image_base64 must contain valid base64 data")
        try:
            decoded = base64.b64decode(cleaned, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("image_base64 failed strict base64 decoding") from exc
        if decoded.lstrip()[:1] == b"<":
            raise ValueError("Markup content is not permitted inside uploaded images")
        return cleaned

    @model_validator(mode="after")
    def validate_image_pair(self) -> "ChatRequest":
        if self.image_base64 and not self.image_mime_type:
            raise ValueError("image_mime_type is required when image_base64 is provided")
        if self.image_mime_type and not self.image_base64:
            raise ValueError("image_base64 is required when image_mime_type is provided")
        return self


class ChatResponse(BaseModel):
    chat_message: str
    ui_action: UIActionType
    ui_payload: dict[str, Any] | None = None
    sources: list[dict[str, Any]] = Field(default_factory=list)
    thread_id: str
    requires_confirmation: bool = False


class ConfirmRequest(BaseModel):
    thread_id: str = Field(
        min_length=1,
        max_length=128,
        validation_alias=AliasChoices("thread_id", "threadId"),
    )
    approved: bool
    idempotency_key: str = Field(
        min_length=1,
        max_length=128,
        validation_alias=AliasChoices("idempotency_key", "idempotencyKey"),
    )
