# ADR 0004: Real-Time SSE Streaming & Node-Level Token Isolation

## Status
**Accepted** (Implemented in Phase 7 & Refactored in R3)

## Context
High-quality conversational AI experiences require low Time-To-First-Token (TTFT < 800ms) to feel responsive. However, complex multi-node agent architectures execute multiple preliminary steps before generating a conversational response:
1. Routing user queries (e.g., `router_node`)
2. Calling internal MCP tools or vector search engines (`catalog_search_node`, `policy_faq_node`)
3. Reading database records or policy documents
4. Synthesizing the final answer (`respond_node`)

Emitting raw LLM token streams naively to the client would leak internal scratchpad reasoning, JSON tool parameters, vector search metadata, and database query results into the user's chat window.

## Decision
Implement a multi-tier Server-Sent Events (SSE) streaming architecture with strict node-level token filtering:

```
[LangGraph Agent Graph]
      │
      │ astream_events(version="v2")
      ▼
[FastAPI SSE Streamer (sse_streamer.py)]
      │
      │ Filters: Emit token ONLY IF metadata["langgraph_node"] == "respond_node"
      │ Emits:
      │   - "status": node stage transitions ("routing", "searching", "checking_policy")
      │   - "token": generated text deltas
      │   - "done": complete ChatResponse JSON
      ▼
[Express Backend BFF Gateway (ai.controller.ts)]
      │
      │ Pipes stream with X-Accel-Buffering: no & Cache-Control: no-cache
      ▼
[React Client (useAIAgentBridge.ts)]
      │
      │ Updates: status indicator pills, streaming text bubble, and UI actions
```

### Protocol Specification
* **`event: status`**: Dispatched when entering or exiting graph nodes. Carries `{ "stage": string, "label": string }`. Provides users immediate visual feedback that the agent is actively querying the catalog or checking policies.
* **`event: token`**: Dispatched during generation in `respond_node`. Carries `{ "token": string }`. Token deltas from `router_node` or tool-calling models are explicitly suppressed.
* **`event: done`**: Dispatched upon graph completion. Carries the finalized `ChatResponse` payload including `ui_action`, `ui_payload`, and `requires_confirmation`.
* **`event: error`**: Dispatched on unhandled exceptions to prevent hanging client connections.

### Connection & Proxy Hardening
* HTTP headers `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, and `X-Accel-Buffering: no` prevent Nginx, proxies, and browser layers from buffering chunks.
* Express listens to client `req.on("close")` and triggers an `AbortController.abort()` to terminate FastAPI streaming jobs when the user closes the drawer or navigates away.

## Consequences
### Positive
* **Optimal UX:** Immediate visual feedback via status badges and progressive text streaming.
* **Absolute Token Isolation:** Internal reasoning, tool schemas, and vector search chunks are guaranteed never to appear in client chat text.
* **Reliable UI Actions:** Interactive cards (`SHOW_PRODUCTS`, `COMPARE_PRODUCTS`) are rendered deterministically upon receiving the `done` event payload.

### Trade-offs
* SSE connections hold open HTTP connections throughout the duration of the turn.
* Requires reverse proxy configurations (Nginx) to disable proxy buffering (`proxy_buffering off;`).
