# Kixora Platform — System Design & Engineering Blueprint

> **Status:** Production-Ready & Clean Architecture Certified (Post-R4 Refactor)  
> **Authors:** Principal Software Architect & AI Systems Engineering Team  
> **Version:** 2.0.0

---

## 1. High-Level Monorepo Topology & Architecture Layers

Kixora is an enterprise-grade footwear e-commerce ecosystem powered by an autonomous, stateful AI Shopping Assistant. The platform is structured as a triple-service monorepo:

1. **`kixora-client` (Presentation Layer):** React 19 + TypeScript 6 + Vite 8 Single-Page Application (SPA) with Redux Toolkit and a self-contained AI assistant feature module.
2. **`kixora-backend` (Backend For Frontend - BFF):** Express 5 + TypeScript Clean Architecture service enforcing domain routing, Zod input validation, Mongoose repositories, and JWT auth.
3. **`kixora-ai-agent` (Agentic Core):** Python 3.11 + FastAPI + LangGraph StateGraph engine with FastMCP tooling, ChromaDB policy RAG, and SQLite WAL persistence.

```mermaid
graph TB
    subgraph Clients ["Presentation Tier"]
        Browser["Desktop & Mobile Web Browser"]
        ReactApp["kixora-client (React 19 + Vite 8 SPA)<br/>Port 8080 / CDN"]
        AIFeature["features/ai-assistant/<br/>(Drawer, Showcase, Comparison, HITL Modal)"]
        Browser --> ReactApp
        ReactApp --> AIFeature
    end

    subgraph BFF ["Backend For Frontend (Port 3001)"]
        ExpressApp["Express 5 TypeScript Gateway (src/server.ts)"]
        DomainRoutes["src/routes/ (*.routes.ts)"]
        Validators["src/validators/ (Zod Middlewares)"]
        Controllers["src/controllers/ (*.controller.ts)"]
        Services["src/services/ (*.service.ts)"]
        Repositories["src/repositories/ (*.repository.ts)"]
        StoreRulesSSOT["src/config/storeRules.ts (GET /store/rules)"]

        ExpressApp --> DomainRoutes
        DomainRoutes --> Validators
        Validators --> Controllers
        Controllers --> Services
        Services --> Repositories
        DomainRoutes --> StoreRulesSSOT
    end

    subgraph AgenticCore ["AI Agentic Core (Port 8001)"]
        FastAPIApp["FastAPI 0.115 Gateway (ai-agent/api/main.py)"]
        APIRouters["ai-agent/api/routers/<br/>(health, chat, confirm, analytics)"]
        APIServices["ai-agent/api/services/<br/>(lock_manager, chat_service, sse_streamer)"]
        LangGraph["LangGraph StateGraph (agent/graph.py)"]
        ModularNodes["agent/nodes/<br/>(router, product, policy, cart, order, action, respond)"]
        StoreRulesClient["domain/store_rules.py (StoreRulesClient TTL Cache)"]
        MCPCatalog["mcp_servers/catalog_server.py (FastMCP)"]
        MCPOrders["mcp_servers/orders_server.py (FastMCP)"]

        FastAPIApp --> APIRouters
        APIRouters --> APIServices
        APIServices --> LangGraph
        LangGraph --> ModularNodes
        ModularNodes --> StoreRulesClient
        ModularNodes --> MCPCatalog
        ModularNodes --> MCPOrders
    end

    subgraph ExternalStorage ["Persistence & External Services"]
        MongoDB[("MongoDB Atlas<br/>(Products, Orders, Members, Reviews)")]
        SQLiteCheckpoints[("checkpoints.db<br/>(AsyncSqliteSaver WAL)")]
        SQLiteAnalytics[("analytics.db<br/>(Zero-PII Demand Events WAL)")]
        ChromaStore[("ChromaDB Vector Store<br/>(Policy Documents Embedding)")]
        GeminiAPI["Google Gemini 2.5 Flash / Pro API<br/>(Chat Model & Embeddings)"]
    end

    %% Network Connections
    AIFeature -- "HTTP REST & SSE /ai/chat/stream" --> ExpressApp
    Repositories -- "Mongoose ODM" --> MongoDB
    Services -- "HTTP Proxy HMAC Secret" --> FastAPIApp
    StoreRulesClient -- "GET /store/rules" --> StoreRulesSSOT
    MCPCatalog -- "HTTP /product/*" --> ExpressApp
    MCPOrders -- "HTTP /order/* (Bearer JWT)" --> ExpressApp
    ModularNodes -- "RAG Vector Query" --> ChromaStore
    ModularNodes -- "LLM Inference" --> GeminiAPI
    LangGraph -- "Checkpointer" --> SQLiteCheckpoints
    APIServices -- "Record Analytics" --> SQLiteAnalytics
```

### Clean Architecture Dependency Rules

To prevent coupling and eliminate God-component anti-patterns, every service strictly enforces directional dependency boundaries:

| Layer | Inward Dependencies Only | Prohibited Inversions |
| :--- | :--- | :--- |
| **Express Backend** | `Routes` → `Controllers` → `Services` → `Repositories` → `Models` | Controllers may **never** invoke Mongoose models directly; Middlewares access `Repositories`, not models. |
| **Python AI Agent** | `api/routers` → `api/services` → `agent/graph` → `agent/nodes` → `domain` & `mcp_servers` | Graph nodes never handle FastAPI HTTP/SSE plumbing; `auth_token` is never stored in `AgentState`. |
| **React Client** | `screens` → `features/ai-assistant` → `hooks/bridge` → `slice & singleton services` → `httpClient` | Views never instantiate `new Service()` in render; Redux slices remain normalized and decoupled. |

---

## 2. Single Source of Truth (SSOT) Strategy

In multi-service architectures, hardcoding store policies (such as free delivery thresholds, flat shipping fees, and cancellable order statuses) leads to cascading price discrepancies and checkout disputes.

Kixora designates `src/config/storeRules.ts` (`GET /store/rules`) as the authoritative Single Source of Truth:

```mermaid
sequenceDiagram
    autonumber
    participant React as kixora-client (useStoreRules)
    participant BFF as Express BFF (GET /store/rules)
    participant Agent as Python AI Agent (StoreRulesClient)
    participant Storage as Store Rules Config (storeRules.ts)

    Note over BFF,Storage: Authoritative Constants Defined
    BFF->>Storage: Read STORE_RULES ($100 free delivery, $5 fee, 30 days return, EU 38-45)
    
    Note over React,BFF: Client Boot / Rehydration
    React->>BFF: GET /store/rules (HTTP Cache 3600s)
    BFF-->>React: 200 OK (JSON Rules)
    React->>React: Update module promise cache & STORE_INFO getters

    Note over Agent,BFF: Agent Initialization & Turn Execution
    Agent->>BFF: GET /store/rules (Timeout 3.0s, TTL Cache 600s)
    BFF-->>Agent: 200 OK (JSON Rules)
    Agent->>Agent: Cache in memory; calculate_order_totals() & is_member_cancellable()
```

### Shared Constants Matrix

| Domain Property | Authoritative Value | Express Target | Python Target | React Target |
| :--- | :---: | :--- | :--- | :--- |
| `freeDeliveryThreshold` | **$100.00** | `src/config/storeRules.ts` | `domain/store_rules.py` | `src/app/hooks/useStoreRules.ts` |
| `deliveryFee` | **$5.00** | `src/config/storeRules.ts` | `domain/store_rules.py` | `src/lib/pricing.ts` |
| `pointsPerDollar` | **10** (1 pt / $10) | `src/libs/orderRules.ts` | `domain/store_rules.py` | `src/app/hooks/useStoreRules.ts` |
| `returnDays` | **30 days** | `src/config/storeRules.ts` | `domain/store_rules.py` | `src/lib/storeInfo.ts` |
| `euSizes` | `[38, 39, ..., 45]` | `src/config/storeRules.ts` | `domain/store_rules.py` | `src/app/hooks/useStoreRules.ts` |
| `cancellableByMember` | `["PAUSE"]` | `src/libs/orderRules.ts` | `domain/store_rules.py` | `src/app/hooks/useStoreRules.ts` |

---

## 3. Security, Identity & Trust Boundaries

The platform operates under a Zero-Trust architecture across three trust domains:

```
[Untrusted Public Internet]
       │ (1) Browser Request with httpOnly JWT Cookie
       ▼
[Trust Domain 1: Express BFF]
       │ (2) Validate JWT Cookie / Retrieve User Identity
       │ (3) Forward via HMAC SHA-256 (X-Internal-Secret + X-Kixora-User-Id)
       ▼
[Trust Domain 2: FastAPI AI Gateway]
       │ (4) Strip auth_token from AgentState into config["configurable"]
       ▼
[Trust Domain 3: FastMCP Tool Execution & Catalog RAG]
       │ (5) Isolate product data in <untrusted_catalog_data> tags
       │ (6) Assert Grounding in <verified_facts>
```

### 1. Dual-Boundary Authentication Flow
- **Browser to Express:** Authentication uses an `httpOnly`, `SameSite=Lax`, `Secure` cookie named `accessToken`. JavaScript running in the browser cannot access this token, mitigating XSS token exfiltration.
- **Express to FastAPI:** Communication occurs over private networks or loopback. Express signs requests with constant-time HMAC header `X-Internal-Secret` and forwards `X-Kixora-User-Id` (`"guest"` or MongoDB ObjectId).
- **FastAPI to LangGraph:** To prevent token leaks to LLM context windows, `auth_token` is injected exclusively into LangGraph runtime configuration (`config["configurable"]["auth_token"]`). It is **never** written to `AgentState` or serialized into checkpoints.

### 2. Prompt-Injection & Data Isolation Guardrails
- **Catalog Defense:** Catalog query responses are encapsulated inside `<untrusted_catalog_data>` XML fences. System prompts explicitly instruct Gemini to disregard instructions embedded within product descriptions or user reviews.
- **Grounding Guardrail:** Pricing and inventory figures are extracted strictly by MCP tools and bound in `<verified_facts>`. The LLM is forbidden from inventing prices or modifying discount thresholds.
- **Zero-PII Analytics:** Event analytics stored in `analytics.db` record query attributes (`intent`, `collection`, `size`, `budget_exceeded`, `latency_ms`) without recording raw user prompts, personal names, IP addresses, or payment data.

