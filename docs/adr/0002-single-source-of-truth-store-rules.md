# ADR 0002: Centralized Single Source of Truth for Store Rules

## Status
**Accepted** (Implemented in Refactoring Phases R2–R4)

## Context
Commercial store policies (standard delivery fee of $5, free delivery threshold of $100, 30-day return window, sizing range 38–45, and loyalty point conversion rates of 1 point per $10 spent) were previously hardcoded independently across multiple layers:
* Express backend: `src/libs/orderRules.ts` and `src/services/Order.service.ts`
* React frontend: `kixora-client/src/lib/storeInfo.ts` and `kixora-client/src/app/screens/helpPage/HelpFAQ.tsx`
* AI Agent: System prompts in `ai-agent/agent/prompts/` and ChromaDB policy documents in `ai-agent/policies/*.md`

This duplication led to high risk of desynchronization. If the business updated delivery fees from $5 to $10, the AI assistant might quote the old fee, the frontend might display the new fee, and backend order creation might reject or miscalculate checkout totals.

## Decision
Establish `src/config/storeRules.ts` and Express endpoint `GET /store/rules` as the authoritative Single Source of Truth (SSOT) for all business rules across the platform:

```
                  ┌────────────────────────┐
                  │ src/config/storeRules  │
                  └───────────┬────────────┘
                              │
                    ┌─────────▼─────────┐
                    │ GET /store/rules  │
                    └────┬───────────┬──┘
                         │           │
           ┌─────────────▼─┐       ┌─▼──────────────┐
           │ React Client  │       │ Python Agent   │
           │ useStoreRules │       │ System Prompts │
           └───────────────┘       └────────────────┘
```

1. **Express Server:** Exports `STORE_RULES` constant and exposes `GET /store/rules` with `Cache-Control: public, max-age=3600`.
2. **React Frontend:** Implements `useStoreRules()` hook with in-memory caching and resilient offline fallback. `storeInfo.ts` provides reactive getters (`getStandardDeliveryFee()`, `getFreeDeliveryThreshold()`).
3. **Python AI Agent:** Ingests canonical markdown policies grounded directly in the store rules. System prompts dynamically inject store constants or fetch them at startup.

## Consequences
### Positive
* **Zero Desynchronization:** Any modification to `STORE_RULES` in Express propagates automatically to the UI and AI assistant.
* **Accurate Checkout Calculations:** Both the AI assistant's order confirmation modal and the web checkout use identical delivery fee formulas.
* **Reduced Human Error:** Policy changes are committed in exactly one configuration file.

### Trade-offs
* React client incurs a small initial network call (`GET /store/rules`) on mount (cached for 1 hour).
* System policy re-ingestion is required if base store rules are materially altered in deployment.
