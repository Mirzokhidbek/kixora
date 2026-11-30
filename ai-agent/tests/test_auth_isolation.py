import asyncio
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import uuid
import aiosqlite
import httpx
import pytest
import respx
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver

from agent.auth_context import (
    extract_auth_token,
    register_auth_token,
    resolve_auth_token,
    revoke_auth_token,
)
from agent.graph import create_agent
from agent.mcp_client import InProcessMCPClient
from agent.prompts import OrderActionIntent
from analytics.store import AnalyticsStore
from api.services.chat_service import execute_chat_turn, execute_confirm_action
from api.services.checkpoint_maintenance import prune_stale_guest_checkpoints
from rag.ingest import ingest_policies
from rag.retriever import PolicyRetriever
from schemas.contracts import ChatRequest, ConfirmRequest, UIActionType
from tests.test_agent_graph import MockStructuredLLM
from tests.test_rag import DeterministicFakeEmbeddingFunction


def _uuidv6_for_datetime(dt: datetime) -> str:
    """Constructs a deterministic UUIDv6 for a given UTC datetime."""
    gregorian_epoch = datetime(1582, 10, 15, tzinfo=timezone.utc)
    ticks = int((dt - gregorian_epoch).total_seconds() * 1e7)
    time_high_mid = (ticks >> 12) & ((1 << 48) - 1)
    time_low = ticks & 0xFFF
    ver_and_low = (0x6 << 12) | time_low
    clock_and_node = 0x8000_112233445566
    raw_int = (time_high_mid << 80) | (ver_and_low << 64) | clock_and_node
    return str(uuid.UUID(int=raw_int))


def test_auth_ref_lifecycle():
    jwt_secret_sample = "eyJhbGciOiJIUzI1NiJ9.LIVE_MEMBER_JWT_TOKEN.SIGNATURE_XYZ"
    ref = register_auth_token(jwt_secret_sample)
    assert ref and len(ref) >= 24
    assert ref != jwt_secret_sample
    assert resolve_auth_token(ref) == jwt_secret_sample
    assert extract_auth_token({"configurable": {"auth_ref": ref}}) == jwt_secret_sample

    revoke_auth_token(ref)
    assert resolve_auth_token(ref) is None
    assert extract_auth_token({"configurable": {"auth_ref": ref}}) == ""


@pytest.mark.asyncio
@respx.mock
async def test_auth_token_never_persisted_in_sqlite_checkpoints_and_resumes_with_fresh_ref(tmp_path):
    raw_jwt = "eyJhbGciOiJIUzI1NiJ9.ULTRA_SECRET_MEMBER_JWT_998877.SIG"
    checkpoints_path = tmp_path / "auth_checkpoints.db"
    analytics_path = tmp_path / "auth_analytics.db"
    chroma_dir = tmp_path / "auth_chroma"
    fake_ef = DeterministicFakeEmbeddingFunction()

    ingest_policies(chroma_dir=chroma_dir, embedding_function=fake_ef, collection_name="auth_pol")
    retriever = PolicyRetriever(chroma_dir=chroma_dir, embedding_function=fake_ef, collection_name="auth_pol")

    # 1. Mock authenticated /order/all and /order/create
    respx.get("http://localhost:3001/order/all").mock(
        return_value=httpx.Response(
            200,
            json=[{"_id": "ord_auth_1", "orderStatus": "PAID", "orderTotal": 140.0}],
        )
    )
    respx.post("http://localhost:3001/order/create").mock(
        return_value=httpx.Response(
            201,
            json={"_id": "ord_created_999", "orderTotal": 120.0, "orderStatus": "PENDING_PAYMENT"},
        )
    )

    analytics_store = AnalyticsStore(db_path=analytics_path)
    await analytics_store.init_db()

    async with AsyncSqliteSaver.from_conn_string(str(checkpoints_path)) as checkpointer:
        await checkpointer.setup()

        # Turn A: authenticated order lookup
        llm_order = MockStructuredLLM(intent="order")
        graph_order = create_agent(
            checkpointer=checkpointer,
            llm=llm_order,
            mcp_client=InProcessMCPClient(),
            policy_retriever=retriever,
        )
        req_order = ChatRequest(message="Where are my orders?", sessionId="auth_iso_1")
        resp_order = await execute_chat_turn(
            graph=graph_order,
            req=req_order,
            thread_id="member:user_42:auth_iso_1",
            auth_token=raw_jwt,
            user_id="user_42",
            analytics_store=analytics_store,
            thread_lock=asyncio.Lock(),
        )
        assert resp_order.ui_action == UIActionType.OPEN_ORDERS

        # Turn B: HITL CREATE_ORDER interrupt -> confirm resume with fresh auth_ref
        llm_action = MockStructuredLLM(
            intent="action",
            order_action=OrderActionIntent(
                action_type="CREATE_ORDER",
                recipient="Alisher",
                phone="+998901234567",
                address="Toshkent, Amir Temur 10",
            ),
        )
        graph_action = create_agent(
            checkpointer=checkpointer,
            llm=llm_action,
            mcp_client=InProcessMCPClient(),
            policy_retriever=retriever,
        )
        req_create = ChatRequest(
            message="Place order now",
            sessionId="auth_hitl_1",
            cartSnapshot=[{"productId": "prod_1", "quantity": 1, "price": 120.0, "size": 42}],
        )
        resp_interrupt = await execute_chat_turn(
            graph=graph_action,
            req=req_create,
            thread_id="member:user_42:auth_hitl_1",
            auth_token=raw_jwt,
            user_id="user_42",
            analytics_store=analytics_store,
            thread_lock=asyncio.Lock(),
        )
        assert resp_interrupt.requires_confirmation is True
        idem_key = resp_interrupt.ui_payload["idempotencyKey"]

        # Confirm with fresh auth_token (registered as a fresh auth_ref and revoked in finally)
        resp_confirm = await execute_confirm_action(
            graph=graph_action,
            req=ConfirmRequest(
                threadId="member:user_42:auth_hitl_1",
                idempotencyKey=idem_key,
                approved=True,
            ),
            auth_token=raw_jwt,
            user_id="user_42",
            thread_lock=asyncio.Lock(),
        )
        assert resp_confirm.ui_action == UIActionType.ORDER_UPDATED
        assert resp_confirm.ui_payload["orderId"] == "ord_created_999"

        # Inspect snapshot & verify any stored auth_ref was revoked cleanly
        snap = await graph_action.aget_state({"configurable": {"thread_id": "member:user_42:auth_hitl_1"}})
        assert raw_jwt not in str(snap.values)
        assert raw_jwt not in str(snap.config)
        meta_ref = (snap.metadata or {}).get("auth_ref") if isinstance(snap.metadata, dict) else None
        if meta_ref:
            assert resolve_auth_token(meta_ref) is None

    # Allow fire-and-forget analytics to flush
    await asyncio.sleep(0.05)

    # CRITICAL ASSERTION: 0 occurrences of raw JWT anywhere in raw SQLite checkpoints.db or analytics.db bytes
    raw_bytes = checkpoints_path.read_bytes()
    assert raw_jwt.encode("utf-8") not in raw_bytes
    assert b'"auth_token"' not in raw_bytes
    assert raw_jwt.encode("utf-8") not in analytics_path.read_bytes()


