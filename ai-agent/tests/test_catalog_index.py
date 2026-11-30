import pytest
import respx
import httpx
from langchain_core.messages import HumanMessage
from langgraph.checkpoint.memory import MemorySaver

from agent.graph import create_agent
from agent.mcp_client import InProcessMCPClient
from agent.prompts import ProductSearchQuery, RouterDecision
from api.main import app
from rag.catalog_index import CatalogSemanticIndex, build_product_document
from rag.ingest import ingest_policies
from rag.retriever import PolicyRetriever
from schemas.contracts import UIActionType
from tests.test_agent_graph import MockStructuredLLM
from tests.test_rag import DeterministicFakeEmbeddingFunction


SAMPLE_CATALOG_DOCS = [
    {
        "_id": "cat_mesh_1",
        "productName": "AeroWalk Breeze Knit",
        "productPrice": 50.0,  # intentionally stale in index; Express has $145.0!
        "productCollection": "RUNNING",
        "productColors": ["White", "Grey"],
        "productMaterial": "Breathable Engineered Mesh",
        "productMidsole": "Dual-density EVA Cushion",
        "productOutsole": "Flex Groove Rubber",
        "productDesc": "Ultra breathable cushioned summer walking shoe for standing all day",
    },
    {
        "_id": "cat_boot_2",
        "productName": "Alpine Storm Boot",
        "productPrice": 185.0,
        "productCollection": "BOOTS",
        "productColors": ["Black", "Brown"],
        "productMaterial": "Waterproof Full-Grain Leather",
        "productMidsole": "Shock-Absorbing PU",
        "productOutsole": "Deep Lug Vibram Rubber",
        "productDesc": "Heavy duty insulated leather ankle boots for winter rain",
    },
    {
        "_id": "cat_snk_3",
        "productName": "CloudStep Low",
        "productPrice": 98.0,
        "productCollection": "SNEAKERS",
        "productColors": ["Black", "White"],
        "productMaterial": "Breathable Perforated Leather",
        "productMidsole": "Plush Memory Foam Cushion",
        "productOutsole": "Cupsole Rubber",
        "productDesc": "Cushioned lightweight everyday sneaker built for standing all day",
    },
]


@pytest.fixture
def isolated_catalog_and_policy(tmp_path):
    chroma_dir = tmp_path / "chroma_catalog_test"
    chroma_dir.mkdir(parents=True, exist_ok=True)
    fake_ef = DeterministicFakeEmbeddingFunction()

    ingest_policies(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        collection_name="test_cat_policies",
    )
    retriever = PolicyRetriever(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        similarity_threshold=0.50,
        collection_name="test_cat_policies",
    )
    index = CatalogSemanticIndex(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        similarity_threshold=0.30,
        collection_name="test_kixora_catalog",
    )
    index.index_products(SAMPLE_CATALOG_DOCS)
    return index, retriever


def test_build_product_document_combines_semantic_attributes():
    doc = build_product_document(SAMPLE_CATALOG_DOCS[0])
    assert "AeroWalk Breeze Knit" in doc
    assert "RUNNING" in doc
    assert "Breathable Engineered Mesh" in doc
    assert "Dual-density EVA Cushion" in doc
    assert "summer walking" in doc


@pytest.mark.asyncio
async def test_catalog_index_asearch_collection_filter_and_cache(isolated_catalog_and_policy):
    index, _ = isolated_catalog_and_policy
    assert index.count() == 3

    ids_all = await index.asearch("breathable cushioned summer walking all day", limit=5)
    assert len(ids_all) >= 1
    assert "cat_mesh_1" in ids_all

    # Collection filtering restricts candidates cleanly
    ids_boots = await index.asearch("waterproof leather boots rain", limit=5, collection="BOOTS")
    assert ids_boots == ["cat_boot_2"]

    # Cache hit returns identical ordered copy
    ids_cached = await index.asearch("breathable cushioned summer walking all day", limit=5)
    assert ids_cached == ids_all


