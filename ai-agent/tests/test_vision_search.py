import asyncio
import base64
from typing import Any
import aiosqlite
import httpx
import pytest
import respx
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from pydantic import ValidationError

from agent.graph import create_agent
from agent.mcp_client import InProcessMCPClient
from agent.prompts import RouterDecision, VisualFootwearAnalysis
from analytics.store import AnalyticsStore
from api.main import app
from api.services.chat_service import execute_chat_turn
from rag.catalog_index import CatalogSemanticIndex
from rag.ingest import ingest_policies
from rag.retriever import PolicyRetriever
from schemas.contracts import ChatRequest, UIActionType
from tests.test_api_gateway import SECRET_HEADER, parse_sse_events
from tests.test_rag import DeterministicFakeEmbeddingFunction


VALID_PNG_B64 = base64.b64encode(b"FAKE_PNG_SHOE_BYTES_1234567890_UNIQUE_SENTINEL").decode("ascii")


class MockVisionLLM:
    """Mock multimodal LLM returning VisualFootwearAnalysis + text constraints + English reply."""

    def __init__(
        self,
        vision_result: VisualFootwearAnalysis,
        text_decision: RouterDecision | None = None,
        reply: str = "Here are the closest matches from Kixora based on your photo.",
    ):
        self.vision_result = vision_result
        self.text_decision = text_decision or RouterDecision(intent="product")
        self.reply = reply
        self.seen_multimodal_messages: list[Any] = []

    def with_structured_output(self, schema_cls: Any):
        parent = self

        class Runner:
            async def ainvoke(self, messages, **kwargs):
                if schema_cls is VisualFootwearAnalysis:
                    parent.seen_multimodal_messages.append(messages)
                    return parent.vision_result
                if schema_cls is RouterDecision:
                    return parent.text_decision
                return schema_cls()

        return Runner()

    async def ainvoke(self, messages, **kwargs):
        return AIMessage(content=self.reply)


@pytest.fixture
def vision_deps(tmp_path):
    chroma_dir = tmp_path / "vision_chroma"
    chroma_dir.mkdir(parents=True, exist_ok=True)
    fake_ef = DeterministicFakeEmbeddingFunction()

    ingest_policies(chroma_dir=chroma_dir, embedding_function=fake_ef, collection_name="vision_pol")
    retriever = PolicyRetriever(chroma_dir=chroma_dir, embedding_function=fake_ef, collection_name="vision_pol")

    index = CatalogSemanticIndex(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        similarity_threshold=0.25,
        collection_name="vision_cat",
    )
    index.index_products([
        {
            "_id": "vis_shoe_1",
            "productName": "Kixora Pure Runner",
            "productPrice": 135.0,
            "productCollection": "RUNNING",
            "productColors": ["White", "Grey"],
            "productMaterial": "Breathable White Mesh",
            "productMidsole": "Sculpted Foam Cushion",
            "productDesc": "Minimalist white breathable mesh cushioned running sneaker",
        },
        {
            "_id": "vis_shoe_2",
            "productName": "Kixora Obsidian Boot",
            "productPrice": 220.0,
            "productCollection": "BOOTS",
            "productColors": ["Black"],
            "productMaterial": "Waxed Leather",
            "productDesc": "Tall black chunky sole boot",
        },
    ])
    return index, retriever


def test_chat_request_image_validation():
    # Valid base64 + mime
    ok = ChatRequest(
        message="Find shoes similar to this photo",
        sessionId="v1",
        image_base64=VALID_PNG_B64,
        image_mime_type="image/png",
    )
    assert ok.image_base64 == VALID_PNG_B64

    # Data URL prefix stripped cleanly
    stripped = ChatRequest(
        message="Find shoes",
        sessionId="v2",
        image_base64=f"data:image/jpeg;base64,{VALID_PNG_B64}",
        image_mime_type="image/jpeg",
    )
    assert stripped.image_base64 == VALID_PNG_B64

    # Missing mime when image provided -> ValidationError
    with pytest.raises(ValidationError):
        ChatRequest(message="Find shoes", sessionId="v3", image_base64=VALID_PNG_B64)

    # Unsupported mime -> ValidationError
    with pytest.raises(ValidationError):
        ChatRequest(
            message="Find shoes",
            sessionId="v4",
            image_base64=VALID_PNG_B64,
            image_mime_type="image/svg+xml",  # type: ignore[arg-type]
        )

    # Oversized base64 -> ValidationError
    with pytest.raises(ValidationError):
        ChatRequest(
            message="Find shoes",
            sessionId="v5",
            image_base64="A" * 1_500_004,
            image_mime_type="image/jpeg",
        )


