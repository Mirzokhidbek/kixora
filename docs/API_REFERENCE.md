# Kixora E-Commerce & AI Assistant — Complete API Reference

This reference documents the complete HTTP interface for the Kixora footwear e-commerce platform across both the public-facing **Node.js / Express Backend Gateway** (`http://localhost:3001` or `/api/`) and the private **FastAPI AI Agent Gateway** (`http://localhost:8001` or internal Docker network).

---

## 1. Global Conventions & Architecture Overview

### 1.1 Base URLs

| Service | Environment | Base URL | Scope |
| :--- | :--- | :--- | :--- |
| **Express Backend** | Local Development | `http://localhost:3001` | Public client, SPA frontend, admin |
| **Express Backend** | Production / Docker | `http://localhost:3001` (Nginx proxy `/api/`) | End-user browser & mobile traffic |
| **FastAPI AI Gateway** | Local Development | `http://localhost:8001` | Internal Express BFF proxy ONLY |
| **FastAPI AI Gateway** | Production / Docker | `http://ai-agent:8001` | Isolated Docker network (no public exposure) |

---

### 1.2 Authentication & Security Headers

Kixora enforces a strict multi-layer authentication boundary:

```
[Browser Client]
       │
       │ (1) Bearer Token in Header or Cookie (accessToken)
       ▼
[Express Backend Gateway (Port 3001)]
       │
       │ (2) Injects: X-Internal-Secret: <SECRET>
       │              X-Kixora-User-Id: <ID or 'guest'>
       │              Authorization: Bearer <TOKEN> (forwarded in configurable)
       ▼
[FastAPI AI Agent (Port 8001)]
```

#### Client to Express (`http://localhost:3001`)
* **Header:** `Authorization: Bearer <jwt_access_token>`
* **Cookie Alternative:** `accessToken=<jwt_access_token>` (parsed automatically by `extractToken`)
* **Guest Requests:** Omitting credentials assigns `req.member = undefined` (or `guest`).

#### Express to FastAPI Internal (`http://localhost:8001`)
* **`X-Internal-Secret`** *(Required)*: Must match `INTERNAL_API_SECRET` in `ai-agent/config.py`. Requests with missing or invalid secret receive `403 Forbidden`.
* **`X-Kixora-User-Id`** *(Required)*: Member MongoDB ObjectID string (e.g. `6510...`) or string `"guest"`.
* **`Authorization: Bearer <token>`** *(Optional)*: Injected by Express only if user is authenticated; FastAPI isolates it into LangGraph `configurable["auth_token"]` and never prints or exposes it to the LLM context.

#### Admin Endpoints
* Protected by `verifyAdminApi`: Requires valid member JWT with `memberType: "ADMIN"` or valid HMAC signature in `x-admin-signature`.

---

### 1.3 Standard Error Responses

All Express and FastAPI API errors return a standard JSON object:

```json
{
  "code": 400,
  "message": "Detailed description of validation failure or domain violation"
}
```

| HTTP Status | Symbol | Meaning | Example Trigger |
| :--- | :--- | :--- | :--- |
| **200 OK** | `OK` | Request succeeded | Catalog fetched, profile updated |
| **201 Created** | `CREATED` | Resource created | Order placed, member registered |
| **400 Bad Request** | `BAD_REQUEST` | Zod schema validation failed, malformed JSON | Missing required field, invalid ObjectId |
| **401 Unauthorized** | `UNAUTHORIZED` | Authentication token missing, expired, or invalid | Protected route accessed without JWT |
| **403 Forbidden** | `FORBIDDEN` | Valid authentication but insufficient rights | Guest cancelling order, invalid internal secret |
| **404 Not Found** | `NOT_FOUND` | Target entity does not exist | Shoe ID or Order ID not found |
| **409 Conflict** | `CONFLICT` | State conflict or duplicate action | Duplicate resume of already completed order action |
| **429 Too Many Requests** | `TOO_MANY_REQUESTS` | Rate limit window exceeded | Auth brute force attempt |
| **500 Internal Error** | `INTERNAL_SERVER_ERROR` | Unexpected server crash or uncaught exception | Unhandled database error |
| **503 Service Unavailable** | `SERVICE_UNAVAILABLE` | Upstream dependency offline | AI agent container unreachable |

---

## 2. Express Backend API Reference

### 2.1 Store Rules (Single Source of Truth)

