# KIXORA AI Shopping Assistant: System Architecture & Technical Specification

> **Target Audience:** Principal AI Engineers, Full-Stack Architects, DevOps Specialists, and Technical Interviewers.  
> **Status:** Production-Ready (Phases 1–10 & Clean Architecture Refactoring Complete).  
> **Related Documentation:** [System Design Blueprint](SYSTEM_DESIGN.md) | [Complete API Reference](API_REFERENCE.md) | [Architecture Decision Records](adr/README.md)

---

## 1. System Architecture Overview

The Kixora AI Shopping Assistant is an enterprise-grade agentic system orchestrating a **React 19 Frontend**, an **Express 5 BFF Gateway**, a **FastAPI 0.115 AI Agent Gateway**, a **LangGraph StateGraph Engine**, **FastMCP Microservices**, and a **ChromaDB Vector Store**.

```mermaid
graph TB
    subgraph Client["Presentation Layer (Client SPA - Port 8080)"]
        UI_Drawer["AIAssistantDrawer.tsx<br/>(features/ai-assistant/components/)"]
        UI_Showcase["AIShowcaseSection.tsx<br/>(features/ai-assistant/showcase/)"]
        UI_Compare["ProductComparisonDrawer.tsx<br/>(features/ai-assistant/comparison/)"]
        UI_Modal["AIConfirmOrderModal.tsx<br/>(HITL Confirmation Modal)"]
        Redux_Slice["aiAssistantSlice.ts<br/>(Active Showcase, Comparison, HITL)"]
        Bridge["useAIAgentBridge.ts<br/>(Action Dispatcher & Basket Sync)"]
        SSOT_Hook["useStoreRules.ts<br/>(SSOT Cache & Fallback)"]

        UI_Drawer --> Bridge
        Bridge --> Redux_Slice
        Redux_Slice --> UI_Showcase
        Redux_Slice --> UI_Compare
        Redux_Slice --> UI_Modal
        UI_Drawer --> SSOT_Hook
    end

    subgraph BFF["BFF Proxy Layer (Express 5 - Port 3001)"]
        Route_SSOT["GET /store/rules<br/>(src/routes/store.routes.ts)"]
        Route_Chat["POST /ai/chat<br/>(retrieveAuth)"]
        Route_Stream["POST /ai/chat/stream<br/>(SSE Tunneling)"]
        Route_Confirm["POST /ai/confirm<br/>(verifyAuth)"]
        Route_Analytics["GET /ai/analytics/summary<br/>(verifyAdminApi)"]
        BFF_AIService["AI.service.ts<br/>(Token Isolation & Streaming Pipe)"]
        BFF_Auth["extractToken & verifyAuth<br/>(JWT Bearer / httpOnly Cookie)"]
        BFF_Admin["verifyAdminApi<br/>(Role: RESTAURANT / Admin)"]

        Route_Chat --> BFF_Auth
        Route_Stream --> BFF_Auth
        Route_Confirm --> BFF_Auth
        Route_Analytics --> BFF_Admin
        Route_Chat --> BFF_AIService
        Route_Stream --> BFF_AIService
        Route_Confirm --> BFF_AIService
    end

    subgraph Gateway["AI Agent Gateway (FastAPI - Port 8001)"]
        FastAPI_App["api/main.py<br/>(FastAPI Lifespan)"]
        Routers["api/routers/<br/>(chat.py, confirm.py, health.py, analytics.py)"]
        Dep_Secret["verify_internal_secret<br/>(HMAC Shared Secret)"]
        Dep_Lock["LockManager<br/>(Per-Thread asyncio.Lock)"]
        Dep_Thread["get_canonical_thread_id<br/>(member:ID:sess / guest:sess)"]
        SSE_Stream["api/services/sse_streamer.py<br/>(astream_events v2: status, token, done)"]
        Analytics_DB[("analytics.db<br/>(SQLite WAL, Zero-PII)")]

        FastAPI_App --> Routers
        Routers --> Dep_Secret
        Dep_Secret --> Dep_Lock
        Dep_Lock --> Dep_Thread
        FastAPI_App --> Analytics_DB
        Routers --> SSE_Stream
    end

    subgraph Graph["Agent Core (LangGraph StateGraph)"]
        Node_Reset["reset_turn_node<br/>(Clears transient actions)"]
        Node_Router["router_node<br/>(7-way Intent Classification)"]
        Node_Product["product_node<br/>(Search, Detail, Compare)"]
        Node_Policy["policy_node<br/>(Query Rewrite & RAG)"]
        Node_Order["order_node<br/>(Order History View)"]
        Node_Action["action_node<br/>(HITL interrupt() Orders)"]
        Node_Respond["respond_node<br/>(Zero-Trust Grounded Synthesis)"]
        Prompts["agent/prompts/<br/>(Dedicated Prompts per Node)"]
        Checkpoints_DB[("checkpoints.db<br/>(AsyncSqliteSaver WAL)")]

        Node_Reset --> Node_Router
        Node_Router -->|product| Node_Product
        Node_Router -->|policy| Node_Policy
        Node_Router -->|order| Node_Order
        Node_Router -->|action| Node_Action
        Node_Product --> Node_Respond
        Node_Policy --> Node_Respond
        Node_Order --> Node_Respond
        Node_Action --> Node_Respond
        Nodes -.-> Prompts
        Graph -.-> Checkpoints_DB
    end

    subgraph MCP["Model Context Protocol (FastMCP - Stdio)"]
        MCP_Catalog["catalog_server.py<br/>(search, detail, check_size)"]
        MCP_Orders["orders_server.py<br/>(get_orders, create, cancel)"]
    end

    subgraph Storage["Databases & External APIs"]
        Chroma_DB[("ChromaDB Vector Store<br/>(models/gemini-embedding-001)")]
        Policy_Files["ai-agent/policies/<br/>(5 Grounded Markdown Docs)"]
        Mongo_DB[("MongoDB Atlas<br/>(Products, Orders, Members)")]
        Gemini_API["Google Gemini Flash<br/>(Structured LLM)"]
    end

    Client -- "SSE / JSON" --> BFF
    BFF -- "Internal Network + Secret" --> Gateway
    Gateway --> Graph
    Node_Product --> MCP_Catalog
    Node_Action --> MCP_Orders
    Node_Order --> MCP_Orders
    Node_Policy --> Chroma_DB
    Policy_Files --> Chroma_DB
    MCP_Catalog -- "REST API" --> BFF
    MCP_Orders -- "REST API" --> BFF
    BFF --> Mongo_DB
    Node_Router -.-> Gemini_API
    Node_Respond -.-> Gemini_API
```

