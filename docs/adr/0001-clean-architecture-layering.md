# ADR 0001: Domain-Driven Clean Architecture Layering

## Status
**Accepted** (Implemented in Refactoring Phases R2–R4)

## Context
During initial rapid development, several modules accumulated high complexity and mixed architectural concerns:
1. **Express Backend (`src/`):** A monolithic `src/router.ts` (337 lines) defined 24 routes with inline Zod validation, direct Mongoose queries, and mixed HTTP/business logic. Controllers directly handled database operations without service or repository abstraction.
2. **FastAPI AI Agent (`ai-agent/`):** Two monolithic files emerged — `agent/nodes.py` (719 lines) mixed routing logic, tool invocation, prompt formatting, database writes, and error handling; `api/main.py` (700 lines) combined routing, SSE streaming, lock management, lifecycle setup, and error mappers.
3. **React Client (`kixora-client/`):** Giant page components (`Products.tsx` 611 lines, `ChosenProduct.tsx` 544 lines, `HeroBanner.tsx` 534 lines) combined layout, API fetching, filtering, cart management, and AI modal handling in single files.

This lack of layering increased regression risks, hindered unit testing, and created circular dependency risks.

## Decision
Refactor all three tiers into strict Domain-Driven Clean Architecture layers with inward dependency rules:

### 1. Express Backend (`src/`)
* **`routes/`:** Thin, domain-focused route definitions (`member.routes.ts`, `product.routes.ts`, `order.routes.ts`, `payment.routes.ts`, `support.routes.ts`, `ai.routes.ts`, `store.routes.ts`). No business logic.
* **`controllers/`:** Pure HTTP adapters handling `req`/`res`, status codes, and input parsing.
* **`validators/`:** Standalone Zod schemas per domain with reusable primitives (`objectId`, `trimmed`, `userText`, `parse`).
* **`services/`:** Business logic, authorization rules, pricing calculations, and transaction orchestration.
* **`repositories/`:** Mongoose data access boundaries encapsulating queries and model manipulations.

### 2. Python AI Agent (`ai-agent/`)
* **`domain/`:** Pure business models and intent definitions (`models.py`, `intents.py`).
* **`agent/prompts/`:** Specialized system prompts per node (`router.py`, `product.py`, `policy.py`, `order.py`, `action.py`, `respond.py`).
* **`agent/nodes/`:** Modular LangGraph node implementations (`router.py`, `product.py`, `policy.py`, `order.py`, `cart.py`, `action.py`, `respond.py`).
* **`api/routers/`:** Domain-separated FastAPI endpoints (`health.py`, `chat.py`, `confirm.py`, `analytics.py`).
* **`api/services/`:** Infrastructure services (`chat_service.py`, `sse_streamer.py`, `lock_manager.py`).

### 3. React Client (`kixora-client/`)
* **`features/ai-assistant/`:** Encapsulated feature slice containing components, Redux state, API client, hooks, and types.
* **Component Decomposition:** Extracted focused presenter components (`ProductCard`, `ProductFilters`, `ProductGallery`, `ProductInfo`, `HeroSlideShoe`, `HeroFeatureBadges`).
* **Shared API Layer:** Centralized `httpClient.ts` with singleton domain services (`productService`, `orderService`, etc.).

## Consequences
### Positive
* **Independent Testability:** Services can be unit-tested in isolation by mocking repositories. LangGraph nodes can be tested with synthetic state objects.
* **Maintainability:** File sizes dropped from 500–720 lines to clean 60–250 line modules.
* **Zero Breaking Changes:** 100% of existing REST endpoints, status codes, response shapes, and UI behaviors were preserved.

### Trade-offs
* More files and directories to navigate across the monorepo.
* Requires disciplined adherence to layer boundaries (e.g. controllers must never import Mongoose models directly).