Authoritative store policies, delivery rates, and return rules. All clients and AI models synchronize with this endpoint.

#### `GET /store/rules`
* **Auth:** Public
* **Response Cache:** `Cache-Control: public, max-age=3600`
* **Response `200 OK`:**
```json
{
  "storeName": "Kixora Premium Footwear",
  "currency": "USD",
  "freeDeliveryThreshold": 100,
  "deliveryFee": 5,
  "pointsPerDollar": 10,
  "returnDays": 30,
  "euSizes": [38, 39, 40, 41, 42, 43, 44, 45],
  "collections": [
    "LIFESTYLE",
    "RUNNING",
    "BASKETBALL",
    "TRAINING"
  ],
  "orderStatuses": [
    "PAUSE",
    "PROCESS",
    "FINISH",
    "DELETE"
  ],
  "cancellableByMemberStatuses": [
    "PAUSE"
  ]
}
```

---

### 2.2 Member Domain

#### `GET /member/restaurant`
Returns public store metadata, address, contact numbers, and working hours.
* **Auth:** Public
* **Response `200 OK`:**
```json
{
  "_id": "674000000000000000000001",
  "memberType": "RESTAURANT",
  "memberStatus": "ACTIVE",
  "memberNick": "Kixora Flagship",
  "memberPhone": "+1 (800) 549-6721",
  "memberAddress": "100 Sneaker Way, Portland, OR 97201",
  "memberDesc": "Premium Footwear & Athletic Performance Gear",
  "memberImage": "/uploads/members/store.jpg"
}
```

#### `GET /member/top-users`
Returns top 4 active loyalty members sorted by points.
* **Auth:** Public
* **Response `200 OK`:** Array of `Member` objects (excluding password and sensitive tokens).

#### `POST /member/signup`
Registers a new customer account and sets HTTP-only session cookie / returns JWT.
* **Auth:** Rate-limited (`authLimiter`: 10 requests / 15 min)
* **Request Body:**
```json
{
  "memberNick": "johndoe",
  "memberEmail": "john@example.com",
  "memberPhone": "+15551234567",
  "memberPassword": "securePassword123"
}
```
* **Validation Rules:**
  * `memberNick`: string, 2–40 chars.
  * `memberEmail`: optional, valid email format, max 120 chars.
  * `memberPhone`: optional, max 30 chars.
  * `memberPassword`: string, 6–128 chars.
* **Response `201 Created`:** Sets `httpOnly` cookie `accessToken` and returns `{ "member": { ... } }` (including sanitized `hasPassword`, footwear preferences, never `memberPassword`).

#### `POST /member/login`
Authenticates via email or nickname and password.
* **Auth:** Rate-limited (`authLimiter`)
* **Request Body:**
```json
{
  "memberEmail": "john@example.com",
  "memberPassword": "securePassword123"
}
```
* **Response `200 OK`:** Sets `httpOnly` cookie `accessToken` and returns `{ member }`.

#### `POST /member/google-login`
Verifies Google OAuth JWT credential from Google Identity Services or Firebase Auth.
* **Auth:** Rate-limited (`authLimiter`)
* **Request Body:** `{ "credential": "<google_jwt_token>" }`
* **Response `200 OK`:** Sets `httpOnly` cookie `accessToken` and returns `{ member }`.

#### `POST /member/logout`
Clears HTTP-only `accessToken` cookie.
* **Auth:** Public
* **Response `200 OK`:** `{ "logout": true }`

#### `POST /member/password/forgot`
Sends password reset email token.
* **Auth:** Rate-limited (`contactLimiter`)
* **Request Body:** `{ "memberEmail": "john@example.com" }`
* **Response `200 OK`:** `{ "sent": true }`

#### `POST /member/password/reset`
Resets password using signed reset token.
* **Auth:** Rate-limited (`authLimiter`)
* **Request Body:**
```json
{
  "token": "d748f3e2...",
  "memberPassword": "newSecurePassword456"
}
```
* **Response `200 OK`:** `{ "reset": true }`

#### `POST /member/password/change`
Changes (or sets, for Google-only accounts with `hasPassword: false`) the authenticated member's password, rotates the session cookie, and invalidates older tokens via `passwordChangedAt`.
* **Auth:** Rate-limited (`authLimiter`) + Required (`verifyAuth`)
* **Request Body:** `{ "currentPassword": "optionalIfHasPasswordFalse", "newPassword": "NewPassword1" }` (`newPassword` >= 8 chars with letter and digit).
* **Response `200 OK`:** `{ "member": { ... }, "changed": true }`

