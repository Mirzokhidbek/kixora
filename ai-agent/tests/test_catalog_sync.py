import httpx
import pytest
from httpx import ASGITransport

from api.dependencies import settings
from api.main import app
from rag.catalog_index import CatalogSemanticIndex
from tests.test_rag import DeterministicFakeEmbeddingFunction


INTERNAL_SECRET = settings.internal_api_secret or "kixora_internal_agent_secret_2026"
SECRET_HEADER = {"X-Internal-Secret": INTERNAL_SECRET}


@pytest.fixture
def isolated_sync_index(tmp_path):
    chroma_dir = tmp_path / "chroma_sync_test"
    chroma_dir.mkdir(parents=True, exist_ok=True)
    fake_ef = DeterministicFakeEmbeddingFunction()
    index = CatalogSemanticIndex(
        chroma_dir=chroma_dir,
        embedding_function=fake_ef,
        similarity_threshold=0.25,
        collection_name="test_sync_catalog",
    )
    index.index_products(
        [
            {
                "_id": "seed_loafer_1",
                "productName": "Classic Leather Loafer",
                "productStatus": "PROCESS",
                "productCollection": "CASUAL",
                "productColors": ["Brown"],
                "productPrice": 160.0,
                "productDesc": "Polished leather loafer for smart casual wear",
            }
        ]
    )

    prev_index = getattr(app.state, "catalog_index", None)
    app.state.catalog_index = index
    try:
        yield index
    finally:
        app.state.catalog_index = prev_index


@pytest.mark.asyncio
async def test_catalog_sync_endpoints_require_secret_and_valid_payload(isolated_sync_index):
    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        r_no_secret = await client.post("/internal/ai/catalog/upsert", json={"_id": "x"})
        assert r_no_secret.status_code == 403

        r_bad_secret = await client.delete("/internal/ai/catalog/x", headers={"X-Internal-Secret": "invalid"})
        assert r_bad_secret.status_code == 403

        r_missing_id = await client.post(
            "/internal/ai/catalog/upsert",
            headers=SECRET_HEADER,
            json={"productName": "No ID Shoe"},
        )
        assert r_missing_id.status_code == 422


@pytest.mark.asyncio
async def test_upsert_and_delete_flush_cache_and_update_chroma_immediately(isolated_sync_index):
    query = "breathable mesh marathon runner"

    # Prime the semantic TTL cache before the new product exists.
    before_hits = await isolated_sync_index.asearch(query, limit=5)
    assert "sync_runner_1" not in before_hits

    new_product = {
        "_id": "sync_runner_1",
        "productName": "Breathable Mesh Marathon Runner",
        "productStatus": "PROCESS",
        "productCollection": "RUNNING",
        "productColors": ["White", "Blue"],
        "productPrice": 140.0,
        "productDesc": "Ultra light breathable mesh marathon runner shoe",
    }

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        r_upsert = await client.post(
            "/internal/ai/catalog/upsert",
            headers=SECRET_HEADER,
            json=new_product,
        )
        assert r_upsert.status_code == 200
        body_upsert = r_upsert.json()
        assert body_upsert["status"] == "ok"
        assert body_upsert["action"] == "upserted"
        assert body_upsert["product_id"] == "sync_runner_1"
        assert body_upsert["catalog_count"] == 2

        # Identical query must observe the newly indexed product because upsert flushes the TTL cache.
        after_upsert_hits = await isolated_sync_index.asearch(query, limit=5)
        assert "sync_runner_1" in after_upsert_hits

        # Admin pauses product -> upsert endpoint removes it from ChromaDB & clears TTL cache.
        r_pause = await client.post(
            "/internal/ai/catalog/upsert",
            headers=SECRET_HEADER,
            json={**new_product, "productStatus": "PAUSE"},
        )
        assert r_pause.status_code == 200
        body_pause = r_pause.json()
        assert body_pause["action"] == "deleted"
        assert body_pause["catalog_count"] == 1

        after_pause_hits = await isolated_sync_index.asearch(query, limit=5)
        assert "sync_runner_1" not in after_pause_hits

        # Re-publish then delete via DELETE /internal/ai/catalog/{product_id}.
        r_reupsert = await client.post(
            "/internal/ai/catalog/upsert",
            headers=SECRET_HEADER,
            json=new_product,
        )
        assert r_reupsert.status_code == 200
        assert r_reupsert.json()["catalog_count"] == 2

        r_delete = await client.delete(
            "/internal/ai/catalog/sync_runner_1",
            headers=SECRET_HEADER,
        )
        assert r_delete.status_code == 200
        body_del = r_delete.json()
        assert body_del["status"] == "ok"
        assert body_del["action"] == "deleted"
        assert body_del["product_id"] == "sync_runner_1"
        assert body_del["catalog_count"] == 1

        after_delete_hits = await isolated_sync_index.asearch(query, limit=5)
        assert "sync_runner_1" not in after_delete_hits
