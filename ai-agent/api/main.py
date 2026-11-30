import asyncio
import logging
from contextlib import asynccontextmanager
import aiosqlite
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver

from config import settings
from agent.graph import create_agent
from agent.mcp_client import get_mcp_client
from rag.catalog_index import CatalogSemanticIndex
from rag.retriever import PolicyRetriever
from analytics.store import AnalyticsStore
from api.services.checkpoint_maintenance import prune_stale_guest_checkpoints
from api.services.lock_manager import LockManager
from api.services.chat_service import is_rate_limit_error, record_chat_analytics
from api.routers import api_router

logger = logging.getLogger("kixora-ai-gateway")
logging.basicConfig(level=logging.INFO)


async def _background_catalog_sync(catalog_index: CatalogSemanticIndex) -> None:
    """Non-blocking cold-boot sync populating `kixora_catalog` from Express when empty."""
    try:
        indexed = await catalog_index.sync_from_express()
        logger.info(f"Catalog semantic index cold-boot sync complete: {indexed} products indexed.")
    except Exception as exc:
        logger.warning(f"Catalog semantic index cold-boot sync skipped/failed: {exc}")


async def _checkpoint_maintenance_loop(db_path: str, ttl_days: int) -> None:
    """Runs non-blocking guest checkpoint TTL cleanup on startup and every 24h."""
    while True:
        try:
            await prune_stale_guest_checkpoints(db_path, ttl_days=ttl_days)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning(f"Guest checkpoint TTL cleanup failed: {exc}")
        await asyncio.sleep(86_400)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initializes checkpoints DB, FastMCP clients, RAG retriever, and compiles the LangGraph agent."""
    db_path = str(settings.absolute_checkpoints_db)
    logger.info(f"Initializing AsyncSqliteSaver with db at: {db_path}")

    # Configure SQLite production WAL mode if file-backed
    if ":memory:" not in db_path:
        async with aiosqlite.connect(db_path) as db:
            await db.execute("PRAGMA journal_mode=WAL;")
            await db.execute("PRAGMA synchronous=NORMAL;")
            await db.execute("PRAGMA busy_timeout=5000;")
            await db.commit()

    async with AsyncSqliteSaver.from_conn_string(db_path) as checkpointer:
        if hasattr(checkpointer, "setup"):
            await checkpointer.setup()

        # Only create default graph if not already injected (e.g. in test fixture)
        catalog_sync_task: asyncio.Task[None] | None = None
        if not getattr(app.state, "graph", None):
            mcp_client = get_mcp_client()
            retriever = PolicyRetriever()
            catalog_index = CatalogSemanticIndex()

            # Auto-ingest policies on cold boot if Chroma collection is empty and key is set
            if settings.google_api_key and settings.google_api_key.strip():
                try:
                    if retriever.collection.count() == 0:
                        logger.info("ChromaDB policy collection is empty. Auto-ingesting policies...")
                        from rag.ingest import ingest_policies
                        ingest_policies()
                        retriever = PolicyRetriever()
                        logger.info(f"Policy auto-ingestion complete: {retriever.collection.count()} chunks indexed.")
                except Exception as exc:
                    logger.warning(f"ChromaDB auto-ingestion check skipped/failed: {exc}")

                if catalog_index.count() == 0:
                    logger.info("ChromaDB catalog collection is empty. Scheduling non-blocking cold-boot sync...")
                    catalog_sync_task = asyncio.create_task(_background_catalog_sync(catalog_index))

            graph = create_agent(
                checkpointer=checkpointer,
                mcp_client=mcp_client,
                policy_retriever=retriever,
                catalog_index=catalog_index,
            )
            app.state.graph = graph
            app.state.checkpointer = checkpointer
            app.state.mcp_client = mcp_client
            app.state.retriever = retriever
            app.state.catalog_index = catalog_index

        analytics_store = AnalyticsStore()
        await analytics_store.init_db()
        app.state.analytics_store = analytics_store
        app.state.lock_manager = LockManager()

        maintenance_task: asyncio.Task[None] | None = None
        if ":memory:" not in db_path:
            maintenance_task = asyncio.create_task(
                _checkpoint_maintenance_loop(db_path, settings.checkpoint_guest_ttl_days)
            )

        # Pre-warm MCP client connections
        if hasattr(app.state, "mcp_client") and hasattr(app.state.mcp_client, "start"):
            try:
                await app.state.mcp_client.start()
            except Exception as exc:
                logger.warning(f"MCP client pre-warming failed: {exc}")

        logger.info("Kixora AI Gateway started successfully.")
        yield

    for bg_task in (catalog_sync_task, maintenance_task):
        if bg_task and not bg_task.done():
            bg_task.cancel()
            try:
                await bg_task
            except (asyncio.CancelledError, Exception):
                pass

    logger.info("Kixora AI Gateway shutting down.")
    if hasattr(app.state, "mcp_client") and hasattr(app.state.mcp_client, "close"):
        try:
            await app.state.mcp_client.close()
        except Exception:
            pass


MAX_REQUEST_BYTES = 2_621_440  # 2.5 MB


def create_app() -> FastAPI:
    """FastAPI application factory with lifespan, payload cap, and global exception handlers."""
    application = FastAPI(
        title="Kixora AI Gateway",
        description="Internal LangGraph + MCP Gateway for Kixora Footwear Shopping Assistant",
        version="1.0.0",
        lifespan=lifespan,
    )

    @application.middleware("http")
    async def limit_request_size(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > MAX_REQUEST_BYTES:
                    return JSONResponse(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        content={"detail": "Request payload exceeds the 2.5MB limit."},
                    )
            except ValueError:
                pass
        return await call_next(request)

    @application.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        logger.error(f"Unhandled exception on {request.url.path}: {exc}", exc_info=True)
        if is_rate_limit_error(exc):
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={
                    "chat_message": "We are currently experiencing high request volumes. Please try again shortly.",
                    "ui_action": "NONE",
                    "ui_payload": None,
                    "sources": [],
                    "thread_id": "",
                    "requires_confirmation": False,
                },
            )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An unexpected system error occurred. Please try again later."},
        )

    application.include_router(api_router)
    return application


app = create_app()