#### `GET /member/detail`
Retrieves authenticated member profile including sanitized `hasPassword` boolean and footwear fit preferences (`memberPreferredSize`, `memberPreferredCollections`, `memberPreferredColors`).
* **Auth:** Required (`verifyAuth`)
* **Response `200 OK`:** Detailed `Member` object.

#### `POST /member/update` & `PATCH /member/me`
Updates profile information, footwear fit preferences, and optional avatar upload (`/uploads/members/...`). Supports both `multipart/form-data` and `application/json`.
* **Auth:** Required (`verifyAuth`)
* **Fields:** `memberNick`, `memberPhone`, `memberAddress`, `memberDesc`, `memberPreferredSize` (`38`–`45` or `null` to clear), `memberPreferredCollections` (array/JSON/CSV), `memberPreferredColors` (up to 6 tags), `memberImage` (file on multipart requests).
* **Response `200 OK`:** Updated `Member` object.

---

### 2.3 Product & Engagement Domain

#### `GET /product/all`
Returns paginated catalog of footwear products with multi-attribute filtering.
* **Auth:** Public
* **Query Parameters:**
  * `page` (integer, default: 1)
  * `limit` (integer, default: 8, max: 50)
  * `order` (`createdAt` | `productViews` | `productPrice` | `productLikes` | `ratingAvg`, default: `createdAt`)
  * `productCollection` (`LIFESTYLE` | `RUNNING` | `BASKETBALL` | `TRAINING`)
  * `search` (string, max 100 chars, regex/case-insensitive match)
  * `size` (number: 10–60, e.g. 42)
  * `color` (string: e.g. "Black")
  * `minPrice` (number >= 0)
  * `maxPrice` (number <= 100000)
* **Response Headers:** `X-Total-Count: <total_matching_items>`
* **Response `200 OK`:** Array of `Product` objects:
```json
[
  {
    "_id": "6511a7b8c1234567890abcde",
    "productName": "Nike Air Zoom Pegasus 40",
    "productPrice": 130,
    "productCollection": "RUNNING",
    "productColors": ["Black", "White"],
    "productSizes": [40, 41, 42, 43, 44],
    "productSizeStock": [
      { "size": 42, "stock": 5 },
      { "size": 43, "stock": 2 }
    ],
    "productLeftCount": 7,
    "productImages": ["/uploads/products/pegasus40_1.jpg"],
    "productDesc": "Engineered mesh upper with responsive React foam.",
    "ratingAvg": 4.8,
    "reviewCount": 14
  }
]
```

#### `GET /product/batch`
Fetches multiple product records by IDs in a single query (used by shopping bag).
* **Auth:** Public
* **Query Parameter:** `ids` (comma-separated or repeated MongoDB ObjectIds, max 50)
* **Response `200 OK`:** Array of `Product` objects.

#### `GET /product/:id`
Retrieves single product details, increments view count, and marks if liked by caller.
* **Auth:** Optional (`retrieveAuth`)
* **URL Parameter:** `id` (MongoDB ObjectId)
* **Response `200 OK`:** Product object including `meLiked` boolean.

#### `POST /product/ai-search`
Legacy text search endpoint with rate limiting.
* **Auth:** Rate-limited (`aiSearchLimiter`)
* **Request Body:** `{ "query": "cushioned running shoes for marathon" }`
* **Response `200 OK`:** Array of matching `Product` objects.

#### `GET /product/liked`
Retrieves all products favorited by the authenticated user.
* **Auth:** Required (`verifyAuth`)
* **Response `200 OK`:** Array of `Product` objects.

#### `POST /product/liked/sync`
Synchronizes guest local storage likes into the database upon login.
* **Auth:** Required (`verifyAuth`), Rate-limited (`engagementLimiter`)
* **Request Body:** `{ "productIds": ["6511...", "6512..."] }`
* **Response `200 OK`:** Array of synced `Product` objects.

#### `POST /product/:id/like` & `DELETE /product/:id/like`
Adds or removes a product from user's favorites.
* **Auth:** Required (`verifyAuth`), Rate-limited (`engagementLimiter`)
* **Response `200 OK`:** `{ "likeGroup": "PRODUCT", "likeRefId": "...", "likeStatus": 1 }`

