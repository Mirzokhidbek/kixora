import asyncio
import json
import logging
import time
from typing import Any, AsyncGenerator
from langchain_core.messages import HumanMessage

from schemas.contracts import ChatRequest, UIActionType
from api.services.response_mapper import (
    extract_last_ai_message_text,
    extract_message_text,
    is_rate_limit_error,
    parse_ui_action,
    record_chat_analytics,
)
from api.services.turn_context import prepare_turn_context

logger = logging.getLogger("kixora-ai-gateway.sse")

STAGE_LABELS = {
    "router": ("routing", "Analyzing your request..."),
    "product": ("searching", "Searching catalog and stock..."),
    "policy": ("checking_policy", "Checking store policies..."),
    "order": ("checking_orders", "Checking your orders..."),
    "cart": ("checking_cart", "Checking your shopping bag..."),
    "action": ("preparing_action", "Preparing order details..."),
    "respond": ("writing", "Writing response..."),
    "chitchat": ("writing", "Writing response..."),
    "handoff": ("writing", "Writing response..."),
}


def format_sse(event: str, data: Any) -> str:
    """Formats an event and data dictionary as a standard SSE frame."""
    payload = json.dumps(data, ensure_ascii=False) if not isinstance(data, str) else data
    return f"event: {event}\ndata: {payload}\n\n"


async def stream_agent_response(
    graph: Any,
    req: ChatRequest,
    thread_id: str,
    auth_token: str,
    user_id: str,
    analytics_store: Any,
    thread_lock: asyncio.Lock,
) -> AsyncGenerator[str, None]:
    """Server-Sent Events generator streaming tokens, stages, and verified UI actions under lock."""
    has_image = bool(req.image_base64 and req.image_mime_type)
    ctx = prepare_turn_context(
        thread_id=thread_id,
        user_id=user_id,
        auth_token=auth_token,
        req=req,
    )

    accumulated_tokens: list[str] = []
    last_emitted_stage: str | None = None
    pending_ui_action: dict[str, Any] | None = None

    async with thread_lock:
        start_stream_time = time.perf_counter()
        try:
            if has_image:
                last_emitted_stage = "analyzing_image"
                yield format_sse("status", {"stage": "analyzing_image", "label": "Analyzing your shoe photo..."})

            async for ev in graph.astream_events(
                {
                    "messages": [HumanMessage(content=req.message)],
                    "cart_snapshot": ctx.cart_data,
                    "current_route": req.current_route,
                },
                config=ctx.config,
                version="v2",
            ):
                ev_type = ev.get("event")
                ev_name = ev.get("name")
                metadata = ev.get("metadata", {}) or {}
                node_name = metadata.get("langgraph_node") or ev_name

                if ev_type == "on_chain_start" and node_name in STAGE_LABELS:
                    stage, label = STAGE_LABELS[node_name]
                    if node_name == "router" and has_image and last_emitted_stage == "analyzing_image":
                        continue
                    if stage != last_emitted_stage:
                        last_emitted_stage = stage
                        yield format_sse("status", {"stage": stage, "label": label})

                elif ev_type == "on_chat_model_stream":
                    tags = ev.get("tags") or []
                    if node_name == "respond" or "final_response" in tags:
                        chunk = ev.get("data", {}).get("chunk")
                        delta = getattr(chunk, "content", None) if chunk else None
                        delta_text = extract_message_text(delta) if isinstance(delta, (list, str)) else ""
                        if delta_text:
                            accumulated_tokens.append(delta_text)
                            yield format_sse("token", {"delta": delta_text})

                elif ev_type == "on_chain_end" and node_name in ("product", "cart", "order", "policy", "action"):
                    node_output = ev.get("data", {}).get("output")
                    if isinstance(node_output, dict):
                        action_val = node_output.get("ui_action")
                        if action_val and action_val != "NONE" and pending_ui_action is None:
                            pending_ui_action = {
                                "ui_action": action_val,
                                "ui_payload": node_output.get("ui_payload"),
                                "thread_id": thread_id,
                            }

            state_snapshot = await graph.aget_state(ctx.config)

            if state_snapshot.tasks and state_snapshot.tasks[0].interrupts:
                interrupt_val = state_snapshot.tasks[0].interrupts[0].value
                summary = interrupt_val.get("summaryText", "Please confirm the action.")
                if not accumulated_tokens:
                    accumulated_tokens.append(summary)
                    yield format_sse("token", {"delta": summary})

                done_payload = {
                    "chat_message": summary,
                    "ui_action": UIActionType.SHOW_CONFIRM_MODAL.value,
                    "ui_payload": interrupt_val,
                    "sources": [],
                    "thread_id": thread_id,
                    "requires_confirmation": True,
                }
                latency_ms = int((time.perf_counter() - start_stream_time) * 1000)
                record_chat_analytics(
                    store_or_app=analytics_store,
                    intent="action",
                    ui_action=UIActionType.SHOW_CONFIRM_MODAL.value,
                    ui_payload=interrupt_val,
                    latency_ms=latency_ms,
                    is_authenticated=bool(auth_token),
                )
                yield format_sse("done", done_payload)
                return

            final_values = state_snapshot.values or {}
            last_message = extract_last_ai_message_text(final_values.get("messages", []))

            if not accumulated_tokens and last_message:
                accumulated_tokens.append(last_message)
                yield format_sse("token", {"delta": last_message})

            action_type = parse_ui_action(final_values.get("ui_action", "NONE"))
            if pending_ui_action and action_type != UIActionType.NONE:
                yield format_sse("ui_action", pending_ui_action)

            done_payload = {
                "chat_message": last_message or "".join(accumulated_tokens) or "How may I assist you today?",
                "ui_action": action_type.value,
                "ui_payload": final_values.get("ui_payload"),
                "sources": final_values.get("sources", []),
                "thread_id": thread_id,
                "requires_confirmation": False,
            }
            latency_ms = int((time.perf_counter() - start_stream_time) * 1000)
            record_chat_analytics(
                store_or_app=analytics_store,
                intent=final_values.get("intent", "product"),
                ui_action=action_type.value,
                ui_payload=final_values.get("ui_payload"),
                latency_ms=latency_ms,
                is_authenticated=bool(auth_token),
            )
            yield format_sse("done", done_payload)

        except asyncio.CancelledError:
            logger.info(f"Client disconnected mid-stream for thread {thread_id}")
            raise
        except Exception as exc:
            logger.error(f"Error during SSE stream for thread {thread_id}: {exc}", exc_info=True)
            err_msg = (
                "We are currently experiencing high request volumes. Please try again shortly."
                if is_rate_limit_error(exc)
                else "An unexpected system error occurred. Please try again later."
            )
            yield format_sse("error", {"message": err_msg})
        finally:
            ctx.cleanup()
