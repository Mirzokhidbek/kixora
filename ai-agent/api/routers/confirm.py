from typing import Any
from fastapi import APIRouter, Depends

from schemas.contracts import ConfirmRequest, ChatResponse
from api.dependencies import (
    get_agent_graph,
    get_auth_token,
    get_lock_manager,
    get_user_id,
    verify_internal_secret,
)
from api.services.chat_service import execute_confirm_action
from api.services.lock_manager import LockManager

router = APIRouter(tags=["Confirm"])


@router.post("/internal/ai/confirm", response_model=ChatResponse)
async def confirm_endpoint(
    req: ConfirmRequest,
    _: str = Depends(verify_internal_secret),
    user_id: str = Depends(get_user_id),
    auth_token: str = Depends(get_auth_token),
    graph: Any = Depends(get_agent_graph),
    lock_manager: LockManager = Depends(get_lock_manager),
) -> ChatResponse:
    """
    Resumes a paused Human-In-The-Loop action (CREATE_ORDER or CANCEL_ORDER).
    Enforces user ownership, prevents duplicate resumes, and validates idempotency keys.
    """
    thread_lock = await lock_manager.get_lock(req.thread_id)

    return await execute_confirm_action(
        graph=graph,
        req=req,
        auth_token=auth_token,
        user_id=user_id,
        thread_lock=thread_lock,
    )
