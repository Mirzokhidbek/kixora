from dataclasses import dataclass
from typing import Any

from agent.auth_context import register_auth_token, revoke_auth_token
from agent.nodes.vision import clear_transient_image, register_transient_image
from schemas.contracts import ChatRequest


@dataclass
class TurnContext:
    """Ephemeral per-turn request context keeping secrets and images out of checkpoints."""

    thread_id: str
    auth_ref: str
    vision_ref: str | None
    config: dict[str, Any]
    cart_data: list[dict[str, Any]]

    def cleanup(self) -> None:
        clear_transient_image(self.vision_ref)
        revoke_auth_token(self.auth_ref)


def prepare_turn_context(
    *,
    thread_id: str,
    user_id: str,
    auth_token: str,
    req: ChatRequest | None = None,
) -> TurnContext:
    """Registers transient auth/image refs and builds RunnableConfig for a single graph turn."""
    auth_ref = register_auth_token(auth_token)
    configurable: dict[str, Any] = {
        "thread_id": thread_id,
        "user_id": user_id,
    }
    if auth_ref:
        configurable["auth_ref"] = auth_ref

    vision_ref: str | None = None
    cart_data: list[dict[str, Any]] = []
    if req is not None:
        if req.image_base64 and req.image_mime_type:
            vision_ref = register_transient_image(req.image_base64, req.image_mime_type)
            configurable["vision_ref"] = vision_ref
        cart_data = [item.model_dump() for item in req.cart_snapshot]

    return TurnContext(
        thread_id=thread_id,
        auth_ref=auth_ref,
        vision_ref=vision_ref,
        config={"configurable": configurable},
        cart_data=cart_data,
    )
