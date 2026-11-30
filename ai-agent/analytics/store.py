import logging
from pathlib import Path
from typing import Any
import aiosqlite

try:
    from config import settings
except ImportError:
    from ..config import settings

logger = logging.getLogger("kixora-ai-analytics")


class AnalyticsStore:
    """
    Strictly Zero-PII AI Demand Analytics Store.
    Backed by aiosqlite.

    SECURITY RULE:
    NEVER store user IDs, customer names, phone numbers, delivery addresses,
    JWT tokens, raw prompts, or customer chat text. Store ONLY aggregated query
    dimensions (collection, color, size, price range), result metrics, and latency.
    """

    def __init__(self, db_path: Path | str | None = None):
        if db_path is None:
            self.db_path = str(settings.absolute_analytics_db)
        else:
            self.db_path = str(db_path)

    async def init_db(self) -> None:
        """Create ai_events table, performance indexes, and configure production WAL mode."""
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        async with aiosqlite.connect(self.db_path) as db:
            if ":memory:" not in self.db_path:
                await db.execute("PRAGMA journal_mode=WAL;")
                await db.execute("PRAGMA synchronous=NORMAL;")
                await db.execute("PRAGMA busy_timeout=5000;")

            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS ai_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    intent TEXT NOT NULL,
                    ui_action TEXT NOT NULL,
                    query_collection TEXT,
                    query_color TEXT,
                    query_size INTEGER,
                    query_max_price REAL,
                    result_count INTEGER DEFAULT 0,
                    zero_results INTEGER DEFAULT 0,
                    budget_exceeded INTEGER DEFAULT 0,
                    latency_ms INTEGER DEFAULT 0,
                    is_authenticated INTEGER DEFAULT 0
                )
                """
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_ai_events_created_at ON ai_events(created_at)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_ai_events_intent ON ai_events(intent)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_ai_events_collection ON ai_events(query_collection)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_ai_events_zero_results ON ai_events(zero_results)"
            )
            await db.commit()

    async def record_event(
        self,
        intent: str,
        ui_action: str = "NONE",
        query_collection: str | None = None,
        query_color: str | None = None,
        query_size: int | None = None,
        query_max_price: float | None = None,
        result_count: int = 0,
        zero_results: bool = False,
        budget_exceeded: bool = False,
        latency_ms: int = 0,
        is_authenticated: bool = False,
    ) -> None:
        """
        Record a zero-PII demand analytics event.
        Fire-and-forget safe: never raises an exception.
        """
        try:
            async with aiosqlite.connect(self.db_path) as db:
                await db.execute(
                    """
                    INSERT INTO ai_events (
                        intent, ui_action, query_collection, query_color,
                        query_size, query_max_price, result_count,
                        zero_results, budget_exceeded, latency_ms, is_authenticated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        intent,
                        ui_action,
                        query_collection,
                        query_color,
                        query_size,
                        query_max_price,
                        int(result_count),
                        1 if zero_results else 0,
                        1 if budget_exceeded else 0,
                        int(latency_ms),
                        1 if is_authenticated else 0,
                    ),
                )
                await db.commit()
        except Exception as exc:
            logger.warning(f"Failed to record analytics event: {exc}")

    async def get_summary(self, days: int = 30) -> dict[str, Any]:
        """
        Aggregate anonymized demand metrics over the last N days.
        """
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row

            # Total events and general metrics
            cursor = await db.execute(
                """
                SELECT
                    COUNT(*) as total_queries,
                    SUM(CASE WHEN zero_results = 1 THEN 1 ELSE 0 END) as zero_results_count,
                    SUM(CASE WHEN budget_exceeded = 1 THEN 1 ELSE 0 END) as budget_exceeded_count,
                    AVG(latency_ms) as avg_latency_ms,
                    AVG(CASE WHEN query_max_price IS NOT NULL AND query_max_price > 0 THEN query_max_price END) as avg_max_budget,
                    SUM(CASE WHEN is_authenticated = 1 THEN 1 ELSE 0 END) as authenticated_count
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                """,
                (f"-{days}",),
            )
            row = await cursor.fetchone()
            total_queries = row["total_queries"] if row else 0
            zero_results_count = row["zero_results_count"] or 0 if row else 0
            budget_exceeded_count = row["budget_exceeded_count"] or 0 if row else 0
            avg_latency_ms = round(row["avg_latency_ms"] or 0, 1) if row else 0.0
            avg_max_budget = round(row["avg_max_budget"], 2) if (row and row["avg_max_budget"] is not None) else 0.0
            zero_results_rate = round((zero_results_count / total_queries) * 100, 1) if total_queries > 0 else 0.0
            auth_count = row["authenticated_count"] or 0 if row else 0
            auth_ratio = round(auth_count / total_queries, 2) if total_queries > 0 else 0.0

            # Intents breakdown
            intents_cursor = await db.execute(
                """
                SELECT intent, COUNT(*) as cnt
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                GROUP BY intent
                ORDER BY cnt DESC
                """,
                (f"-{days}",),
            )
            intents_rows = await intents_cursor.fetchall()
            intents_breakdown = {r["intent"]: r["cnt"] for r in intents_rows}

            # UI Actions breakdown
            ui_cursor = await db.execute(
                """
                SELECT ui_action, COUNT(*) as cnt
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                GROUP BY ui_action
                ORDER BY cnt DESC
                """,
                (f"-{days}",),
            )
            ui_rows = await ui_cursor.fetchall()
            ui_actions_breakdown = {r["ui_action"]: r["cnt"] for r in ui_rows}

            # Top demanded collections
            col_cursor = await db.execute(
                """
                SELECT query_collection, COUNT(*) as cnt
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                  AND query_collection IS NOT NULL AND query_collection != ''
                GROUP BY query_collection
                ORDER BY cnt DESC
                LIMIT 10
                """,
                (f"-{days}",),
            )
            col_rows = await col_cursor.fetchall()
            top_demanded_collections = [
                {"collection": r["query_collection"], "count": r["cnt"]}
                for r in col_rows
            ]

            # Top demanded colors
            color_cursor = await db.execute(
                """
                SELECT query_color, COUNT(*) as cnt
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                  AND query_color IS NOT NULL AND query_color != ''
                GROUP BY query_color
                ORDER BY cnt DESC
                LIMIT 10
                """,
                (f"-{days}",),
            )
            color_rows = await color_cursor.fetchall()
            top_demanded_colors = [
                {"color": r["query_color"], "count": r["cnt"]}
                for r in color_rows
            ]

            # Top demanded shoe sizes
            size_cursor = await db.execute(
                """
                SELECT query_size, COUNT(*) as cnt
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                  AND query_size IS NOT NULL
                GROUP BY query_size
                ORDER BY cnt DESC
                LIMIT 10
                """,
                (f"-{days}",),
            )
            size_rows = await size_cursor.fetchall()
            top_demanded_sizes = [
                {"size": r["query_size"], "count": r["cnt"]}
                for r in size_rows
            ]

            # Unmet Demand: aggregated zero-result filter combinations (strictly zero-PII)
            unmet_cursor = await db.execute(
                """
                SELECT
                    query_collection,
                    query_color,
                    query_size,
                    query_max_price,
                    COUNT(*) as missed_count
                FROM ai_events
                WHERE created_at >= datetime('now', ? || ' days')
                  AND zero_results = 1
                GROUP BY query_collection, query_color, query_size, query_max_price
                ORDER BY missed_count DESC
                LIMIT 15
                """,
                (f"-{days}",),
            )
            unmet_rows = await unmet_cursor.fetchall()
            unmet_demand = [
                {
                    "collection": r["query_collection"] or "ANY",
                    "color": r["query_color"] or "ANY",
                    "size": r["query_size"],
                    "max_price": r["query_max_price"],
                    "missed_count": r["missed_count"],
                }
                for r in unmet_rows
            ]

            return {
                "period_days": days,
                "total_queries": total_queries,
                "intents_breakdown": intents_breakdown,
                "ui_actions_breakdown": ui_actions_breakdown,
                "top_demanded_collections": top_demanded_collections,
                "top_demanded_colors": top_demanded_colors,
                "top_demanded_sizes": top_demanded_sizes,
                "unmet_demand": unmet_demand,
                "zero_results_count": zero_results_count,
                "zero_results_rate": zero_results_rate,
                "budget_exceeded_count": budget_exceeded_count,
                "avg_latency_ms": avg_latency_ms,
                "avg_max_budget": avg_max_budget,
                "authenticated_ratio": auth_ratio,
            }
