from typing import Any
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from schemas.contracts import ChatRequest, ChatResponse
from api.dependencies import (
    get_agent_graph,
    get_analytics_store,
    get_auth_token,
    get_canonical_thread_id,
    get_lock_manager,
    get_user_id,
    verify_internal_secret,
)
from api.services.chat_service import execute_chat_turn
from api.services.lock_manager import LockManager
from api.services.sse_streamer import stream_agent_response

router = APIRouter(tags=["Chat"])


@router.post("/internal/ai/chat", response_model=ChatResponse)
async def chat_endpoint(
    req: ChatRequest,
    _: str = Depends(verify_internal_secret),
    user_id: str = Depends(get_user_id),
    auth_token: str = Depends(get_auth_token),
    graph: Any = Depends(get_agent_graph),
    analytics_store: Any = Depends(get_analytics_store),
    lock_manager: LockManager = Depends(get_lock_manager),
) -> ChatResponse:
    """
    Main conversational endpoint. Routes user messages through LangGraph.
    Suspends at interrupt() for orders and returns confirmation payload.
    """
    thread_id = get_canonical_thread_id(user_id=user_id, session_id=req.session_id)
    thread_lock = await lock_manager.get_lock(thread_id)

    return await execute_chat_turn(
        graph=graph,
        req=req,
        thread_id=thread_id,
        auth_token=auth_token,
        user_id=user_id,
        analytics_store=analytics_store,
        thread_lock=thread_lock,
    )


@router.post("/internal/ai/chat/stream")
async def chat_stream_endpoint(
    req: ChatRequest,
    _: str = Depends(verify_internal_secret),
    user_id: str = Depends(get_user_id),
    auth_token: str = Depends(get_auth_token),
    graph: Any = Depends(get_agent_graph),
    analytics_store: Any = Depends(get_analytics_store),
    lock_manager: LockManager = Depends(get_lock_manager),
) -> StreamingResponse:
    """
    Server-Sent Events (SSE) streaming endpoint.
    Emits typed events:
      - status: stage progress updates ("routing", "searching", "checking_policy", etc.)
      - token: streamed text delta from respond_node
      - done: final ChatResponse payload
      - error: graceful error messages
    """
    thread_id = get_canonical_thread_id(user_id=user_id, session_id=req.session_id)
    thread_lock = await lock_manager.get_lock(thread_id)

    return StreamingResponse(
        stream_agent_response(
            graph=graph,
            req=req,
            thread_id=thread_id,
            auth_token=auth_token,
            user_id=user_id,
            analytics_store=analytics_store,
            thread_lock=thread_lock,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