#### `GET /product/:id/reviews`
Fetches verified customer reviews for a shoe.
* **Auth:** Public
* **Query Parameters:** `page` (default 1), `limit` (default 5)
* **Response `200 OK`:** Array of Review objects with user nickname and avatar.

#### `GET /product/:id/reviews/me`
Retrieves authenticated user's existing review for this shoe.
* **Auth:** Required (`verifyAuth`)
* **Response `200 OK`:** Review object or `null`.

#### `PUT /product/:id/reviews/me`
Creates or updates the member's review. Recalculates product `ratingAvg` and `reviewCount`.
* **Auth:** Required (`verifyAuth`), Rate-limited (`engagementLimiter`)
* **Request Body:**
```json
{
  "reviewRating": 5,
  "reviewComment": "Best running shoes I have ever owned. Fits true to size."
}
```
* **Response `200 OK`:** Saved Review object.

#### `DELETE /product/:id/reviews/me`
Deletes user review and updates product aggregate rating.
* **Auth:** Required (`verifyAuth`)
* **Response `200 OK`:** `{ "deleted": true }`

---

### 2.4 Order Domain

#### `POST /order/create`
Places a new order in `PAUSE` state. Validates stock atomicity, computes delivery fees based on SSOT rules ($100 free delivery threshold, $5 standard fee), and decrements stock.
* **Auth:** Required (`verifyAuth`), Rate-limited (`orderLimiter`)
* **Request Body:**
```json
{
  "items": [
    {
      "productId": "6511a7b8c1234567890abcde",
      "itemQuantity": 1,
      "itemSize": 42
    }
  ],
  "shipping": {
    "recipient": "Jane Doe",
    "phone": "+15559876543",
    "address": "456 Market St, Suite 200, San Francisco, CA 94105",
    "note": "Leave at front desk"
  }
}
```
* **Response `201 Created`:**
```json
{
  "_id": "673000000000000000000101",
  "orderTotal": 85,
  "orderDelivery": 5,
  "orderStatus": "PAUSE",
  "memberId": "6511a7b8c1234567890abcdef",
  "orderItems": [
    {
      "productId": "6511a7b8c1234567890abcde",
      "itemQuantity": 1,
      "itemPrice": 80,
      "itemSize": 42
    }
  ],
  "shipping": {
    "recipient": "Jane Doe",
    "phone": "+15559876543",
    "address": "456 Market St, Suite 200, San Francisco, CA 94105"
  },
  "createdAt": "2026-11-24T10:00:00.000Z"
}
```

#### `GET /order/all`
Lists authenticated member's orders filtered by status.
* **Auth:** Required (`verifyAuth`)
* **Query Parameters:**
  * `orderStatus` (`PAUSE` | `PROCESS` | `FINISH` | `DELETE`, default: `PAUSE`)
  * `page` (default 1)
  * `limit` (default 5)
* **Response `200 OK`:** Array of populated `Order` documents.

#### `POST /order/update`
Transitions order status following strict business state-machine rules:
* `PAUSE` -> `DELETE`: Member cancels order (restores product inventory).
* `PAUSE` -> `PROCESS`: Payment confirmed.
* `PROCESS` -> `FINISH`: Member confirms delivery receipt (credits loyalty points).
* **Auth:** Required (`verifyAuth`)
* **Request Body:**
```json
{
  "orderId": "673000000000000000000101",
  "orderStatus": "DELETE"
}
```
* **Response `200 OK`:** Updated `Order` object.

---

### 2.5 Payment Domain

#### `GET /payment/config`
Returns active payment gateway configuration (e.g., Stripe public key or sandbox mode).
* **Auth:** Public
* **Response `200 OK`:** `{ "mode": "sandbox", "currency": "USD" }`

#### `POST /payment/test/pay`
Simulates checkout payment in development/sandbox mode. Transitions order from `PAUSE` to `PROCESS`.
* **Auth:** Required (`verifyAuth`), Rate-limited (`orderLimiter`)
* **Request Body:** `{ "orderId": "673000000000000000000101" }`
* **Response `200 OK`:** `{ "success": true, "orderId": "...", "orderStatus": "PROCESS" }`

---

### 2.6 Support & Newsletter