@pytest.mark.asyncio
@respx.mock
async def test_hybrid_fallback_zero_trust_live_hydration_overrides_stale_price_and_filters(
    isolated_catalog_and_policy,
):
    index, retriever = isolated_catalog_and_policy

    # Primary MongoDB structured search finds 0 exact name matches
    respx.get("http://localhost:3001/product/all").mock(
        return_value=httpx.Response(200, json=[])
    )

    # Live Express /product/batch returns authoritative updated prices & EU per-size stock!
    # Notice AeroWalk ($145) overrides stale Chroma metadata ($50), and EU 41 is sold out!
    live_batch = [
        {
            "_id": "cat_mesh_1",
            "productName": "AeroWalk Breeze Knit",
            "productPrice": 145.0,
            "productCollection": "RUNNING",
            "productColors": ["White", "Grey"],
            "productSizes": [40, 41, 42],
            "productSizeStock": [
                {"size": 40, "count": 2},
                {"size": 41, "count": 0},  # EU 41 out of stock live!
                {"size": 42, "count": 4},
            ],
            "productLeftCount": 6,
            "productImages": ["/uploads/aerowalk.jpg"],
            "ratingAvg": 4.9,
        },
        {
            "_id": "cat_snk_3",
            "productName": "CloudStep Low",
            "productPrice": 115.0,
            "productCollection": "SNEAKERS",
            "productColors": ["Black", "White"],
            "productSizes": [40, 41, 42],
            "productSizeStock": [
                {"size": 40, "count": 3},
                {"size": 41, "count": 2},
                {"size": 42, "count": 5},
            ],
            "productLeftCount": 10,
            "productImages": ["/uploads/cloudstep.jpg"],
            "ratingAvg": 4.5,
        },
    ]
    batch_route = respx.get("http://localhost:3001/product/batch").mock(
        return_value=httpx.Response(200, json=live_batch)
    )

    llm = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(
            query="breathable cushioned sneaker summer walk",
            size=42,
        ),
    )
    agent = create_agent(
        checkpointer=MemorySaver(),
        llm=llm,
        mcp_client=InProcessMCPClient(),
        policy_retriever=retriever,
        catalog_index=index,
    )

    res = await agent.ainvoke(
        {"messages": [HumanMessage(content="I need breathable cushioned shoes for long summer walks")]},
        config={"configurable": {"thread_id": "hybrid_test_1"}},
    )

    assert batch_route.called
    assert res["ui_action"] == UIActionType.SHOW_PRODUCTS.value
    products = res["ui_payload"]["products"]
    assert len(products) >= 1
    aero = next(p for p in products if p["id"] == "cat_mesh_1")
    # Zero-Trust verification: live Express $145 overrides stale Chroma $50
    assert aero["productPrice"] == 145.0

    # Verify live size=41 filter excludes cat_mesh_1 (0 stock) while keeping cat_snk_3
    llm_41 = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(
            query="breathable cushioned sneaker summer walk",
            size=41,
        ),
    )
    agent_41 = create_agent(
        checkpointer=MemorySaver(),
        llm=llm_41,
        mcp_client=InProcessMCPClient(),
        policy_retriever=retriever,
        catalog_index=index,
    )
    res_41 = await agent_41.ainvoke(
        {"messages": [HumanMessage(content="breathable shoes in size 41")]},
        config={"configurable": {"thread_id": "hybrid_test_41"}},
    )
    ids_41 = [p["id"] for p in res_41["ui_payload"]["products"]]
    assert "cat_mesh_1" not in ids_41
    assert "cat_snk_3" in ids_41

    # Verify over-budget transparency using live prices (budget $80 < $115 and < $145,
    # even though stale Chroma metadata claimed $50!)
    llm_budget = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(
            query="breathable cushioned sneaker summer walk",
            max_price=80.0,
        ),
    )
    agent_budget = create_agent(
        checkpointer=MemorySaver(),
        llm=llm_budget,
        mcp_client=InProcessMCPClient(),
        policy_retriever=retriever,
        catalog_index=index,
    )
    res_budget = await agent_budget.ainvoke(
        {"messages": [HumanMessage(content="breathable shoes under $80")]},
        config={"configurable": {"thread_id": "hybrid_test_budget"}},
    )
    assert res_budget["ui_payload"]["budgetExceeded"] is True
    assert len(res_budget["ui_payload"]["products"]) >= 1
    assert all(p["productPrice"] > 80.0 for p in res_budget["ui_payload"]["products"])

    # Verify explicit sort_by ("price_asc") overrides semantic ranking order
    llm_sorted = MockStructuredLLM(
        intent="product",
        product_query=ProductSearchQuery(
            query="breathable cushioned sneaker summer walk",
            sort_by="price_asc",
        ),
    )
    agent_sorted = create_agent(
        checkpointer=MemorySaver(),
        llm=llm_sorted,
        mcp_client=InProcessMCPClient(),
        policy_retriever=retriever,
        catalog_index=index,
    )
    res_sorted = await agent_sorted.ainvoke(
        {"messages": [HumanMessage(content="breathable shoes cheapest first")]},
        config={"configurable": {"thread_id": "hybrid_test_sort"}},
    )
    prices_sorted = [p["productPrice"] for p in res_sorted["ui_payload"]["products"]]
    assert prices_sorted == sorted(prices_sorted)


@pytest.mark.asyncio
@respx.mock
async def test_catalog_reindex_endpoint(tmp_path):
    chroma_dir = tmp_path / "chroma_reindex"
    fake_ef = DeterministicFakeEmbeddingFunction()
    app.state.catalog_index = CatalogSemanticIndex(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        collection_name="test_reindex_col",
    )

    respx.get("http://localhost:3001/product/all").mock(
        return_value=httpx.Response(200, json=SAMPLE_CATALOG_DOCS)
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        unauth = await client.post("/internal/ai/catalog/reindex")
        assert unauth.status_code == 403

        ok = await client.post(
            "/internal/ai/catalog/reindex",
            headers={"X-Internal-Secret": "kixora_internal_agent_secret_2026"},
        )
        assert ok.status_code == 200
        body = ok.json()
        assert body["status"] == "ok"
        assert body["indexed_count"] == 3
        assert body["total_count"] == 3