---

## 2. Real-Time SSE Streaming & Main Page Control

The assistant streams server-sent events across three distinct network hops (`FastAPI` -> `Express BFF` -> `Vite React Client`) while controlling the Main Page in real time.

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer (Browser)
    participant Client as React Client (Bridge)
    participant Redux as Redux (aiAssistantSlice)
    participant BFF as Express BFF Proxy (AI.service.ts)
    participant Gateway as FastAPI Gateway (sse_streamer.py)
    participant Graph as LangGraph Engine
    participant Gemini as Google Gemini API

    User->>Client: "Show me running shoes under $120"
    Client->>Redux: startStreamingMessage()
    Client->>BFF: POST /ai/chat/stream
    BFF->>Gateway: POST /internal/ai/chat/stream (X-Internal-Secret)

    activate Gateway
    Gateway->>Gateway: Acquire per-thread asyncio.Lock
    Gateway->>Graph: astream_events(version="v2")

    Graph->>Gateway: on_chain_start (router_node)
    Gateway-->>BFF: event: status {"stage": "routing", "label": "Analyzing your request..."}
    BFF-->>Client: event: status
    Client->>Redux: setStreamingStatus("routing")

    Graph->>Gateway: on_chain_start (product_node)
    Gateway-->>BFF: event: status {"stage": "searching", "label": "Searching footwear catalog and stock..."}
    BFF-->>Client: event: status
    Client->>Redux: setShowcaseLoading(true) (Main Page Skeleton Loader)

    Graph->>Gemini: ainvoke(respond_node)
    loop Token Streaming (Filtered to respond_node only)
        Gemini->>Graph: on_chat_model_stream (delta)
        Graph->>Gateway: delta token
        Gateway-->>BFF: event: token {"delta": "We found..."}
        BFF-->>Client: event: token
        Client->>Redux: appendStreamingToken(delta)
    end

    Graph->>Gateway: Node output: ui_action="SHOW_PRODUCTS", ui_payload={products: [...]}
    Gateway->>Gateway: Record Zero-PII Demand Analytics (ai_events)
    Gateway-->>BFF: event: done {chat_message, ui_action, ui_payload}
    Gateway->>Gateway: Release asyncio.Lock
    deactivate Gateway

    BFF-->>Client: event: done
    Client->>Redux: finalizeStreamingMessage()
    Client->>Redux: setActiveShowcase(products)
    Client->>User: Smoothly scroll to #ai-showcase-section
