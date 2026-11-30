from typing import Any
import pytest
import respx
import httpx
from httpx import ASGITransport
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import MemorySaver

from schemas.contracts import (
    ConfirmActionPayload,
    UIActionType,
)
from agent.graph import create_agent
from agent.mcp_client import InProcessMCPClient
from agent.prompts import (
    OrderActionIntent,
    ProductSearchQuery,
    RouterDecision,
)
from api.main import app
from tests.test_agent_graph import MockStructuredLLM
from tests.test_rag import DeterministicFakeEmbeddingFunction
from rag.retriever import PolicyRetriever


@pytest.fixture
def test_retriever(tmp_path):
    chroma_dir = tmp_path / "mock_chroma_api"
    chroma_dir.mkdir(parents=True, exist_ok=True)
    fake_ef = DeterministicFakeEmbeddingFunction()

    from rag.ingest import ingest_policies
    ingest_policies(chroma_dir=chroma_dir, embedding_function=fake_ef, collection_name="test_api_policies")

    return PolicyRetriever(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        similarity_threshold=0.75,
        collection_name="test_api_policies",
    )


SECRET_HEADER = {"X-Internal-Secret": "kixora_internal_agent_secret_2026"}


@pytest.mark.asyncio
async def test_health_check_auth():
    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Missing secret -> 403
        r_fail = await client.get("/internal/ai/health")
        assert r_fail.status_code == 403

        # Invalid secret -> 403
        r_bad = await client.get("/internal/ai/health", headers={"X-Internal-Secret": "wrong_secret"})
        assert r_bad.status_code == 403

        # Valid secret -> 200
        r_ok = await client.get("/internal/ai/health", headers=SECRET_HEADER)
        assert r_ok.status_code == 200
        data = r_ok.json()
        assert data["status"] == "healthy"
        assert "graph_ready" in data
        assert "policies_count" in data
        assert "analytics_ready" in data
        assert "mcp_mode" in data

        # Readiness endpoint
        r_ready = await client.get("/internal/ai/ready", headers=SECRET_HEADER)
        assert r_ready.status_code == 200

        # Unauthenticated /healthz probe
        r_hz = await client.get("/healthz")
        assert r_hz.status_code == 200
        assert r_hz.json() == {"status": "ok", "service": "kixora-ai-agent"}


