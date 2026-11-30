# Architecture Decision Records (ADRs)

This directory documents the significant architectural decisions made during the evolution and refactoring of the Kixora footwear e-commerce platform and its AI shopping assistant.

## Index of Records

| ADR | Title | Status | Date | Area |
| :--- | :--- | :--- | :--- | :--- |
| [ADR 0001](0001-clean-architecture-layering.md) | Domain-Driven Clean Architecture Layering | **Accepted** | 2026-11-24 | Monorepo (Express, Python, React) |
| [ADR 0002](0002-single-source-of-truth-store-rules.md) | Centralized Single Source of Truth for Store Rules | **Accepted** | 2026-11-24 | Full Stack (Express, Python, React) |
| [ADR 0003](0003-human-in-the-loop-interrupt-and-idempotency.md) | Human-In-The-Loop Interrupts & Cryptographic Idempotency | **Accepted** | 2026-11-24 | AI Agent & Express BFF |
| [ADR 0004](0004-real-time-sse-streaming-and-token-isolation.md) | Real-Time SSE Streaming & Node-Level Token Isolation | **Accepted** | 2026-11-24 | AI Agent & Express BFF |
| [ADR 0005](0005-sqlite-wal-and-scale-out-evolution.md) | SQLite WAL Mode & Multi-Node Evolution Path | **Accepted** | 2026-11-24 | AI Agent & Persistence |

---

## Guidelines for Authoring ADRs
1. **Context:** Describe the technical or business problem that necessitated the decision.
2. **Decision:** Clearly specify the chosen architectural pattern, implementation details, and constraints.
3. **Consequences:** Outline both positive impacts and trade-offs/operational requirements.
4. **Alternatives Considered:** Detail other architectures evaluated and why they were rejected.