@pytest.mark.asyncio
@respx.mock
async def test_visual_search_footwear_and_checkpoint_analytics_isolation(tmp_path, vision_deps):
    index, retriever = vision_deps
    checkpoints_path = tmp_path / "test_checkpoints.db"
    analytics_path = tmp_path / "test_analytics.db"

    respx.get("http://localhost:3001/product/all").mock(return_value=httpx.Response(200, json=[]))
    respx.get("http://localhost:3001/product/batch").mock(
        return_value=httpx.Response(
            200,
            json=[
                {
                    "_id": "vis_shoe_1",
                    "productName": "Kixora Pure Runner",
                    "productPrice": 135.0,
                    "productCollection": "RUNNING",
                    "productColors": ["White", "Grey"],
                    "productSizes": [41, 42, 43],
                    "productSizeStock": [{"size": 42, "count": 5}],
                    "productLeftCount": 5,
                    "productImages": ["/uploads/pure-runner.jpg"],
                }
            ],
        )
    )

    llm = MockVisionLLM(
        vision_result=VisualFootwearAnalysis(
            is_footwear=True,
            collection="RUNNING",
            primary_color="White",
            style_keywords=["mesh", "cushioned", "runner"],
            semantic_description="minimalist white breathable mesh cushioned running sneaker",
        ),
        text_decision=RouterDecision(intent="product", max_price=150.0, size=42),
    )

    analytics_store = AnalyticsStore(db_path=analytics_path)
    await analytics_store.init_db()

    async with AsyncSqliteSaver.from_conn_string(str(checkpoints_path)) as checkpointer:
        await checkpointer.setup()
        graph = create_agent(
            checkpointer=checkpointer,
            llm=llm,
            mcp_client=InProcessMCPClient(),
            policy_retriever=retriever,
            catalog_index=index,
        )

        req = ChatRequest(
            message="under $150 in EU 42",
            sessionId="vision_sess_1",
            image_base64=VALID_PNG_B64,
            image_mime_type="image/png",
        )
        resp = await execute_chat_turn(
            graph=graph,
            req=req,
            thread_id="guest:vision_sess_1",
            auth_token="",
            user_id="guest",
            analytics_store=analytics_store,
            thread_lock=asyncio.Lock(),
        )
        # Allow fire-and-forget analytics task to flush
        await asyncio.sleep(0.05)

        assert resp.ui_action == UIActionType.SHOW_PRODUCTS
        assert resp.ui_payload["title"] == "Visual Match Recommendations"
        assert resp.ui_payload["products"][0]["id"] == "vis_shoe_1"
        assert resp.ui_payload["products"][0]["productPrice"] == 135.0

        # Confirm multimodal HumanMessage was passed to Vision LLM
        assert len(llm.seen_multimodal_messages) == 1
        human_msg = llm.seen_multimodal_messages[0][-1]
        assert isinstance(human_msg.content, list)
        assert human_msg.content[1]["image_url"]["url"] == f"data:image/png;base64,{VALID_PNG_B64}"

        # Confirm state snapshot has ZERO base64 payload
        snap = await graph.aget_state({"configurable": {"thread_id": "guest:vision_sess_1"}})
        assert VALID_PNG_B64 not in str(snap.values)

    # Verify raw checkpoints.db and analytics.db contain ZERO base64 bytes
    assert VALID_PNG_B64.encode("ascii") not in checkpoints_path.read_bytes()
    async with aiosqlite.connect(str(analytics_path)) as db:
        rows = await (await db.execute("SELECT * FROM ai_events")).fetchall()
        assert len(rows) == 1
        assert VALID_PNG_B64 not in str(rows)


@pytest.mark.asyncio
async def test_visual_search_non_footwear_refusal_and_sse_stage(vision_deps):
    index, retriever = vision_deps
    llm = MockVisionLLM(
        vision_result=VisualFootwearAnalysis(
            is_footwear=False,
            semantic_description="A ceramic coffee mug on a wooden table",
        )
    )
    graph = create_agent(
        checkpointer=MemorySaver(),
        llm=llm,
        mcp_client=InProcessMCPClient(),
        policy_retriever=retriever,
        catalog_index=index,
    )
    app.state.graph = graph

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/internal/ai/chat/stream",
            json={
                "message": "Find shoes similar to this photo",
                "sessionId": "non_shoe_sse",
                "image_base64": VALID_PNG_B64,
                "image_mime_type": "image/png",
            },
            headers=SECRET_HEADER,
        )
        assert resp.status_code == 200
        events = parse_sse_events(resp.text)
        status_stages = [e[1].get("stage") for e in events if e[0] == "status"]
        assert "analyzing_image" in status_stages

        done_data = next(e[1] for e in events if e[0] == "done")
        assert done_data["ui_action"] == UIActionType.NONE.value
        assert "isn't footwear" in done_data["chat_message"].lower()