@pytest.mark.asyncio
@respx.mock
async def test_chat_product_search(test_retriever):
    catalog_items = [
        {
            "_id": "shoe_gateway_1",
            "productName": "Kixora Velocity",
            "productPrice": 140.0,
            "productCollection": "RUNNING",
            "productLeftCount": 8,
            "productSizes": [42],
            "productImages": ["/img/velocity.png"],
        }
    ]
    respx.get("http://localhost:3001/product/all").mock(
        return_value=httpx.Response(200, json=catalog_items)
    )

    llm = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(query="Velocity", collection="RUNNING"),
    )
    mcp = InProcessMCPClient()
    graph = create_agent(checkpointer=MemorySaver(), llm=llm, mcp_client=mcp, policy_retriever=test_retriever)
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "message": "Velocity yugurish poyabzali bormi?",
            "sessionId": "sess_101",
            "cartSnapshot": [],
            "currentRoute": "/",
        }
        resp = await client.post(
            "/internal/ai/chat",
            json=payload,
            headers={**SECRET_HEADER, "X-Kixora-User-Id": "guest"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["ui_action"] == UIActionType.SHOW_PRODUCTS.value
        assert data["thread_id"] == "guest:sess_101"
        assert len(data["ui_payload"]["products"]) == 1
        assert data["ui_payload"]["products"][0]["id"] == "shoe_gateway_1"
        assert not data["requires_confirmation"]


@pytest.mark.asyncio
@respx.mock
async def test_full_hitl_confirm_cycle(test_retriever):
    """
    Tests the complete HITL cycle through the API:
    1. Chat turn triggers CREATE_ORDER and pauses at SHOW_CONFIRM_MODAL.
    2. Confirm by guest -> 403 Forbidden.
    3. Confirm by wrong user -> 403 Forbidden.
    4. Confirm by authorized owner -> 200 OK and ORDER_UPDATED.
    5. Duplicate confirm call -> 409 Conflict.
    """
    created_order = {
        "_id": "order_gateway_888",
        "orderTotal": 120.0,
        "orderDelivery": 0.0,
        "orderStatus": "PENDING_PAYMENT",
    }
    respx.post("http://localhost:3001/order/create").mock(
        return_value=httpx.Response(201, json=created_order)
    )

    llm = MockStructuredLLM(
        intent="action",
        order_action=OrderActionIntent(
            action_type="CREATE_ORDER",
            recipient="Nodir",
            phone="+998901112233",
            address="Samarqand",
        ),
    )
    mcp = InProcessMCPClient()
    graph = create_agent(checkpointer=MemorySaver(), llm=llm, mcp_client=mcp, policy_retriever=test_retriever)
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Step 1: User sends order request
        chat_payload = {
            "message": "Buyurtmani rasmiylashtir",
            "sessionId": "sess_hitl_9",
            "cartSnapshot": [
                {"productId": "prod_gt_1", "quantity": 1, "price": 120.0, "size": 42}
            ],
            "currentRoute": "/bag",
        }
        user_headers = {
            **SECRET_HEADER,
            "X-Kixora-User-Id": "user_nodir_1",
            "Authorization": "Bearer token_nodir_abc",
        }

        chat_resp = await client.post("/internal/ai/chat", json=chat_payload, headers=user_headers)
        assert chat_resp.status_code == 200
        chat_data = chat_resp.json()

        assert chat_data["ui_action"] == UIActionType.SHOW_CONFIRM_MODAL.value
        assert chat_data["requires_confirmation"] is True
        thread_id = chat_data["thread_id"]
        assert thread_id == "member:user_nodir_1:sess_hitl_9"
        idempotency_key = chat_data["ui_payload"]["idempotencyKey"]

        # Step 2: Guest tries to confirm -> 403
        confirm_payload = {
            "threadId": thread_id,
            "approved": True,
            "idempotencyKey": idempotency_key,
        }
        res_guest = await client.post(
            "/internal/ai/confirm",
            json=confirm_payload,
            headers={**SECRET_HEADER, "X-Kixora-User-Id": "guest"},
        )
        assert res_guest.status_code == 403

        # Step 3: Wrong user tries to confirm -> 403
        res_wrong = await client.post(
            "/internal/ai/confirm",
            json=confirm_payload,
            headers={**SECRET_HEADER, "X-Kixora-User-Id": "attacker_user_2"},
        )
        assert res_wrong.status_code == 403

        # Step 4: Correct owner confirms -> 200 OK
        res_confirm = await client.post(
            "/internal/ai/confirm",
            json=confirm_payload,
            headers=user_headers,
        )
        assert res_confirm.status_code == 200
        confirm_data = res_confirm.json()
        assert confirm_data["ui_action"] == UIActionType.ORDER_UPDATED.value
        assert confirm_data["ui_payload"]["orderId"] == "order_gateway_888"
        assert not confirm_data["requires_confirmation"]

        # Step 5: Duplicate resume attempt on already resumed thread -> 409 Conflict
        res_dup = await client.post(
            "/internal/ai/confirm",
            json=confirm_payload,
            headers=user_headers,
        )
        assert res_dup.status_code == 409


@pytest.mark.asyncio
async def test_gemini_rate_limit_fallback():
    """Simulates Gemini 429 RESOURCE_EXHAUSTED and verifies friendly Uzbek message is returned."""
    class FailingLLM:
        def with_structured_output(self, schema_cls):
            raise Exception("429 Resource exhausted: Quota exceeded for quota metric")
        async def ainvoke(self, messages, **kwargs):
            raise Exception("429 Resource exhausted: Quota exceeded for quota metric")

    graph = create_agent(checkpointer=MemorySaver(), llm=FailingLLM(), mcp_client=InProcessMCPClient())
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/internal/ai/chat",
            json={"message": "Salom", "sessionId": "rate_limit_sess"},
            headers=SECRET_HEADER,
        )
        assert resp.status_code in (200, 503)
        data = resp.json()
        assert "high request volumes" in data["chat_message"].lower()


def parse_sse_events(sse_text: str) -> list[tuple[str, dict]]:
    """Helper to parse raw SSE text into a list of (event_name, data_dict)."""
    import json
    events = []
    blocks = sse_text.strip().split("\n\n")
    for block in blocks:
        if not block.strip():
            continue
        event_name = "message"
        data_str = ""
        for line in block.strip().split("\n"):
            if line.startswith("event:"):
                event_name = line.replace("event:", "").strip()
            elif line.startswith("data:"):
                val = line.replace("data:", "").strip()
                data_str = f"{data_str}\n{val}".strip()
        try:
            data = json.loads(data_str)
        except Exception:
            data = {"raw": data_str}
        events.append((event_name, data))
    return events


@pytest.mark.asyncio
async def test_chat_stream_auth():
    """Verify POST /internal/ai/chat/stream enforces 403 without valid X-Internal-Secret."""
    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Missing secret -> 403
        r_fail = await client.post(
            "/internal/ai/chat/stream",
            json={"message": "salom", "sessionId": "s_stream_1"},
        )
        assert r_fail.status_code == 403

        # Invalid secret -> 403
        r_bad = await client.post(
            "/internal/ai/chat/stream",
            json={"message": "salom", "sessionId": "s_stream_1"},
            headers={"X-Internal-Secret": "wrong_secret"},
        )
        assert r_bad.status_code == 403


@pytest.mark.asyncio
@respx.mock
async def test_chat_stream_product_search(test_retriever):
    """Verify SSE event order (status -> token -> done) with valid ChatResponse and no leaked JSON."""
    catalog_items = [
        {
            "_id": "shoe_gateway_1",
            "productName": "Kixora Velocity",
            "productPrice": 140.0,
            "productCollection": "RUNNING",
            "productLeftCount": 8,
            "productSizes": [42],
            "productImages": ["/img/velocity.png"],
        }
    ]
    respx.get("http://localhost:3001/product/all").mock(
        return_value=httpx.Response(200, json=catalog_items)
    )

    llm = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(query="Velocity", collection="RUNNING"),
    )
    mcp = InProcessMCPClient()
    graph = create_agent(checkpointer=MemorySaver(), llm=llm, mcp_client=mcp, policy_retriever=test_retriever)
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "message": "Velocity yugurish poyabzali bormi?",
            "sessionId": "sess_stream_101",
            "cartSnapshot": [],
            "currentRoute": "/",
        }
        resp = await client.post(
            "/internal/ai/chat/stream",
            json=payload,
            headers=SECRET_HEADER,
        )
        assert resp.status_code == 200
        assert "text/event-stream" in resp.headers.get("content-type", "")

        events = parse_sse_events(resp.text)
        event_names = [e[0] for e in events]

        # Verify event sequence
        assert "status" in event_names
        assert "done" in event_names

        # Check status stages
        status_stages = [e[1].get("stage") for e in events if e[0] == "status"]
        assert "routing" in status_stages
        assert "searching" in status_stages

        # Verify token events never leak raw structured JSON
        token_deltas = [e[1].get("delta", "") for e in events if e[0] == "token"]
        full_token_text = "".join(token_deltas)
        assert "RouterDecision" not in full_token_text
        assert "ProductSearchQuery" not in full_token_text
        assert '"action_mode"' not in full_token_text

        # Verify done payload
        done_event = next(e for e in events if e[0] == "done")
        done_data = done_event[1]
        assert done_data["ui_action"] == UIActionType.SHOW_PRODUCTS.value
        assert len(done_data["ui_payload"]["products"]) == 1
        assert done_data["ui_payload"]["products"][0]["id"] == "shoe_gateway_1"