```

---

## 3. Human-in-the-Loop (`interrupt()`) Order Confirmation

Mutating operations (creating an order or cancelling an unpaid order) require verified customer approval via LangGraph's native `interrupt()` primitive.

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer (Signed In)
    participant Client as React Client (Drawer)
    participant Modal as AIConfirmOrderModal
    participant BFF as Express BFF Proxy
    participant Gateway as FastAPI Gateway
    participant ActionNode as action_node.py
    participant Checkpointer as AsyncSqliteSaver (checkpoints.db)
    participant OrdersMCP as orders_server.py (MCP)

    User->>Client: "Place an order for 1 pair of Pegasus to Portland"
    Client->>BFF: POST /ai/chat/stream (Bearer JWT)
    BFF->>Gateway: POST /internal/ai/chat/stream (X-Kixora-User-Id, Bearer)
    Gateway->>ActionNode: invoke with cart_snapshot
    
    activate ActionNode
    ActionNode->>ActionNode: Calculate Subtotal & Delivery Fee ($0 >= $100, $5 < $100)
    ActionNode->>ActionNode: Generate deterministic idempotency_key
    ActionNode->>ActionNode: interrupt({actionType: "CREATE_ORDER", summaryText, idempotencyKey})
    ActionNode->>Checkpointer: Save interrupted execution graph state
    deactivate ActionNode

    Gateway-->>BFF: event: done {ui_action: "SHOW_CONFIRM_MODAL", ui_payload: {...}, thread_id}
    BFF-->>Client: event: done
    Client->>Modal: setPendingConfirmation(payload)
    Modal->>User: Display Order Summary, Total ($), and "Confirm Order" button

    User->>Modal: Clicks "Confirm Order"
    Modal->>BFF: POST /ai/confirm {threadId, approved: true, idempotencyKey}
    BFF->>BFF: verifyAuth: validate JWT & account status
    BFF->>Gateway: POST /internal/ai/confirm (X-Internal-Secret, user_id, auth_token)

    activate Gateway
    Gateway->>Gateway: Verify thread ownership (thread_id matches member:<user_id>:<session_id>)
    Gateway->>Gateway: Verify active interrupt exists (409 if replay / duplicate)
    Gateway->>ActionNode: Command(resume={"approved": true, "idempotency_key": key})
    activate ActionNode
    ActionNode->>ActionNode: Verify resume idempotency_key == confirm_payload.idempotencyKey
    ActionNode->>OrdersMCP: create_order(auth_token, items, shipping)
    OrdersMCP-->>ActionNode: {"order_id": "ord_1029", "status": "PAUSE"}
    ActionNode-->>Gateway: ui_action="ORDER_UPDATED", direct_response="Order #ord_1029 created!"
    deactivate ActionNode
    Gateway-->>BFF: ChatResponse {ui_action: "ORDER_UPDATED", ...}
    deactivate Gateway

    BFF-->>Client: Response 200 OK
    Client->>Modal: clearPendingConfirmation()
    Client->>Client: Basket clear (onDeleteAll) & navigate("/orders")
    Client->>User: Display Top-Right Success Notification
```

---

## 4. UI Action Protocol Contract Table

The bridge protocol binds the LangGraph agent to React UI state. Every turn returns a typed `ui_action` and strongly-validated `ui_payload`.