#### `POST /support/message`
Submits a customer support inquiry.
* **Auth:** Rate-limited (`contactLimiter`), Optional user context (`retrieveAuth`)
* **Request Body:**
```json
{
  "name": "Alex Smith",
  "email": "alex@example.com",
  "subject": "Sizing Question",
  "message": "Do Pegasus 40 run narrow compared to Vomero?"
}
```
* **Response `201 Created`:** `{ "success": true, "messageId": "..." }`

#### `POST /newsletter/subscribe`
Subscribes an email address to marketing updates.
* **Auth:** Rate-limited (`contactLimiter`)
* **Request Body:** `{ "email": "customer@example.com" }`
* **Response `200 OK`:** `{ "success": true, "subscribed": true }`

#### `POST /newsletter/unsubscribe`
Unsubscribes using unique email hash or token.
* **Auth:** Rate-limited (`contactLimiter`)
* **Request Body:** `{ "token": "..." }`
* **Response `200 OK`:** `{ "success": true, "unsubscribed": true }`

---

### 2.7 Root Probe

#### `GET /healthz`
Liveness check for container orchestration and uptime monitors.
* **Auth:** Public
* **Response `200 OK`:** `{ "status": "ok", "service": "kixora-backend" }`

---

## 3. Express AI Gateway Endpoints (BFF)

Express acts as the Frontend-BFF proxy to FastAPI. It sanitizes inputs, enforces rate limits, extracts tokens, and injects the `X-Internal-Secret` and `X-Kixora-User-Id` headers.

### 3.1 `GET /ai/health`
Checks gateway health and connectivity to FastAPI backend.
* **Auth:** Public
* **Response `200 OK`:**
```json
{
  "status": "healthy",
  "service": "kixora-ai-gateway",
  "graph_ready": true,
  "policies_count": 5,
  "analytics_ready": true,
  "mcp_mode": "stdio"
}
```

---

### 3.2 `POST /ai/chat`
Standard synchronous chat turn. Blocks until LangGraph execution finishes or suspends at `interrupt()`.
* **Auth:** Optional (`retrieveAuth`)
* **Request Body:**
```json
{
  "message": "Show me running shoes under $120",
  "sessionId": "anon-session-abc123",
  "cartSnapshot": [
    {
      "productId": "6511a7b8c1234567890abcde",
      "quantity": 1,
      "size": 42,
      "name": "Nike Air Zoom Pegasus 40",
      "price": 130
    }
  ],
  "currentRoute": "/products"
}
```
* **Response `200 OK` (Standard Turn):**
```json
{
  "chat_message": "Here are our top recommended running shoes under $120 with responsive cushioning:",
  "ui_action": "SHOW_PRODUCTS",
  "ui_payload": {
    "products": [
      {
        "id": "6511a7b8c1234567890abcde",
        "productName": "Nike Air Zoom Pegasus 40",
        "productPrice": 130,
        "productCollection": "RUNNING",
        "productColors": ["Black", "White"],
        "productSizes": [40, 41, 42, 43, 44],
        "productLeftCount": 7,
        "productImages": ["/uploads/products/pegasus40_1.jpg"]
      }
    ]
  },
  "sources": [],
  "thread_id": "guest:anon-session-abc123",
  "requires_confirmation": false
}
```

* **Response `200 OK` (HITL Interrupt Triggered):**
```json
{
  "chat_message": "Please review your order details before I place it for you.",
  "ui_action": "SHOW_CONFIRM_MODAL",
  "ui_payload": {
    "actionType": "CREATE_ORDER",
    "summaryText": "Order for 1 pair of Nike Air Zoom Pegasus 40 (Size 42)",
    "items": [
      {
        "productId": "6511a7b8c1234567890abcde",
        "quantity": 1,
        "size": 42,
        "name": "Nike Air Zoom Pegasus 40",
        "price": 80
      }
    ],
    "subtotal": 80,
    "deliveryFee": 5,
    "total": 85,
    "shipping": {
      "recipient": "Jane Doe",
      "phone": "+15559876543",
      "address": "456 Market St, Suite 200, San Francisco, CA 94105"
    },
    "idempotencyKey": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
  },
  "sources": [],
  "thread_id": "member:6511a7b8c1234567890abcdef:anon-session-abc123",
  "requires_confirmation": true
}
```

---