@pytest.mark.asyncio
@respx.mock
async def test_chat_stream_hitl_interrupt(test_retriever):
    """Verify HITL interrupt over SSE emits done with SHOW_CONFIRM_MODAL and requires_confirmation=True."""
    shoe = {
        "_id": "prod_gt_1",
        "productName": "Jordan Retro Stream",
        "productPrice": 120.0,
        "productLeftCount": 5,
        "productSizes": [42],
    }
    respx.get("http://localhost:3001/product/prod_gt_1").mock(return_value=httpx.Response(200, json=shoe))

    llm = MockStructuredLLM(
        intent="action",
        order_action=OrderActionIntent(
            action_type="CREATE_ORDER",
            recipient="Nodir",
            phone="+998901112233",
            address="Samarqand",
        ),
    )
    mcp = InProcessMCPClient()
    graph = create_agent(checkpointer=MemorySaver(), llm=llm, mcp_client=mcp, policy_retriever=test_retriever)
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        chat_payload = {
            "message": "Buyurtmani rasmiylashtir",
            "sessionId": "sess_stream_hitl_1",
            "cartSnapshot": [
                {"productId": "prod_gt_1", "quantity": 1, "price": 120.0, "size": 42}
            ],
            "currentRoute": "/bag",
        }
        user_headers = {
            **SECRET_HEADER,
            "X-Kixora-User-Id": "user_stream_1",
            "Authorization": "Bearer token_stream_abc",
        }

        resp = await client.post("/internal/ai/chat/stream", json=chat_payload, headers=user_headers)
        assert resp.status_code == 200
        events = parse_sse_events(resp.text)

        done_event = next(e for e in events if e[0] == "done")
        done_data = done_event[1]
        assert done_data["ui_action"] == UIActionType.SHOW_CONFIRM_MODAL.value
        assert done_data["requires_confirmation"] is True
        assert done_data["thread_id"] == "member:user_stream_1:sess_stream_hitl_1"
        assert done_data["ui_payload"]["idempotencyKey"]


