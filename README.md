# Kixora — AI-Powered Footwear Store

Kixora is a full-stack sneaker and footwear e-commerce platform with a built-in **AI shopping assistant**.
Shoppers can browse the catalog, filter by size, colour and price, pay in test mode and track orders, or simply
ask the assistant ("show me running shoes under $150") and watch it search the catalog, fill the page with
results, compare models and prepare an order that the shopper confirms.

The repository contains three services:

| Service | Folder | Port (dev) | What it does |
| :--- | :--- | :--- | :--- |
| **Storefront** | [`kixora-client/`](kixora-client) | `8080` | React 19 + Vite single-page app for shoppers |
| **Backend API + Admin panel** | [`src/`](src) | `3001` | Express 5 + TypeScript REST API, MongoDB, EJS admin panel at `/admin` |
| **AI agent** | [`ai-agent/`](ai-agent) | `8001` | FastAPI + LangGraph agent with MCP tools, RAG and SSE streaming |

---

## Contents

1. [Screenshots](#screenshots)
2. [Where the project started](#where-the-project-started)
3. [Problems found and solved](#problems-found-and-solved)
4. [Tech stack and why](#tech-stack-and-why)
5. [Architecture](#architecture)
6. [Where the AI agent works](#where-the-ai-agent-works)
7. [Latency and performance work](#latency-and-performance-work)
8. [How it was tested](#how-it-was-tested)
9. [Running locally](#running-locally)
10. [Further documentation](#further-documentation)

---

## Screenshots

### Home page
Hero carousel, "Ask Kixora AI" entry point, best sellers and new arrivals loaded from the API.

![Home page](docs/screenshots/home.png)

![Home page — best sellers and new arrivals](docs/screenshots/home-sections.png)

### Shop (catalog)
Filters by collection, colour, EU size and price; counts come from the database; real pagination
(`X-Total-Count`), sorting and live stock.

![Catalog](docs/screenshots/products.png)

### Product page
Colour variants, per-size stock (sold-out sizes are disabled), real ratings from verified buyers,
specifications and a "Free delivery over $100" rule served by the backend.

![Product page](docs/screenshots/product-detail.png)

### AI shopping assistant
The assistant opens as a side drawer. It accepts text or a photo of a shoe.

![AI assistant](docs/screenshots/ai-assistant.png)

Asked *"Show me running shoes under $150"*, it searched the live catalog, filled the **Recommended Footwear**
section of the page, and answered with the real price, sizes and the store's delivery rule:

![AI assistant answer](docs/screenshots/ai-assistant-answer.png)

### Sign in / sign up
Email + password or Google (Firebase ID token verified on the server).

![Sign-in modal](docs/screenshots/auth-modal.png)

### Help & contact
FAQ with search and categories, contact form stored in the admin Inbox.

![Help page](docs/screenshots/help.png)

### Mobile

<img src="docs/screenshots/mobile-home.png" alt="Mobile home" width="320">

### Admin panel (`/admin`)

![Admin login](docs/screenshots/admin-login.png)

Inside the admin panel (screenshots left out because those pages show real customer data):

| Page | Path | Purpose |
| :--- | :--- | :--- |
| Dashboard | `/admin` | Revenue, orders and customers (MongoDB aggregations) |
| Products | `/admin/product/all` | Create / edit products, stock per size, replace images |
| Orders | `/admin/order/all` | Status changes, confirm payment, refunds, shipping address |
| Returns | `/admin/return/all` | Return requests |
| Coupons | `/admin/coupon/all` | Discount codes |
| Reviews | `/admin/review/all` | Moderate reviews (hide / show / reply) |
| Users | `/admin/user/all` | Block or activate customers |
| Inbox | `/admin/inbox` | Contact messages and newsletter subscribers (CSV export) |
| AI Analytics | `/admin/ai-analytics` | What shoppers ask the assistant (no personal data stored) |
| Security | `/admin/security` | 2FA (TOTP) and admin accounts |

> In development the admin panel is also reachable through the storefront port: `http://localhost:8080/admin`
> (Vite proxies `/admin`, `/css`, `/js` and `/uploads` to the backend; `kixora-client/server.mjs` does the same in production).

---

## Where the project started

Kixora began as a fork of a **restaurant ordering template** ("Burak Restaurant"). The first version worked as a
demo but was not safe or honest enough to run as a real shop:

- Names and screens still came from the restaurant template (`PopularDishes`, `restaurantController`, events, statistics).
- Product cards showed **fake discounts, fake ratings** ("4.8 (1.2k)") and a permanent "In Stock" label.
- The server **trusted the price sent by the browser**, so any product could be bought for $0.
- A **hard-coded JWT secret** was used in practice, CORS allowed every origin, and Google login trusted the email the client sent.
- No validation, no tests, no CI, copy-pasted `try/catch` in 30+ places, and `process.env` read all over the code.
- Checkout asked for an address but never sent it, sizes were not saved, the promo code only existed in the UI,
  and the contact form, newsletter and "Forgot password?" did nothing.
- No AI assistant: the only AI feature was a keyword search that called Gemini with the API key in the URL.

The work below was done in stages; the full stage-by-stage audit (in Uzbek) is in [`docs/AUDIT.md`](docs/AUDIT.md).

---

## Problems found and solved

### Security

| Problem | Fix |
| :--- | :--- |
| Google login accepted any email from the client (account takeover) | Server verifies the **signature** of the Firebase / Google ID token and requires `email_verified` |
| JWT signed with a secret hard-coded in the source | All config in one `env` object; `JWT_SECRET` / `SESSION_SECRET` are required in production |
| Order total computed from the client's `itemPrice` | Prices always come from MongoDB; the validation schema has no price field |
| Mass assignment: a user could make themselves admin via `/member/update` | Zod **whitelist** schema per endpoint; role, status and points are set only by the server |
| Order status could jump to `FINISH` without payment; points could be farmed | Atomic order state machine (`findOneAndUpdate` with the allowed current status); points granted once |
| CORS allowed every origin with credentials | Only `ALLOWED_ORIGINS` |
| Any file type / size could be uploaded (stored XSS via `.html` / `.svg`) | JPEG/PNG/WEBP/GIF only, 5 MB, random file names, extension from the verified MIME type |
| Regex injection (ReDoS) and unbounded `limit` in search | `escapeRegex()`, `limit` 1–50, whitelisted sort fields |
| JWT stored in `localStorage` | httpOnly cookie only; the storefront proxies `/api` so the cookie is first-party |
| Admin dashboard open without login; no CSRF protection; no 2FA | `verifyAdmin`, session regeneration on login, synchronizer CSRF tokens, TOTP 2FA (secret encrypted with AES-256-GCM) |
| Blocked users kept a valid 24 h token | Account status checked on every request (30 s cache, cleared when an admin changes it) |
| No Content-Security-Policy | Per-request nonce CSP; inline handlers moved to JS |
| Gemini API key sent in the URL; request bodies logged | Key in `x-goog-api-key` header; body logging removed; structured logger without query strings |

### Data integrity and business logic

| Problem | Fix |
| :--- | :--- |
| Stock was never decreased (overselling) | Conditional atomic `$inc` **per size**; compensation on failure; stock returned on cancel |
| Orders marked "paid" by the client | Payments confirmed only by the server (test provider or admin "Confirm payment"); `Payment` collection with unique index |
| Shipping address and shoe size were not saved | Stored on the order, validated against the product's real sizes |
| Delivery fee differed between cart ($10) and server ($5) | One **single source of truth**: `GET /store/rules`, used by the client, the server and the AI prompts |
| Cart kept stale prices and deleted products | `GET /product/batch` + cart reconciliation on load and before checkout |
| Wishlist only in `localStorage`, fake reviews | `ProductLike` / `ProductReview` models; reviews only from **verified buyers**; admin moderation |
| Infinite `/member/detail` requests (102 requests in 8 s) | Stable `useCallback` in the auth context |

### Code quality and architecture

| Problem | Fix |
| :--- | :--- |
| Services in `models/`, models in `schema/`, auth inside controllers | Layered structure: `routes → validators → controllers → services → repositories → models` |
| 30+ duplicated `try/catch` blocks | Central error handler (Express 5 forwards async errors) |
| Huge components (`AuthModal` 948 lines, `CheckoutModal` 617, `AIAssistantDrawer` 730) | Split into focused components (332 / 238 / 399 lines) |
| Outdated `mongoose@6`, missing `node-fetch` | `mongoose@8`, Node's built-in `fetch` |
| No tests, no CI | Unit, E2E and AI evaluation suites; GitHub Actions workflow ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) |
| Rate limits per process (broken under PM2 cluster) | Optional Redis store for rate limits and caches |
| Railway frontend and backend on different sites broke cookies | `kixora-client/server.mjs`: tiny Node server that serves `dist/` and proxies `/api` (and now `/admin`) |

---

## Tech stack and why

| Layer | Technology | Why it was chosen |
| :--- | :--- | :--- |
| Storefront | **React 19, TypeScript, Vite 8** | Fast dev server and builds, typed components, route-level code splitting |
| UI | **MUI 9 + Emotion** | Accessible ready-made components (drawers, modals, inputs) |
| Client state | **Redux Toolkit** (server data), React Context (auth), `useSyncExternalStore` stores (cart, wishlist) | Each tool has one clear job; the AI assistant drives the page through a Redux slice |
| HTTP | **Axios** with one shared client | Cookies, interceptors and error handling in one place |
| Backend | **Express 5 + TypeScript** | Async errors forwarded automatically; small and well known |
| Validation | **Zod** | One schema = runtime validation + TypeScript type + whitelist against mass assignment |
| Database | **MongoDB + Mongoose 8** | Flexible product documents (variants, per-size stock, specifications) |
| Admin panel | **EJS** (server-rendered) + sessions | No extra frontend build; session cookie + CSRF token is simple and safe for an internal tool |
| Cache / limits | **Redis** (optional) | Shared rate limits and caches when running more than one instance |
| Images | **sharp** | Re-encode uploads to WebP in several widths |
| Auth | JWT in httpOnly cookie, **Firebase / Google ID token** verification, **otplib** TOTP | Standard, verifiable, no tokens in `localStorage` |
| Observability | Structured JSON logs, optional **Sentry** | Errors without personal data |
| AI service | **Python 3.11, FastAPI** | Async streaming responses (SSE) and the best AI library ecosystem |
| Agent | **LangGraph** | Explicit state machine, checkpoints per conversation, native `interrupt()` for human confirmation |
| LLM | **Google Gemini** (Flash for answers, Flash-Lite for routing, Gemini embeddings) | Cheap, fast, multimodal (photo search), structured JSON output |
| Tools | **MCP** (Model Context Protocol) catalog and orders servers | Tools are isolated from the model; they call the real backend API |
| RAG | **ChromaDB** | Local vector store for store policies and the product catalog |
| Agent storage | **SQLite (WAL)** | LangGraph checkpoints and anonymous analytics without another server |
| Testing | `node:test`, Vitest, Playwright, pytest, custom eval harness, `mongodb-memory-server` | Fast and isolated; E2E never touches the real database |
| Deploy | Docker / docker-compose, PM2 + Nginx, Railway, Vercel | Same code runs as containers or plain processes |

---

## Architecture

```mermaid
graph LR
    Browser([Shopper browser])

    subgraph Client["kixora-client · React + Vite :8080"]
        SPA[Storefront SPA]
        Drawer[AI assistant drawer]
    end

    subgraph API["Backend · Express 5 :3001"]
        REST[REST API<br/>routes → validators → controllers → services]
        Admin[EJS admin panel /admin]
        AIGW[AI gateway<br/>/ai/chat/stream · /ai/confirm]
        Rules[GET /store/rules<br/>single source of truth]
    end

    subgraph Agent["ai-agent · FastAPI :8001"]
        Graph[LangGraph state machine]
        MCP[MCP tools<br/>catalog · orders]
        RAG[(ChromaDB<br/>policies + catalog)]
        SQL[(SQLite<br/>checkpoints · analytics)]
    end

    Mongo[(MongoDB)]
    Redis[(Redis — optional)]
    Gemini[[Google Gemini]]

    Browser --> SPA
    SPA --> REST
    SPA --> Rules
    Drawer -- SSE --> AIGW
    AIGW -- internal secret + user token --> Graph
    Graph --> MCP
    MCP -- HTTP --> REST
    Graph --> RAG
    Graph --> SQL
    Graph --> Gemini
    REST --> Mongo
    Admin --> Mongo
    REST -.-> Redis
```

---

## Where the AI agent works

The AI is used in four places:

1. **Storefront assistant (main feature).** The drawer on every page streams answers from
   `POST /ai/chat/stream`. The Express backend authenticates the user and forwards the request to the FastAPI agent
   with an internal secret. The user's token travels in the run config, never inside the prompt or the checkpoint.
2. **Page control.** Besides text, the agent returns typed **UI actions** (`SHOW_PRODUCTS`, `APPLY_FILTER`,
   `COMPARE_PRODUCTS`, `OPEN_PRODUCT_DETAIL`, `ADD_TO_CART`, `OPEN_CART`, `OPEN_ORDERS`, `SHOW_CONFIRM_MODAL`, …).
   `useAIAgentBridge.ts` turns them into Redux updates, so the assistant can fill the "Recommended Footwear"
   section, open a product or show a side-by-side comparison.
3. **Visual search.** A shopper can paste or upload a photo; a multimodal Gemini call describes the shoe and the
   agent searches the catalog for similar models.
4. **Admin AI analytics.** Every turn records anonymous demand data (intent, collection, size, budget,
   zero-result searches, latency) in SQLite, shown in `/admin/ai-analytics`. No chat text or user identity is stored.

Inside the agent, one turn goes through a LangGraph state machine:

```
reset_turn → router ─┬─ product  (MCP catalog search, semantic catalog index, size/stock check, compare)
                     ├─ policy   (RAG over ai-agent/policies/*.md in ChromaDB)
                     ├─ cart / order (order history via MCP)
                     ├─ action   (create / cancel order → interrupt() → shopper confirms)
                     └─ handoff  (out of scope → human support)
                   → respond (answer grounded only in tool results)
```

How the assistant was improved over time:

| Before | After |
| :--- | :--- |
| One Gemini call per search, key in the URL, no timeout, errors shown as "no results" | Dedicated agent service with timeouts, caching, rate limits and honest error messages |
| Model could invent prices, sizes or stock | **Zero-trust facts:** prices, sizes and stock only come from MCP tools that call the real API |
| Store rules copied into prompts (and drifting) | Prompts read `GET /store/rules`, the same source as the UI and the server |
| Answer appeared only when complete | **SSE streaming**: status events ("Searching catalog…") then tokens, filtered to the final node |
| Orders could be placed by the model directly | **Human-in-the-loop:** LangGraph `interrupt()` + confirmation modal + SHA-256 idempotency key; orders already in `PROCESS` cannot be cancelled |
| Plain chat | Assistant drives the page (showcase, filters, comparison, cart) and supports photo search |
| Prompt injection inside product text | Guardrails and an evaluation category for injection, price haggling and system-override attempts |
| No way to measure quality | 30-case golden evaluation set across 5 categories, plus 61 unit tests |

More detail: [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md) and [`ai-agent/README.md`](ai-agent/README.md).

---

## Latency and performance work

**AI assistant**

- **Streaming (SSE)** across three hops (FastAPI → Express → React): the shopper sees progress and the first words
  before the whole answer is ready. Only the final `respond` node streams tokens, so internal JSON never leaks.
- **Cheaper, faster router:** intent classification uses `gemini-3.5-flash-lite`; thinking budget is `0` and
  reasoning effort `minimal` by default.
- **Greeting fast path:** simple greetings are answered without any LLM call.
- **TTL caches:** policy RAG results (10 min, 128 entries) and the backend AI search cache (10 min, Redis or in-memory).
- **Per-conversation locks** (`asyncio.Lock`) instead of a global lock, so different shoppers never wait for each other.
- **Event-driven catalog index:** the backend bumps a catalog version on product changes and the agent updates
  ChromaDB in the background instead of re-indexing on every question.
- **SQLite in WAL mode** for checkpoints and analytics, so reads do not block writes.

**Storefront**

- **Route-level code splitting** (`React.lazy`) plus vendor chunks (`vendor-react`, `vendor-mui`, `vendor-utils`) so the browser caches libraries separately from app code.
- **Responsive WebP images:** uploads are re-encoded with sharp into several widths (`_w480.webp`, `_w698.webp`, …)
  and the client picks the right one; `npm run images:optimize` migrates old images.
- **Long-lived caching:** uploaded files are immutable and cached for a year; hashed build assets are cached forever;
  `index.html` is always revalidated.
- **Catalog version polling** (`GET /product/version`) so lists refresh only when products actually change.

**Backend**

- Dashboard statistics computed with **MongoDB aggregations** (`$group`, `$facet`) instead of loading whole collections.
- Pagination everywhere (`limit` capped at 50) with `X-Total-Count`.
- Account-status check cached for 30 s; Firebase signing certificates cached per `Cache-Control`.
- `mongodb-memory-server-core` instead of the full package, removing a ~100 MB download from every production `npm ci`.

---

## How it was tested

All suites below were run on this code base on **1 December 2026**:

| Suite | Command | Result |
| :--- | :--- | :--- |
| Backend type check | `npm run typecheck` | ✅ 0 errors |
| Backend unit tests (`node:test`) | `npm test` | ✅ 60 / 60 |
| Storefront unit tests (Vitest) | `cd kixora-client && npx vitest run` | ✅ 51 / 51 (10 files) |
| Storefront type check + production build | `cd kixora-client && npm run build` | ✅ built |
| AI agent unit tests (pytest) | `cd ai-agent && PYTHONPATH=. .venv/bin/python -m pytest -q` | ✅ 61 / 61 |
| AI agent golden evaluation (dry run, mocked LLM) | `cd ai-agent && PYTHONPATH=. .venv/bin/python -m tests.run_eval --dry-run` | ✅ 30 / 30 |

Evaluation categories: product discovery (8), store policy RAG (6), cart & orders (6),
human-in-the-loop security (5), adversarial guardrails (5). A live run against Gemini is available with
`python -m tests.run_eval --live`.

Other test layers in the repository:

- **Backend E2E** — `npm run test:e2e`: real Express app against an in-memory MongoDB (orders, payments, stock per
  size, likes and reviews, admin, image replacement, password reset).
- **Browser E2E** — `cd kixora-client && npx playwright test`: five user journeys (storefront, AI assistant,
  auth & orders, admin panel, real-time sync).
- **Manual checks** during development: forged JWTs, unsigned Google tokens, foreign `Origin`, `limit=1000`,
  `$0` orders, HTML uploads and stored-XSS payloads were all rejected.
- **CI** — [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs type checks, tests and builds for the backend and the client.

---

## Running locally

Requirements: Node.js ≥ 20, Python 3.11, a MongoDB connection string, a Google Gemini API key (for the AI agent).

```bash
# 1. Environment
cp .env.example .env                    # fill MONGO_URL, JWT_SECRET, SESSION_SECRET, GEMINI_API_KEY, INTERNAL_API_SECRET
cp ai-agent/.env.example ai-agent/.env  # GOOGLE_API_KEY and the same INTERNAL_API_SECRET

# 2. Backend + admin panel (http://localhost:3001, admin at /admin)
npm install
npm run dev

# 3. AI agent (http://localhost:8001)
cd ai-agent
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=. python -m rag.ingest        # build the ChromaDB policy index
PYTHONPATH=. uvicorn api.main:app --host 127.0.0.1 --port 8001 --reload

# 4. Storefront (http://localhost:8080, admin also at http://localhost:8080/admin)
cd kixora-client
npm install
npm run dev
```

If port 3001 is busy, run the backend with `PORT=3002 npm run dev`, start the storefront with
`VITE_API_URL=http://localhost:3002 npm run dev` and the agent with `KIXORA_API_URL=http://localhost:3002`.

With Docker: `docker compose up -d --build` (see [`docker-compose.yml`](docker-compose.yml) and
[`deploy/DEPLOYMENT.md`](deploy/DEPLOYMENT.md)).

---

## Further documentation

| Document | Content |
| :--- | :--- |
| [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) | Service topology, layers, security boundaries, scaling path |
| [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) | Express REST routes, FastAPI internal routes, SSE protocol |
| [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md) | LangGraph nodes, UI actions, RAG, human-in-the-loop |
| [`docs/adr/`](docs/adr/README.md) | Architecture decision records |
| [`docs/AUDIT.md`](docs/AUDIT.md) | Full audit and fix log (Uzbek) |
| [`ai-agent/README.md`](ai-agent/README.md) | AI service setup and evaluation |

## License

ISC (see `package.json`).