### 3.3 `POST /ai/chat/stream`
Server-Sent Events (SSE) streaming endpoint. Streams intermediate node status indicators and tokens as they are generated by `respond_node`.
* **Auth:** Optional (`retrieveAuth`)
* **Request Body:** Same schema as `POST /ai/chat`.
* **Response Content-Type:** `text/event-stream; charset=utf-8`
* **Response Headers:**
  * `Cache-Control: no-cache, no-transform`
  * `Connection: keep-alive`
  * `X-Accel-Buffering: no`
* **Wire Protocol Stream Example:**
```http
event: status
data: {"stage": "routing", "label": "Analyzing your request..."}

event: status
data: {"stage": "searching", "label": "Searching catalog and stock..."}

event: token
data: {"delta": "Here"}

event: token
data: {"delta": " are"}

event: token
data: {"delta": " our top"}

event: token
data: {"delta": " running shoes..."}

event: done
data: {"chat_message": "Here are our top running shoes...", "ui_action": "SHOW_PRODUCTS", "ui_payload": {"products": [...]}, "sources": [], "thread_id": "member:6511a7b8c1234567890abcdef:anon-session-abc123", "requires_confirmation": false}
```

---

### 3.4 `POST /ai/confirm`
Resumes a paused Human-In-The-Loop action after user clicks "Confirm" or "Cancel" in the UI.
* **Auth:** Required (`verifyAuth`)
* **Request Body:**
```json
{
  "threadId": "member:6511a7b8c1234567890abcdef:anon-session-abc123",
  "approved": true,
  "idempotencyKey": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
}
```
* **Response `200 OK` (Approved Order Created):**
```json
{
  "chat_message": "Your order has been placed successfully! Order ID: #673000000000000000000101.",
  "ui_action": "OPEN_ORDERS",
  "ui_payload": {
    "orderId": "673000000000000000000101",
    "orderStatus": "PAUSE"
  },
  "sources": [],
  "thread_id": "member:6511a7b8c1234567890abcdef:anon-session-abc123",
  "requires_confirmation": false
}
```
* **Response `409 Conflict` (Duplicate Resume):**
```json
{
  "code": 409,
  "message": "Action already resolved for idempotency key: 9f86d081..."
}
```

---

### 3.5 `GET /ai/analytics/summary`
Retrieves zero-PII aggregated AI assistant demand analytics.
* **Auth:** Admin Only (`verifyAdminApi`)
* **Query Parameters:** `days` (integer, default 30)
* **Response `200 OK`:**
```json
{
  "period_days": 30,
  "total_interactions": 420,
  "intent_distribution": {
    "CATALOG_SEARCH": 260,
    "POLICY_FAQ": 95,
    "ORDER_OPS": 45,
    "GENERAL_CHAT": 20
  },
  "top_searched_models": [
    { "term": "pegasus 40", "count": 68 },
    { "term": "air jordan", "count": 52 },
    { "term": "metcon", "count": 31 }
  ],
  "top_searched_sizes": [
    { "size": 42, "count": 112 },
    { "size": 43, "count": 89 },
    { "size": 41, "count": 64 }
  ],
  "unmet_demand": [
    { "term": "gore-tex trail running", "count": 19 },
    { "term": "size 47 basketball", "count": 14 }
  ]
}
```

---

## 4. FastAPI Internal AI Agent Endpoints

These endpoints run on port `8001` and are accessible **strictly** from the Express backend via internal Docker or loopback networking.

### 4.1 Health & Readiness Probes

#### `GET /healthz`
* **Auth:** Unauthenticated
* **Purpose:** Kubernetes / Docker Compose container liveness probe.
* **Response `200 OK`:** `{ "status": "ok", "service": "kixora-ai-agent" }`

#### `GET /internal/ai/health`
* **Auth:** `X-Internal-Secret: <SECRET>`
* **Response `200 OK`:** Full dependency diagnostic status:
```json
{
  "status": "healthy",
  "service": "kixora-ai-gateway",
  "graph_ready": true,
  "policies_count": 5,
  "analytics_ready": true,
  "mcp_mode": "stdio"
}
```

#### `GET /internal/ai/ready`
* **Auth:** `X-Internal-Secret: <SECRET>`
* **Response `200 OK`:** Verifies ChromaDB collection readiness, LangGraph compilation, and SQLite WAL status.

---

### 4.2 Chat & Streaming (`ai-agent/api/routers/chat.py`)

#### `POST /internal/ai/chat`
* **Auth:** `X-Internal-Secret`, `X-Kixora-User-Id`, `Authorization: Bearer <token>`
* **Request Model:** `ChatRequest`
* **Response Model:** `ChatResponse`
* **Concurrency:** Serialized per `thread_id` via `LockManager` asyncio locks.

