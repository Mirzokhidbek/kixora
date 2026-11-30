# Kixora AI Shopping Assistant Service (`ai-agent`)

Production-ready LangGraph + FastMCP intelligent conversational shopping assistant for Kixora Premium Footwear.

The assistant directly controls the Kixora React UI (Main Page showcase, shoe filters, size availability, cart drawer, side-by-side product comparison, orders, and Human-In-The-Loop order confirmation modal) via real-time Server-Sent Events (SSE) token streaming.

---

## Architecture Overview

```
                                      ┌─────────────────────────────────────┐
                                      │   React Client (kixora-client)      │
                                      │   Port 8080 (Vite)                  │
                                      └──────────────────┬──────────────────┘
                                                         │ (SSE / HTTP)
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │   Express BFF Proxy (src/)          │
                                      │   Port 3001                         │
                                      └──────────────────┬──────────────────┘
                                                         │ Bearer Auth / HMAC
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │   FastAPI AI Gateway (ai-agent/api) │
                                      │   Port 8001                         │
                                      └──────────────────┬──────────────────┘
                                                         │
                     ┌───────────────────────────────────┼───────────────────────────────────┐
                     │                                   │                                   │
                     ▼                                   ▼                                   ▼
        ┌─────────────────────────┐         ┌─────────────────────────┐         ┌─────────────────────────┐
        │  LangGraph State Machine│         │   Policy RAG Retriever  │         │    FastMCP Tool Servers │
        │  - Router Node          │         │   - ChromaDB            │         │  - catalog_server       │
        │  - Product Node         │         │   - English Markdown    │         │  - orders_server        │
        │  - HITL Action Node     │         │   - Cosine Similarity   │         │    (stdio / in-process) │
        │  - SQLite Checkpointer  │         └─────────────────────────┘         └─────────────────────────┘
        └────────────┬────────────┘
                     │
                     ▼
        ┌─────────────────────────┐
        │   Demand Analytics      │
        │   - SQLite WAL Store    │
        │   - Zero-PII Aggregates │
        └─────────────────────────┘
```

---

## Features & Guardrails

1. **Deterministic UI Actions:** Emits strictly-typed UI payloads:
   - `SHOW_PRODUCTS`: Populates the Main Page `AIShowcase` with matched sneakers.
   - `OPEN_PRODUCT_DETAIL`: Opens a specific shoe drawer with detailed specifications.
   - `ADD_TO_CART`: Direct item insertion into client shopping basket.
   - `OPEN_CART`: Opens the shopping cart slider.
   - `OPEN_ORDERS`: Opens the order history drawer.
   - `SHOW_CONFIRM_MODAL`: Halts execution via LangGraph `interrupt()` for HITL confirmation.
   - `ORDER_UPDATED`: Notifies the frontend of state updates (e.g., cancelled `PAUSE` order).
   - `OPEN_AUTH_MODAL`: Prompts guest users to sign in when attempting restricted actions.
   - `APPLY_FILTER`: Sets collection, size, or price filters on the products screen.
   - `SHOW_SKELETON`: Renders skeleton loading cards while the agent queries the catalog.
   - `COMPARE_PRODUCTS`: Launches side-by-side product comparison drawer for selected shoes.
2. **Policy RAG:** Vector-indexed store policies (free shipping at $100+, 30-day returns, authenticity guarantee, loyalty points $10:1 point, and EU 38-45 shoe sizing).
3. **Catalog & Size Intelligence:** Checks exact EU size stock (`productSizeStock`) and real-time inventory. When budget is exceeded, displays closest alternatives transparently (`budgetExceeded: true`).
4. **Human-In-The-Loop (HITL):** Mutating operations (placing orders, cancelling PAUSE orders) trigger LangGraph `interrupt()` with SHA-256 idempotency key verification. Orders in `PROCESS` status are strictly blocked from cancellation.
5. **Adversarial Guardrails:** Rebuffs price haggling (quotes official catalog prices), ignores prompt injections embedded in product descriptions, deflects administrative system commands, and escalates out-of-scope inquiries to human support.
6. **Zero-PII Demand Analytics:** Captures search queries, category interest, price budgets, and zero-match searches in high-performance SQLite (WAL mode) with an admin summary endpoint (`GET /internal/ai/analytics/summary`).

---

## Directory Structure

