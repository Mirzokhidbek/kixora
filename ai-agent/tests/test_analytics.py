import pytest
import aiosqlite
from analytics.store import AnalyticsStore


@pytest.mark.asyncio
async def test_analytics_store_record_and_summary(tmp_path):
    db_file = tmp_path / "test_analytics.db"
    store = AnalyticsStore(db_path=db_file)
    await store.init_db()

    # Record 3 events
    await store.record_event(
        intent="product",
        ui_action="SHOW_PRODUCTS",
        query_collection="SNEAKERS",
        query_color="Black",
        query_size=42,
        query_max_price=150.0,
        result_count=4,
        zero_results=False,
        budget_exceeded=False,
        latency_ms=250,
        is_authenticated=True,
    )
    await store.record_event(
        intent="product",
        ui_action="COMPARE_PRODUCTS",
        query_collection="SNEAKERS",
        query_color="White",
        query_size=43,
        query_max_price=200.0,
        result_count=2,
        zero_results=False,
        budget_exceeded=False,
        latency_ms=300,
        is_authenticated=False,
    )
    await store.record_event(
        intent="product",
        ui_action="NONE",
        query_collection="RUNNING",
        query_color="Red",
        query_size=45,
        query_max_price=50.0,
        result_count=0,
        zero_results=True,
        budget_exceeded=True,
        latency_ms=180,
        is_authenticated=True,
    )

    # Verify zero-PII table columns
    async with aiosqlite.connect(str(db_file)) as db:
        cursor = await db.execute("PRAGMA table_info(ai_events)")
        columns = [row[1] for row in await cursor.fetchall()]
        # Verify forbidden PII columns do NOT exist
        for forbidden in ["user_id", "email", "phone", "address", "name", "token", "message", "prompt"]:
            assert forbidden not in columns

    summary = await store.get_summary(days=7)

    assert summary["total_queries"] == 3
    assert summary["intents_breakdown"]["product"] == 3
    assert summary["ui_actions_breakdown"]["SHOW_PRODUCTS"] == 1
    assert summary["ui_actions_breakdown"]["COMPARE_PRODUCTS"] == 1
    assert summary["zero_results_count"] == 1
    assert summary["zero_results_rate"] == pytest.approx(33.3, 0.1)
    assert summary["budget_exceeded_count"] == 1
    assert summary["avg_max_budget"] == pytest.approx(133.33, 0.1)
    assert summary["authenticated_ratio"] == 0.67
    assert summary["avg_latency_ms"] == pytest.approx(243.3, 0.1)

    # Check top demanded collections
    top_cols = {c["collection"]: c["count"] for c in summary["top_demanded_collections"]}
    assert top_cols["SNEAKERS"] == 2
    assert top_cols["RUNNING"] == 1

    # Check zero-PII unmet demand breakdown
    unmet = summary["unmet_demand"]
    assert len(unmet) == 1
    assert unmet[0]["collection"] == "RUNNING"
    assert unmet[0]["color"] == "Red"
    assert unmet[0]["size"] == 45
    assert unmet[0]["max_price"] == 50.0
    assert unmet[0]["missed_count"] == 1