#### `POST /internal/ai/chat/stream`
* **Auth:** `X-Internal-Secret`, `X-Kixora-User-Id`, `Authorization: Bearer <token>`
* **Response:** `StreamingResponse(media_type="text/event-stream")`
* **Headers:**
  * `Cache-Control: no-cache, no-transform`
  * `Connection: keep-alive`
  * `X-Accel-Buffering: no`

---

### 4.3 Action Confirmation (`ai-agent/api/routers/confirm.py`)

#### `POST /internal/ai/confirm`
* **Auth:** `X-Internal-Secret`, `X-Kixora-User-Id`, `Authorization: Bearer <token>`
* **Request Model:** `ConfirmRequest` (`thread_id`, `approved`, `idempotency_key`)
* **Response Model:** `ChatResponse`
* **Security Validation:**
  * Ensures `thread_id` matches `member:<userId>:<sessionId>` (users cannot resume another customer's thread).
  * Validates `idempotency_key` against pending interrupt state.
  * Rejects duplicate resume attempts with `409 Conflict`.

---

### 4.4 Analytics (`ai-agent/api/routers/analytics.py`)

#### `GET /internal/ai/analytics/summary`
* **Auth:** `X-Internal-Secret`
* **Query Parameter:** `days` (int, default 30)
* **Response `200 OK`:** Returns aggregated anonymous demand metrics from SQLite `analytics.db`.

---

## 5. UI Actions & Client Bridge Protocol

The AI assistant emits typed UI action dispatches that control the React frontend interface:

| `ui_action` Value | Expected `ui_payload` | Frontend Behavior |
| :--- | :--- | :--- |
| `SHOW_PRODUCTS` | `{ "products": ProductCardDTO[] }` | Displays interactive product cards in chat and scrolls to `#ai-showcase-section` on Main Page. |
| `OPEN_PRODUCT_DETAIL` | `{ "productId": string }` | Navigates client router to `/products/:id`. |
| `COMPARE_PRODUCTS` | `{ "products": ProductCardDTO[] }` | Renders side-by-side comparison matrix and scrolls to `#ai-comparison-section`. |
| `ADD_TO_CART` | `{ "product": ProductCardDTO, "size": number, "quantity": number }` | Calls React `useBasket().onAdd()` and triggers cart notification toast. |
| `OPEN_CART` | `null` | Opens the shopping bag drawer or drawer modal. |
| `OPEN_ORDERS` | `{ "orderId": string, "orderStatus": string }` | Navigates to `/orders` tab with the created order highlighted. |
| `SHOW_CONFIRM_MODAL` | `ConfirmActionPayload` | Pops the modal requiring user biometric/manual tap to place order. |
| `SHOW_POLICY_CARD` | `{ "topic": string, "summary": string, "link": string }` | Displays clickable policy FAQ badge. |
| `OPEN_AUTH_MODAL` | `null` | Prompts guest to log in or register before ordering. |
| `ORDER_UPDATED` | `{ "orderId": string, "orderStatus": string }` | Triggers Redux order list refresh. |
| `NONE` | `null` | Standard conversational text response without UI side effects. |

---

## 6. SSE Wire Protocol Specification

Kixora streams agent turns to provide sub-second time-to-first-token (TTFT) while preserving UI action integrity.

### 6.1 Event Types

| Event Name | Payload Schema | Frequency | Source Node |
| :--- | :--- | :--- | :--- |
| `status` | `{"stage": string, "label": string}` | Emitted at each graph node transition | `router`, `product`, `policy`, `order`, `cart`, `action`, `respond` |
| `token` | `{"delta": string}` | Emitted per LLM token chunk | `respond` node ONLY |
| `done` | `ChatResponse` JSON | Emitted once upon graph termination | Final graph output |
| `error` | `{"code": number, "message": string}` | Emitted on unhandled graph exceptions | Error handler |

### 6.2 SSE Token Isolation Guarantee
Tokens from internal tool calls, routing decisions, policy retrievals, and catalog searches are **filtered out**. The `sse_streamer.py` service yields `event: token` chunks **only** when `metadata.get("langgraph_node") == "respond" or "final_response" in tags`. This guarantees that internal thought processes, MCP protocol payloads, and SQL/MongoDB parameters are never leaked to the client stream.
