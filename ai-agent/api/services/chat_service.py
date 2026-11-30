import asyncio
import logging
import time
from typing import Any
from fastapi import HTTPException, status
from langchain_core.messages import HumanMessage
from langgraph.types import Command

from schemas.contracts import ChatRequest, ChatResponse, ConfirmRequest, UIActionType
from api.services.response_mapper import (
    build_rate_limit_response,
    extract_last_ai_message_text,
    extract_message_text,
    is_rate_limit_error,
    parse_ui_action,
    record_chat_analytics,
)
from api.services.turn_context import prepare_turn_context

logger = logging.getLogger("kixora-ai-gateway.chat")

__all__ = [
    "execute_chat_turn",
    "execute_confirm_action",
    "extract_message_text",
    "is_rate_limit_error",
    "record_chat_analytics",
]


async def execute_chat_turn(
    graph: Any,
    req: ChatRequest,
    thread_id: str,
    auth_token: str,
    user_id: str,
    analytics_store: Any,
    thread_lock: asyncio.Lock,
) -> ChatResponse:
    """Executes one conversational turn through LangGraph under a per-thread lock."""
    start_time = time.perf_counter()
    ctx = prepare_turn_context(
        thread_id=thread_id,
        user_id=user_id,
        auth_token=auth_token,
        req=req,
    )

    async with thread_lock:
        try:
            res = await graph.ainvoke(
                {
                    "messages": [HumanMessage(content=req.message)],
                    "cart_snapshot": ctx.cart_data,
                    "current_route": req.current_route,
                },
                config=ctx.config,
            )
        except Exception as exc:
            if is_rate_limit_error(exc):
                logger.warning(f"Rate limit or timeout caught during chat invocation: {exc}")
                return build_rate_limit_response(thread_id)
            raise
        finally:
            ctx.cleanup()

        state_snapshot = await graph.aget_state(ctx.config)
        if state_snapshot.tasks and state_snapshot.tasks[0].interrupts:
            interrupt_val = state_snapshot.tasks[0].interrupts[0].value
            summary = interrupt_val.get("summaryText", "Please confirm the action.")
            latency_ms = int((time.perf_counter() - start_time) * 1000)
            record_chat_analytics(
                store_or_app=analytics_store,
                intent="action",
                ui_action=UIActionType.SHOW_CONFIRM_MODAL.value,
                ui_payload=interrupt_val,
                latency_ms=latency_ms,
                is_authenticated=bool(auth_token),
            )
            return ChatResponse(
                chat_message=summary,
                ui_action=UIActionType.SHOW_CONFIRM_MODAL,
                ui_payload=interrupt_val,
                sources=[],
                thread_id=thread_id,
                requires_confirmation=True,
            )

        last_message = extract_last_ai_message_text(res.get("messages", []))
        action_type = parse_ui_action(res.get("ui_action", "NONE"))
        latency_ms = int((time.perf_counter() - start_time) * 1000)

        record_chat_analytics(
            store_or_app=analytics_store,
            intent=res.get("intent", "product"),
            ui_action=action_type.value,
            ui_payload=res.get("ui_payload"),
            latency_ms=latency_ms,
            is_authenticated=bool(auth_token),
        )

        return ChatResponse(
            chat_message=last_message or "How may I assist you today?",
            ui_action=action_type,
            ui_payload=res.get("ui_payload"),
            sources=res.get("sources", []),
            thread_id=thread_id,
            requires_confirmation=False,
        )


async def execute_confirm_action(
    graph: Any,
    req: ConfirmRequest,
    auth_token: str,
    user_id: str,
    thread_lock: asyncio.Lock,
) -> ChatResponse:
    """Resumes an interrupt-halted HITL action with strict ownership and token verification."""
    if not user_id or user_id == "guest":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guest users cannot confirm order actions.",
        )

    expected_prefix = f"member:{user_id}:"
    if not req.thread_id.startswith(expected_prefix):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized: This conversation does not belong to your account.",
        )

    if not auth_token or not auth_token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is required to confirm this action.",
        )

    ctx = prepare_turn_context(
        thread_id=req.thread_id,
        user_id=user_id,
        auth_token=auth_token,
    )

    async with thread_lock:
        try:
            state_snapshot = await graph.aget_state(ctx.config)
            if not (state_snapshot.tasks and state_snapshot.tasks[0].interrupts):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="There is no active action awaiting confirmation in this conversation.",
                )

            try:
                res = await graph.ainvoke(
                    Command(
                        resume={
                            "approved": req.approved,
                            "idempotency_key": req.idempotency_key,
                        }
                    ),
                    config=ctx.config,
                )
            except Exception as exc:
                if is_rate_limit_error(exc):
                    logger.warning(f"Rate limit or timeout caught during confirm invocation: {exc}")
                    return build_rate_limit_response(req.thread_id)
                raise
        finally:
            ctx.cleanup()

        last_message = extract_last_ai_message_text(res.get("messages", []))
        action_type = parse_ui_action(res.get("ui_action", "NONE"))

        return ChatResponse(
            chat_message=last_message or "Action completed.",
            ui_action=action_type,
            ui_payload=res.get("ui_payload"),
            sources=res.get("sources", []),
            thread_id=req.thread_id,
            requires_confirmation=False,
        )