| `UIActionType` | Emitted by Node | Payload Schema (`ui_payload`) | Frontend Behavior & Redux Action |
| :--- | :--- | :--- | :--- |
| `SHOW_PRODUCTS` | `product_node` | `{ title: str, products: ProductCardDTO[], filters: dict, budgetExceeded: bool }` | Dispatches `setActiveShowcase`, renders responsive product grid on Main Page, smoothly scrolls to `#ai-showcase-section`. |
| `COMPARE_PRODUCTS` | `product_node` | `{ title: str, products: ProductCardDTO[] }` | Dispatches `setActiveComparison`, renders side-by-side specs matrix (price, material, midsole, outsole, rating, sizes, inventory status) on Main Page. |
| `OPEN_PRODUCT_DETAIL`| `product_node` | `{ product: ProductCardDTO }` or `{ productId: str }` | Navigates client router directly to `/products/:id`. |
| `ADD_TO_CART` | `product_node` / `cart_node` | `{ product: ProductCardDTO, quantity: int, size: int }` | Calls `onAdd(product, quantity, size)`, synchronizes `useBasket`, shows subtle success alert toast. |
| `OPEN_CART` | `cart_node` | `None` | Triggers `openBasketDrawer()` opening client slide-out shopping bag. |
| `OPEN_ORDERS` | `order_node` | `None` | Navigates client router to `/orders` and triggers order history data refresh. |
| `SHOW_CONFIRM_MODAL` | `action_node` (`interrupt()`) | `{ actionType: str, summaryText: str, items: list, subtotal: float, deliveryFee: float, total: float, shipping: dict, idempotencyKey: str }` | Dispatches `setPendingConfirmation`, opens modal backdrop prompting user for one-click approval or rejection. |
| `SHOW_POLICY_CARD` | `policy_node` | `{ sources: SourceRef[], title: str }` | Renders clickable policy reference badges inside drawer with similarity confidence and doc titles. |
| `OPEN_AUTH_MODAL` | `order_node` / `action_node` | `None` | Opens login/signup modal when a guest customer attempts protected account actions. |
| `ORDER_UPDATED` | `action_node` (resume) | `{ orderId: str, status: str }` | Clears confirmation modal, empties active shopping bag, navigates to `/orders`, shows success alert. |
| `NONE` | All nodes | `None` | Standard conversational reply without UI mutations. |

---

## 5. Security Matrix & Guardrails

| Guardrail / Layer | Threat Model | Implementation Mechanism | Enforcement Point |
| :--- | :--- | :--- | :--- |
| **Zero-Trust Pricing & Inventory** | LLM hallucinating fake discounts, lower prices, or ghost stock. | Strict DB-only prices from MongoDB via MCP tools; prompt injection barrier `<untrusted_catalog_data>`. | `agent/prompts/respond.py` & `agent/nodes/respond.py` |
| **Hidden Auth Token** | Token leakage into conversation context or LLM training logs. | Bearer JWT is passed **strictly** in `RunnableConfig["configurable"]["auth_token"]`; never saved in `AgentState` or chat messages. | `api/routers/chat.py` & `api/services/chat_service.py` |
| **HITL Interrupt Validation** | CSRF, replay attacks, or unauthorized order creation/cancellation. | Deterministic `idempotency_key` bound to user, thread, and payload hash; checked upon `Command(resume=...)`. Replay attempts return `409 Conflict`. | `agent/nodes/action.py` & `api/routers/confirm.py` |
| **Canonical Thread Isolation** | Cross-tenant data leakage across user sessions. | Canonical IDs enforce namespace: `member:{user_id}:{session_id}` for authenticated users and `guest:{session_id}` for guests. | `api/dependencies.py` |
| **Single-Worker Concurrency Lock** | Race conditions on concurrent user turns. | In-memory `LockManager` per thread ID prevents interleaved execution. Uvicorn pinned to `--workers 1`. | `api/services/lock_manager.py` & `Dockerfile` |
| **Zero-PII Demand Analytics** | Customer tracking or PII storage in violation of GDPR/privacy laws. | `ai_events` table stores **only** anonymized search dimensions (category, color, size, budget range, latency). Customer IDs, names, phones, and addresses are strictly prohibited. | `analytics/store.py` |
| **SQLite WAL Hardening** | Database corruption or write locks during high-traffic reads. | File-backed SQLite databases (`checkpoints.db`, `analytics.db`) run `PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000;`. | `api/main.py` & `analytics/store.py` |
| **Network Boundary Separation** | Public exposure of internal agent tools and vector embeddings. | Port `8001` has no public port mapping in Docker Compose; Nginx explicitly blocks `/internal/*` with `403 Forbidden`. | `docker-compose.yml` & `deploy/nginx.conf` |