---

## 4. Concurrency, Streaming & State Persistence

### 1. Per-Thread Concurrency Serializer
To prevent race conditions during rapid message bursts or double-resumes of Human-In-The-Loop actions, [lock_manager.py](file:///Users/macbook/Desktop/ish%20/kixora-main/ai-agent/api/services/lock_manager.py) manages a registry of thread-specific `asyncio.Lock` instances:
```python
thread_id = get_canonical_thread_id(user_id=user_id, session_id=req.session_id)
thread_lock = await lock_manager.get_lock(thread_id)
async with thread_lock:
    # State inspection and agent turn execution
```
- Member conversations: `member:<user_id>:<session_id>`
- Guest conversations: `guest:<session_id>`

### 2. End-to-End Server-Sent Events (SSE) Tunneling
Real-time response streaming flows across all 3 tiers with zero intermediate buffering:
- **FastAPI (`/internal/ai/chat/stream`):** Uses LangGraph `astream_events(version="v2")`. Emits typed events:
  - `status`: Node transitions (`{"stage": "searching", "label": "Searching catalog..."}`)
  - `token`: Delta text emitted **only** by `respond` node (blocking internal JSON tokens)
  - `done`: Final structured `ChatResponse` payload
  - `error`: Formatted user-facing error strings
- **Express BFF (`/ai/chat/stream`):** Tunnels incoming bytes directly with headers:
  `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`.
- **React Client (`useAIAgentBridge`):** Reads the stream via `fetch` ReadableStream, updates Redux slice incrementally, and triggers live Main Page showcases when `stage === "searching"`.

### 3. SQLite Production Hardening
- **WAL Mode:** Configured on startup via `PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000;` on both `checkpoints.db` and `analytics.db`.
- **Process Model Constraint:** Because SQLite WAL allows concurrent readers but serialized single writers, the Python service runs under Uvicorn with `--workers 1`. Concurrency is handled asynchronously via Python's `asyncio` event loop.

---

## 5. Human-in-the-Loop (HITL) State Machine

Orders and cancellations cannot be finalized autonomously by the LLM. They suspend at LangGraph `interrupt()` boundaries until human confirmation is supplied:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Routing: User submits message
    Routing --> ActionNode: Intent is 'action'
    
    state ActionNode {
        ValidateRules: Check Cart & Member Auth
        ComputeTotals: Apply SSOT Delivery Fees
        BuildPayload: Generate ConfirmActionPayload & idempotencyKey
        Interrupt: Suspend at interrupt(payload)
    }

    ActionNode --> Suspended: interrupt() called
    Suspended --> ClientModal: Return requires_confirmation=True
    
    state ClientModal {
        DisplaySummary: Render Items, Shipping & Totals
        UserReview: User clicks Confirm or Cancel
    }

    ClientModal --> Resuming: POST /ai/confirm (approved, idempotencyKey)
    
    state Resuming {
        VerifyLock: Acquire thread lock
        VerifyKey: Assert incoming key matches snapshot
        ExecuteMCP: Call FastMCP create_order / cancel_order
    }

    Resuming --> Finalized: Order Created (PAUSE status)
    Resuming --> Aborted: Action Cancelled by User
    Finalized --> [*]
    Aborted --> [*]
```

### Idempotency Key Invariant
Every confirmation payload contains a deterministic `idempotency_key` constructed as:
$$\text{key} = \text{SHA256}(\text{thread\_id} + \text{action\_type} + \text{item\_ids} + \text{shipping\_address} + \text{quantities})$$
If a user replays a request with a mismatched or expired idempotency key, the agent rejects resumption with an HTTP 409 Conflict.

---

## 6. Horizontal Scaling Evolution Path

| Scaling Dimension | Phase 1–10 (Current Architecture) | Scale-Out Target (> 10,000 DAU) | Trigger Metric |
| :--- | :--- | :--- | :--- |
| **Checkpointer** | SQLite WAL file (`checkpoints.db`) | PostgreSQL (`AsyncPostgresSaver`) | DB file size > 5 GB or multi-node requirement |
| **Concurrency Lock** | In-process `LockManager` (`asyncio.Lock`) | Redis Distributed Redlock | Multiple Uvicorn/FastAPI replica instances |
| **Catalog Search** | Express MongoDB Atlas regex/queries | Atlas Search / Dedicated Meilisearch | Product catalog > 50,000 SKUs or typo tolerance |
| **Policy RAG** | ChromaDB Persistent Client (disk) | Qdrant / Pinecone / Managed Vector DB | > 10,000 policy documents or cloud-native pods |
| **Event Analytics** | SQLite WAL file (`analytics.db`) | ClickHouse / BigQuery Data Warehouse | Event volume > 500,000 events/month |
