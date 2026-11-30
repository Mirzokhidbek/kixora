# ADR 0005: SQLite WAL Mode & Multi-Node Evolution Path

## Status
**Accepted** (Implemented in Phase 9 & Refactored in R3)

## Context
The Kixora AI Assistant requires lightweight, persistent storage for two core capabilities:
1. **LangGraph Checkpointer:** Saves graph state, history, and paused interrupt states across turns (`checkpoints.db`).
2. **Zero-PII Demand Analytics:** Records anonymized product search terms, unmet demand queries, and intent distributions (`analytics.db`).

In production environments, concurrent requests can trigger `sqlite3.OperationalError: database is locked` if default SQLite rollback journal settings are used. Furthermore, scaling from a single VPS to a multi-node container cluster requires a clear architectural evolution path.

## Decision
Configure SQLite with Write-Ahead Logging (WAL) and strict single-worker concurrency controls for the current deployment phase, while maintaining clean repository abstractions for zero-friction migration to PostgreSQL and Redis:

### 1. SQLite Production Hardening
On application startup, both `analytics.db` and `checkpoints.db` execute SQLite optimization PRAGMAs:
```sql
PRAGMA journal_mode=WAL;
PRAGMA synchronous=NORMAL;
PRAGMA busy_timeout=5000;
```
* **WAL Mode:** Allows concurrent readers while a writer commits, eliminating read-write contention.
* **Busy Timeout:** Configures a 5,000ms retry window before raising lock exceptions.
* **Container Process Model:** The FastAPI container runs with `--workers 1` using Uvicorn's asynchronous event loop. An in-memory `LockManager` serializes requests per `thread_id` to guarantee linear turn execution per conversation thread.

### 2. Multi-Node Scale-Out Evolution Path
To scale beyond a single container node:
```
Current (Single-Node VPS / Docker)        Scale-Out Target (Multi-Node K8s)
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│ FastAPI Container (--workers 1) │       │ FastAPI Pods (Stateless Replica)│
│  - AsyncSqliteSaver             │       │  - PostgresSaver (checkpoints)  │
│  - AnalyticsStore (SQLite WAL)  │  ───► │  - PostgresAnalyticsStore       │
│  - LockManager (asyncio locks)  │       │  - RedisLockManager (Redlock)   │
└─────────────────────────────────┘       └─────────────────────────────────┘
```
* **Checkpoints:** Replace `AsyncSqliteSaver.from_conn_string("checkpoints.db")` with LangGraph's official `PostgresSaver.from_conn_string(os.getenv("DATABASE_URL"))`.
* **Demand Analytics:** Replace `AnalyticsStore` SQLite queries with PostgreSQL connection pool (asyncpg / SQLAlchemy).
* **Distributed Locks:** Replace in-memory `LockManager` with Redis distributed locks (`redis-py` / Redlock).

Because all database access in the AI agent is encapsulated within repository boundaries (`AnalyticsStore` and `api.services.lock_manager`), changing the backing store requires zero modifications to LangGraph nodes or prompt logic.

## Consequences
### Positive
* **Zero Lock Contention:** High-throughput read and write operations execute without database lock timeouts.
* **Low Operational Footprint:** Zero additional infrastructure services (Postgres/Redis) required for single-node VPS deployment.
* **Seamless Scalability:** Clean abstraction layers allow dropping in PostgreSQL and Redis when horizontal clustering is required.

### Trade-offs
* Multi-container deployments cannot share the local SQLite file without cluster-aware storage solutions (NFS/EFS), which are discouraged for SQLite; multi-node clusters must adopt the PostgreSQL/Redis migration path.
