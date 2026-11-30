import { test, mock } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import express from "express";
import routerAdmin from "../src/routerAdmin";
import adminController from "../src/controllers/admin.controller";
import aiService from "../src/services/AI.service";
import { env } from "../src/libs/config";
import { verifyAdmin, verifyCsrf } from "../src/middlewares/auth";

function createMockRes() {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    locals: { cspNonce: "testnonce", csrfToken: "", member: null },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    type(contentType: string) {
      this.headers["content-type"] = contentType;
      return this;
    },
    setHeader(k: string, v: string) {
      this.headers[k.toLowerCase()] = v;
      return this;
    },
    json(data: unknown) {
      this.body = data;
      return this;
    },
    send(data: unknown) {
      this.body = data;
      return this;
    },
    redirect(url: string) {
      this.statusCode = 302;
      this.body = url;
      return this;
    },
  };
  return res;
}

test("routerAdmin registers GET /ai-analytics and POST /ai-analytics/reindex and verifyAdmin blocks unauthenticated access", async () => {
  const stack = (routerAdmin as any).stack || [];
  const routes = stack
    .filter((layer: any) => layer.route)
    .map((layer: any) => ({
      path: layer.route.path,
      methods: layer.route.methods,
    }));

  assert.ok(routes.some((r: any) => r.path === "/ai-analytics" && r.methods.get));
  assert.ok(routes.some((r: any) => r.path === "/ai-analytics/reindex" && r.methods.post));

  // Unauthenticated JSON request to /admin/ai-analytics -> 401
  const jsonReq: any = {
    session: {},
    xhr: false,
    headers: { accept: "application/json" },
  };
  const jsonRes = createMockRes();
  let nextJsonCalled = false;
  await verifyAdmin(jsonReq, jsonRes, () => {
    nextJsonCalled = true;
  });
  assert.equal(nextJsonCalled, false);
  assert.equal(jsonRes.statusCode, 401);

  // Unauthenticated HTML request -> 401 script redirecting to /admin/login
  const htmlReq: any = {
    session: {},
    xhr: false,
    headers: { accept: "text/html" },
  };
  const htmlRes = createMockRes();
  let nextHtmlCalled = false;
  await verifyAdmin(htmlReq, htmlRes, () => {
    nextHtmlCalled = true;
  });
  assert.equal(nextHtmlCalled, false);
  assert.equal(htmlRes.statusCode, 401);
  assert.match(String(htmlRes.body || ""), /\/admin\/login/);
});

test("verifyCsrf rejects missing/invalid CSRF token for admin catalog reindex", () => {
  let nextCalled = false;
  let statusCode = 200;
  let payload: any = null;

  const req: any = {
    session: { csrfToken: "expected_csrf_secret_123" },
    headers: { accept: "application/json", "x-csrf-token": "wrong_token" },
    query: {},
    body: {},
    xhr: true,
  };
  const res: any = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(data: unknown) {
      payload = data;
      return this;
    },
  };

  verifyCsrf(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);
  assert.ok(payload?.message);
});

test("aiService.reindexCatalog forwards POST with X-Internal-Secret", async () => {
  let capturedUrl = "";
  let capturedMethod = "";
  let capturedSecret = "";

  const fetchMock = mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedMethod = String(init?.method || "GET");
      const headers = (init?.headers || {}) as Record<string, string>;
      capturedSecret = headers["X-Internal-Secret"] || "";
      return new Response(
        JSON.stringify({ status: "ok", collection: "kixora_catalog", indexed_count: 14, total_count: 14 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  );

  try {
    const result = await aiService.reindexCatalog();
    assert.equal(result.status, 200);
    assert.equal(result.data.indexed_count, 14);
    assert.ok(capturedUrl.endsWith("/internal/ai/catalog/reindex"));
    assert.equal(capturedMethod, "POST");
    assert.equal(capturedSecret, env.internalApiSecret);
  } finally {
    fetchMock.mock.restore();
  }
});

test("adminController.getAiAnalytics renders EJS dashboard with KPIs and unmet demand table", async () => {
  const analyticsMock = mock.method(aiService, "getAnalyticsSummary", async () => ({
    status: 200,
    data: {
      period_days: 30,
      total_queries: 42,
      avg_latency_ms: 1180,
      zero_results_count: 5,
      zero_results_rate: 11.9,
      budget_exceeded_count: 3,
      avg_max_budget: 145,
      authenticated_ratio: 0.5,
      intents_breakdown: { product: 28, policy: 9, cart: 5 },
      top_demanded_collections: [{ collection: "RUNNING", count: 14 }],
      top_demanded_sizes: [{ size: 42, count: 18 }],
      top_demanded_colors: [{ color: "Black", count: 12 }],
      unmet_demand: [{ collection: "BOOTS", color: "Navy", size: 45, max_price: 90, missed_count: 3 }],
    },
  }));
  const healthMock = mock.method(aiService, "health", async () => ({
    status: 200,
    data: { status: "healthy", graph_ready: true, catalog_count: 15, policies_count: 15, mcp_mode: "stdio" },
  }));

  const viewApp = express();
  viewApp.set("views", path.resolve("src/views"));
  viewApp.set("view engine", "ejs");

  try {
    const req: any = { query: { days: "30" }, session: { csrfToken: "csrf_test_tok" } };
    const html = await new Promise<string>((resolve, reject) => {
      const res: any = {
        locals: {
          cspNonce: "nonce_test",
          csrfToken: "csrf_test_tok",
          member: { _id: "admin1", memberNick: "Boss", memberPhone: "99890" },
        },
        render(view: string, locals: Record<string, unknown>) {
          viewApp.render(view, { ...this.locals, ...locals }, (err, out) => {
            if (err) reject(err);
            else resolve(out);
          });
        },
      };
      adminController.getAiAnalytics(req, res).catch(reject);
    });

    assert.match(html, /AI Demand &amp; Merchant Insights/);
    assert.match(html, /Reindex AI Catalog/);
    assert.match(html, /Unmet Demand \(Restocking Opportunities\)/);
    assert.match(html, /RUNNING/);
    assert.match(html, /BOOTS/);
    assert.match(html, /3 missed/);
    assert.match(html, /\$145/);
  } finally {
    analyticsMock.mock.restore();
    healthMock.mock.restore();
  }
});
