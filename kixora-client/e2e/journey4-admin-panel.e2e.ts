import { test, expect } from "@playwright/test";
import { attachMonitors, assertAllVisibleImagesLoaded } from "./helpers/monitors";
import { cleanupQaData, createTempQaAdmin } from "./helpers/qaDb";

const ADMIN_BASE = "http://localhost:3001";

test.describe("Journey 4: Admin Panel Security, Routes & AI Analytics", () => {
  const ts = Date.now();
  const qaAdminNick = `qa_admin_e2e_${ts}`;
  const qaAdminPassword = `QaAdmin!${ts}`;

  test.beforeAll(() => {
    createTempQaAdmin(qaAdminNick, qaAdminPassword);
  });

  test.afterAll(() => {
    cleanupQaData();
  });

  test("blocks unauthenticated AI analytics access, logs in, inspects all admin routes, and runs CSRF catalog reindex", async ({ page }) => {
    const monitor = attachMonitors(page);

    // 1. Unauthenticated /admin/ai-analytics is blocked cleanly (401 -> redirects to /admin/login)
    monitor.allowHttpError(401, "/admin/ai-analytics");
    await page.goto(`${ADMIN_BASE}/admin/ai-analytics`, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/admin\/login/);
    monitor.clearAllowedHttpErrors();
    monitor.reset();

    // 2. Log into Admin Panel via /admin/login UI
    await page.locator('input[name="memberNick"]').fill(qaAdminNick);
    await page.locator('input[name="memberPassword"]').fill(qaAdminPassword);
    await page.getByRole("button", { name: /Authenticate & Login/i }).click();
    await expect(page).toHaveURL(/\/admin\/product\/all/, { timeout: 15_000 });
    await assertAllVisibleImagesLoaded(page, "j4-admin-products");

    // 3. Visit EVERY Admin route and assert 200 OK, zero console/network errors
    const adminRoutes = [
      "/admin/order/all",
      "/admin/user/all",
      "/admin/review/all",
      "/admin/inbox",
      "/admin/security",
      "/admin/ai-analytics",
    ];

    for (const route of adminRoutes) {
      const resp = await page.goto(`${ADMIN_BASE}${route}`, { waitUntil: "networkidle" });
      expect(resp?.status(), `Route ${route} should return 200 OK`).toBe(200);
      await assertAllVisibleImagesLoaded(page, `j4-${route}`);
    }

    // 4. Verify AI Insights KPI cards, Demand Breakdown, timeframes & Reindex CSRF button
    await expect(page.getByText("Total AI Interactions")).toBeVisible();
    await expect(page.getByText("Average Latency")).toBeVisible();
    await expect(page.getByText("Zero-Result Rate")).toBeVisible();
    await expect(page.getByText("Average Max Budget")).toBeVisible();
    await expect(page.getByText("Top Collections")).toBeVisible();
    await expect(page.getByText("Top EU Sizes")).toBeVisible();
    await expect(page.getByText("Top Colors")).toBeVisible();
    await expect(page.getByText("Intent Distribution")).toBeVisible();
    await expect(page.getByText("Unmet Demand (Restocking Opportunities)")).toBeVisible();

    await page.getByRole("link", { name: "Last 7 days" }).click();
    await expect(page).toHaveURL(/\/admin\/ai-analytics\?days=7/);
    await page.getByRole("link", { name: "Last 90 days" }).click();
    await expect(page).toHaveURL(/\/admin\/ai-analytics\?days=90/);
    await page.getByRole("link", { name: "Last 30 days" }).click();
    await expect(page).toHaveURL(/\/admin\/ai-analytics\?days=30/);

    await page.locator("#reindexCatalogBtn").click();
    const banner = page.locator("#reindexLiveBanner");
    await expect(banner).toBeVisible({ timeout: 25_000 });
    await expect(banner).toContainText(/Catalog vector index refreshed cleanly in ChromaDB/i);

    monitor.assertClean("journey4-admin-panel");
  });
});
