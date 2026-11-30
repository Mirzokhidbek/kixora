# ADR 0003: Human-In-The-Loop Interrupts & Cryptographic Idempotency

## Status
**Accepted** (Implemented in Phase 7 & Refactored in R3)

## Context
Autonomous AI agents that execute transactional business actions (such as placing an order or cancelling an order) present significant business and security risks:
1. **Accidental Order Placement:** A conversational misunderstanding or ambiguous user request could trigger automated order placement without explicit user consent.
2. **Double-Billing & Replay Attacks:** Flaky network connections, user double-clicks on confirmation buttons, or repeated HTTP calls could cause duplicate orders or multiple inventory deductions.
3. **Adversarial Prompt Injections:** An indirect prompt injection in user input or external content could attempt to place unauthorized orders.

## Decision
Implement a strict Human-In-The-Loop (HITL) execution boundary using LangGraph's native `interrupt()` pattern coupled with deterministic SHA-256 idempotency keys:

### 1. LangGraph `interrupt()` Suspension
* When the agent parses intent to create or cancel an order (`action_node`), it constructs an action payload, computes pricing/shipping summaries, and executes:
  ```python
  resume_payload = interrupt({
      "actionType": "CREATE_ORDER",
      "summaryText": summary,
      "items": items,
      "subtotal": subtotal,
      "deliveryFee": delivery_fee,
      "total": total,
      "shipping": shipping,
      "idempotencyKey": idempotency_key,
  })
  ```
* LangGraph halts execution immediately. Graph state and thread history are checkpointed into SQLite `checkpoints.db`.
* The API returns `requires_confirmation: true` and `ui_action: SHOW_CONFIRM_MODAL` with the full order breakdown.

### 2. Deterministic Idempotency Key
* The idempotency key is computed deterministically:
  ```python
  idempotency_key = hashlib.sha256(
      f"{thread_id}:{user_id}:{action_type}:{items_hash}:{shipping_hash}".encode()
  ).hexdigest()
  ```
* When the user clicks "Confirm" in the React UI, the client posts `{ thread_id, approved: true, idempotency_key }` to `POST /internal/ai/confirm`.

### 3. Duplicate Prevention & Security Enforcement
* **Ownership Check:** The resume endpoint asserts that `thread_id` matches the authenticated `user_id` (`member:<user_id>:<session_id>`). A user cannot confirm another user's paused order.
* **Idempotency Guard:** `executed_idempotency_keys` is tracked within thread metadata. If an action has already been resolved or the key has been used, the server immediately rejects the request with `409 Conflict`.
* **Zero-Trust Token Boundary:** The member's JWT `auth_token` is injected strictly through LangGraph `config["configurable"]` at resume time; it is never stored in `AgentState` or serialized into the checkpoint database.

## Consequences
### Positive
* **Zero Accidental Orders:** No order is ever created without physical user confirmation on an explicit modal displaying total prices and shipping address.
* **Replay Protection:** Network retransmits or multiple clicks are rejected cleanly by idempotency checks.
* **Auditability:** Every order has a clear checkpoint trace linking the conversation thread to the order ID.

### Trade-offs
* State checkpointing introduces a dependency on the database checkpointer (`checkpoints.db`).
* Multi-step order flow requires the client to handle modal presentation and resume callbacks cleanly.