@pytest.mark.asyncio
async def test_prune_stale_guest_checkpoints_preserves_fresh_and_members(tmp_path):
    db_path = tmp_path / "ttl_test.db"

    async with AsyncSqliteSaver.from_conn_string(str(db_path)) as cp:
        await cp.setup()

    now = datetime.now(timezone.utc)
    stale_dt = now - timedelta(days=10)
    fresh_dt = now - timedelta(days=2)
    old_member_dt = now - timedelta(days=30)

    stale_guest_cp = _uuidv6_for_datetime(stale_dt)
    fresh_guest_cp = _uuidv6_for_datetime(fresh_dt)
    old_member_cp = _uuidv6_for_datetime(old_member_dt)

    async with aiosqlite.connect(str(db_path)) as db:
        for tid, cid, ts in [
            ("guest:stale_1", stale_guest_cp, stale_dt.isoformat()),
            ("guest:fresh_1", fresh_guest_cp, fresh_dt.isoformat()),
            ("member:u_99:vip_1", old_member_cp, old_member_dt.isoformat()),
        ]:
            await db.execute(
                "INSERT INTO checkpoints (thread_id, checkpoint_ns, checkpoint_id, parent_checkpoint_id, type, checkpoint, metadata) VALUES (?, '', ?, NULL, 'json', ?, '{}')",
                (tid, cid, json.dumps({"ts": ts}).encode("utf-8")),
            )
            await db.execute(
                "INSERT INTO writes (thread_id, checkpoint_ns, checkpoint_id, task_id, idx, channel, type, value) VALUES (?, '', ?, 't1', 0, 'messages', 'json', ?)",
                (tid, cid, b"{}"),
            )
        await db.commit()

    deleted = await prune_stale_guest_checkpoints(str(db_path), ttl_days=7)
    assert deleted == 2  # 1 checkpoint row + 1 write row for guest:stale_1

    async with aiosqlite.connect(str(db_path)) as db:
        remaining_cp = [
            r[0] for r in await (await db.execute("SELECT thread_id FROM checkpoints")).fetchall()
        ]
        remaining_writes = [
            r[0] for r in await (await db.execute("SELECT thread_id FROM writes")).fetchall()
        ]

    assert "guest:stale_1" not in remaining_cp
    assert "guest:stale_1" not in remaining_writes
    assert "guest:fresh_1" in remaining_cp
    assert "member:u_99:vip_1" in remaining_cp