@pytest.mark.asyncio
async def test_chat_stream_rate_limit_fallback():
    """Verify Gemini 429 rate limit emits a graceful event: error and releases thread lock."""
    class FailingLLM:
        def with_structured_output(self, schema_cls):
            raise Exception("429 Resource exhausted: Quota exceeded for quota metric")
        async def ainvoke(self, messages, **kwargs):
            raise Exception("429 Resource exhausted: Quota exceeded for quota metric")

    graph = create_agent(checkpointer=MemorySaver(), llm=FailingLLM(), mcp_client=InProcessMCPClient())
    app.state.graph = graph

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/internal/ai/chat/stream",
            json={"message": "Salom", "sessionId": "rate_limit_stream_sess"},
            headers=SECRET_HEADER,
        )
        assert resp.status_code == 200
        events = parse_sse_events(resp.text)
        error_events = [e for e in events if e[0] == "error"]
        assert len(error_events) > 0
        assert "high request volumes" in error_events[0][1].get("message", "").lower()

        # Verify thread lock is released by running a second request without deadlock
        resp2 = await client.post(
            "/internal/ai/chat/stream",
            json={"message": "Salom 2", "sessionId": "rate_limit_stream_sess"},
            headers=SECRET_HEADER,
        )
        assert resp2.status_code == 200


@pytest.mark.asyncio
async def test_analytics_summary_endpoint(tmp_path):
    """Verify GET /internal/ai/analytics/summary requires internal secret and returns summary."""
    from analytics.store import AnalyticsStore
    test_db = tmp_path / "gateway_analytics.db"
    store = AnalyticsStore(db_path=test_db)
    await store.init_db()
    await store.record_event(
        intent="product",
        ui_action="SHOW_PRODUCTS",
        query_collection="SNEAKERS",
        latency_ms=120,
    )
    app.state.analytics_store = store

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Without secret -> 403
        r_unauth = await client.get("/internal/ai/analytics/summary")
        assert r_unauth.status_code == 403

        # With secret -> 200
        r_ok = await client.get("/internal/ai/analytics/summary?days=30", headers=SECRET_HEADER)
        assert r_ok.status_code == 200
        data = r_ok.json()
        assert data["total_queries"] >= 1
        assert "intents_breakdown" in data
        assert "ui_actions_breakdown" in data
        assert "top_demanded_collections" in data