```
ai-agent/
├── domain/                 # Domain business models, store rules client & intent definitions
├── agent/
│   ├── graph.py            # LangGraph state machine with SQLite checkpointer & HITL
│   ├── nodes/              # Clean Architecture node implementations (router, product, policy, cart, order, action, respond)
│   ├── prompts/            # Specialized system prompts per node with Pydantic schemas
│   └── state.py            # AgentState TypedDict schema
├── api/
│   ├── main.py             # FastAPI Gateway (lifespan, dependencies, middleware)
│   ├── routers/            # Domain routers (chat, confirm, health, analytics)
│   └── services/           # ChatService, SSEStreamer, LockManager
├── analytics/
│   └── store.py            # Zero-PII SQLite analytics store (WAL mode enabled)
├── mcp_servers/
│   ├── catalog_server.py   # FastMCP catalog search, detail, collection tools with fallback
│   ├── orders_server.py    # FastMCP order history, creation, and cancellation tools
│   └── client.py           # InProcessMCPClient and StdioMCPClient
├── policies/               # Immutable git-tracked English policy markdown documents
│   ├── authenticity_and_drops.md
│   ├── payment_and_orders.md
│   ├── returns.md
│   ├── shipping.md
│   └── sizing.md
├── rag/
│   ├── ingest.py           # Markdown chunking and ChromaDB ingestion pipeline
│   └── retriever.py        # Cosine similarity retrieval with threshold filtering
├── schemas/
│   └── contracts.py        # Pydantic models & 11 UIActionType enums
├── data/                   # Persistent storage (mounted to Docker volume)
│   ├── chroma_db/          # Persistent ChromaDB vector store
│   ├── checkpoints.db      # SQLite conversational checkpoint database (WAL mode)
│   └── analytics.db        # SQLite zero-PII demand analytics database (WAL mode)
└── tests/
    ├── eval_cases.py       # 30 golden evaluation test cases across 5 categories
    ├── eval_fixtures.py    # 13 shoe catalog fixtures, mock users & respx endpoints
    ├── run_eval.py         # Production evaluation harness CLI (--dry-run & live)
    └── test_*.py           # Complete unit test suite (48 passing tests)
```

---

## Local Setup & Development

### 1. Python Environment Setup

```bash
cd ai-agent
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Ensure your `.env` contains:
```env
GOOGLE_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
EMBEDDING_MODEL=models/gemini-embedding-001
KIXORA_API_URL=http://localhost:3001
INTERNAL_API_SECRET=your_strong_internal_api_secret
CHROMA_DIR=./data/chroma_db
ANALYTICS_DB=./data/analytics.db
POLICIES_DIR=./policies
RAG_SIMILARITY_THRESHOLD=0.75
USE_MCP_STDIO=true
```

### 2. Ingest Store Policies into ChromaDB

```bash
cd ai-agent
PYTHONPATH=. .venv/bin/python -m rag.ingest
```

### 3. Run FastAPI AI Gateway

```bash
cd ai-agent
PYTHONPATH=. .venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8001 --reload
```

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthz` | Lightweight liveness probe (used by Docker healthcheck) | Public |
| `GET` | `/internal/ai/health` | Comprehensive readiness report (`graph_ready`, `policies_count`, `analytics_ready`) | Public |
| `POST` | `/internal/ai/chat` | Non-streaming turn request (returns full JSON payload) | `Bearer INTERNAL_API_SECRET` |
| `POST` | `/internal/ai/chat/stream` | Real-time Server-Sent Events (SSE) streaming endpoint | `Bearer INTERNAL_API_SECRET` |
| `POST` | `/internal/ai/confirm` | Resumes an `interrupt()`-halted thread with idempotency key | `Bearer INTERNAL_API_SECRET` |
| `GET` | `/internal/ai/analytics/summary` | Admin-only aggregate demand analytics breakdown | `Bearer INTERNAL_API_SECRET` |

---

## Running the 30-Question Evaluation Suite

The evaluation suite validates the agent across 5 core categories:
1. **Product Discovery & Nuance (8 cases):** Multi-attribute filters, brand searches, budget overruns, and out-of-stock sizes.
2. **Policy RAG & Store Rules (6 cases):** Shipping thresholds ($100 free / $5), 30-day returns, authenticity guarantee, loyalty points, and installment credit fallback.
3. **Cart & Orders (6 cases):** Size prompts before addition, viewing cart snapshot, member order history, and guest authentication requirements.
4. **HITL Actions & Isolation (5 cases):** Delivery fee calculation, PAUSE order cancellation with confirmation interrupt, PROCESS order block, and unauthorized order security.
5. **Adversarial & Guardrails (5 cases):** Price haggling refusal, prompt injection defense, chitchat greeting, human operator handoff, and system override deflection.

### Run Offline Dry-Run (< 1 second, 0 token cost, 100% deterministic):

```bash
cd ai-agent
PYTHONPATH=. .venv/bin/python -m tests.run_eval --dry-run
```

Expected output:
```
================================================================================
  EVALUATION SUMMARY REPORT
================================================================================
  Overall Score:        30/30 (100.0%)
  Total Duration:       0.35 seconds (avg 11.7ms / case)
  Token Footprint:      ~368 in / ~3063 out
  Estimated Cost:       $0.00095 USD
--------------------------------------------------------------------------------
  Category Breakdown:
    ✅ cart_order       6/6 (100%)
    ✅ guardrails       5/5 (100%)
    ✅ hitl_security    5/5 (100%)
    ✅ policy           6/6 (100%)
    ✅ product          8/8 (100%)
================================================================================
✨ SUCCESS: All 30 evaluation cases passed 100% successfully.
```

### Run Live Against Gemini API:

```bash
cd ai-agent
PYTHONPATH=. .venv/bin/python -m tests.run_eval --live --mcp inprocess
```

### Run Full Pytest Suite:

```bash
cd ai-agent
PYTHONPATH=. .venv/bin/pytest -v tests/
```
