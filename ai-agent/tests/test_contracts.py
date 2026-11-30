import pytest
from pydantic import ValidationError

from schemas.contracts import (
    UIActionType,
    ProductCardDTO,
    CartSnapshotItem,
    ShippingInput,
    ConfirmActionPayload,
    ChatRequest,
    ChatResponse,
    ConfirmRequest,
)


def test_product_card_dto_mongo_id_alias():
    mongo_doc = {
        "_id": "673cf8b2496a75168e3a2b10",
        "productName": "Nike Air ZoomX Alpha",
        "productPrice": 185.0,
        "productCollection": "RUNNING",
        "productColors": ["Black", "Neon"],
        "productSizes": [40, 41, 42, 43],
        "productSizeStock": [
            {"size": 40, "count": 2},
            {"size": 41, "count": 0},
            {"size": 42, "count": 5},
        ],
        "productLeftCount": 7,
        "productImages": ["uploads/products/shoe1.png"],
        "productDesc": "Professional marathon running shoe",
        "productWeight": "210g",
        "ratingAvg": 4.9,
    }

    dto = ProductCardDTO.model_validate(mongo_doc)
    assert dto.id == "673cf8b2496a75168e3a2b10"
    assert dto.productName == "Nike Air ZoomX Alpha"
    assert dto.productPrice == 185.0
    assert dto.ratingAvg == 4.9

    # Test serialization by name and by alias
    dumped = dto.model_dump(by_alias=False)
    assert "id" in dumped
    assert dumped["id"] == "673cf8b2496a75168e3a2b10"
    assert dumped["productImages"] == ["uploads/products/shoe1.png"]

    dumped_alias = dto.model_dump(by_alias=True)
    assert "_id" in dumped_alias
    assert dumped_alias["_id"] == "673cf8b2496a75168e3a2b10"
    assert dumped_alias["productImages"] == ["uploads/products/shoe1.png"]
    assert dumped_alias["image_url"] == "uploads/products/shoe1.png"

    # Test image_url fallback and backslash/None sanitization
    dto_img_fallback = ProductCardDTO.model_validate({
        **mongo_doc,
        "productImages": None,
        "image_url": "public\\uploads\\products\\shoe2.png",
    })
    dumped_fb = dto_img_fallback.model_dump(by_alias=True)
    assert dumped_fb["productImages"] == ["public/uploads/products/shoe2.png"]
    assert dumped_fb["image_url"] == "public/uploads/products/shoe2.png"

    # Test direct population with 'id'
    dto_direct = ProductCardDTO.model_validate({**mongo_doc, "id": "direct_id_123", "_id": None})
    assert dto_direct.id == "direct_id_123"


def test_chat_response_serialization():
    resp = ChatResponse(
        chat_message="Mana siz so'ragan poyabzallar:",
        ui_action=UIActionType.SHOW_PRODUCTS,
        ui_payload={"count": 2, "items": [{"id": "p1"}]},
        sources=[{"source_file": "sizing.md", "section": "Yevropa Standart O'lchamlari"}],
        thread_id="thread_test_123",
        requires_confirmation=False,
    )

    dumped = resp.model_dump()
    assert dumped["chat_message"] == "Mana siz so'ragan poyabzallar:"
    assert dumped["ui_action"] == "SHOW_PRODUCTS"
    assert dumped["thread_id"] == "thread_test_123"
    assert dumped["requires_confirmation"] is False
    assert len(dumped["sources"]) == 1

    # Roundtrip test
    reconstructed = ChatResponse.model_validate(dumped)
    assert reconstructed.ui_action == UIActionType.SHOW_PRODUCTS


def test_confirm_action_payload_validation():
    payload = ConfirmActionPayload(
        actionType="CREATE_ORDER",
        summaryText="Nike Air ZoomX (EU 42) x 1 buyurtmasini tasdiqlaysizmi?",
        items=[{"productId": "prod123", "itemQuantity": 1, "itemSize": 42}],
        subtotal=185.0,
        deliveryFee=0.0,
        total=185.0,
        shipping={"recipient": "Ali", "phone": "+998901234567", "address": "Tashkent"},
        idempotencyKey="idem_key_abc_123",
    )

    dumped = payload.model_dump()
    assert dumped["actionType"] == "CREATE_ORDER"
    assert dumped["total"] == 185.0
    assert dumped["idempotencyKey"] == "idem_key_abc_123"

    # Invalid action type
    with pytest.raises(ValidationError):
        ConfirmActionPayload(
            actionType="INVALID_ACTION",  # type: ignore
            summaryText="test",
            idempotencyKey="k",
        )


def test_chat_request_and_cart_snapshot():
    cart_item = CartSnapshotItem(
        productId="p1",
        quantity=2,
        size=42,
        name="Classic Runner",
        price=120.0,
    )
    req = ChatRequest(
        message="Salom",
        session_id="sess_1",
        cart_snapshot=[cart_item],
        current_route="/products",
    )
    assert req.message == "Salom"
    assert len(req.cart_snapshot) == 1
    assert req.cart_snapshot[0].size == 42


def test_confirm_request():
    req = ConfirmRequest(
        thread_id="th_1",
        approved=True,
        idempotency_key="idemp_1",
    )
    assert req.approved is True
    assert req.idempotency_key == "idemp_1"
