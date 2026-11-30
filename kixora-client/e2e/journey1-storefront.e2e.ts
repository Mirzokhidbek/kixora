import { test, expect } from "@playwright/test";
import {
  attachMonitors,
  assertAllVisibleImagesLoaded,
  assertNoHorizontalOverflow,
} from "./helpers/monitors";
import { cleanupQaData } from "./helpers/qaDb";

test.describe("Journey 1: Public Storefront & Responsive UI", () => {
  test.afterAll(() => {
    cleanupQaData();
  });

  test("verifies Home (desktop & mobile), Products filters/sort/pagination, Product Detail gallery/sizes/cart, and Help SSOT/forms", async ({ page }) => {
    const monitor = attachMonitors(page);
    const ts = Date.now();

    // 1. Desktop Home Page (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.getByText("01 / 03")).toBeVisible();
    const nextSlideBtn = page
      .locator("button")
      .filter({ has: page.locator('svg[data-testid="ArrowForwardIosIcon"]') })
      .first();
    await nextSlideBtn.click();
    await expect(page.getByText("02 / 03")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Street Low Classic" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Popular Picks" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "New Arrivals" })).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await assertNoHorizontalOverflow(page, "j1-home-desktop");
    await assertAllVisibleImagesLoaded(page, "j1-home-desktop");

    // 2. Mobile Home Page (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    await assertNoHorizontalOverflow(page, "j1-home-mobile");
    await assertAllVisibleImagesLoaded(page, "j1-home-mobile");

    // 3. Catalog (/products) — desktop filters, size, sort, pagination
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/products", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "All Footwear" })).toBeVisible();

    const searchInput = page.getByLabel("Search footwear models");
    await searchInput.fill("Kixora");
    await searchInput.press("Enter");
    await expect(page.locator(".MuiCard-root").first()).toBeVisible();

    await page.getByRole("button", { name: "Reset Filters" }).click();
    await page.getByText("Running", { exact: true }).first().click();
    await page.getByText("Sneakers", { exact: true }).first().click();
    await page.getByRole("button", { name: "42", exact: true }).click();
    await page.getByRole("button", { name: "Reset Filters" }).click();

    // Sort selector
    await page.locator('[role="combobox"]').first().click();
    await page.getByRole("option", { name: "Price: Low to High" }).click();
    await expect(page.locator(".MuiCard-root").first()).toBeVisible();

    // Pagination page 2 (catalog has 15 models at 9/page -> 2 pages)
    const page2Btn = page.getByRole("button", { name: "Go to page 2" });
    await expect(page2Btn).toBeVisible();
    await page2Btn.click();
    await expect(page.locator(".MuiCard-root").first()).toBeVisible();
    await assertAllVisibleImagesLoaded(page, "j1-products-page2");

    // 4. Product Detail (/products/:id)
    await page.locator(".MuiCard-root").first().click();
    await expect(page).toHaveURL(/\/products\/[a-f0-9]+/i);

    const angleThumbs = page.locator('img[alt^="Angle "]');
    if ((await angleThumbs.count()) > 1) {
      await angleThumbs.nth(1).click();
    }

    const firstEnabledSize = page.locator('button:has-text("EU "):not([disabled])').first();
    await expect(firstEnabledSize).toBeVisible();
    await firstEnabledSize.click();

    const qtyPlus = page
      .locator("button")
      .filter({ has: page.locator('svg[data-testid="AddIcon"]') })
      .first();
    await qtyPlus.click();

    await page.getByRole("tab", { name: "Specifications" }).click();
    await expect(page.getByText("Collection")).toBeVisible();
    await page.getByRole("tab", { name: /Reviews/i }).click();
    await page.getByRole("tab", { name: "Description" }).click();

    await page.getByRole("button", { name: /Add to Bag/i }).click();
    const bagBadge = page.getByRole("button", { name: "Open shopping bag" }).locator(".MuiBadge-badge");
    await expect(bagBadge).toHaveText(/^[1-9]\d*$/);
    await assertAllVisibleImagesLoaded(page, "j1-product-detail");

    // 5. Help & Support (/help) — SSOT + Newsletter + Inquiry validation
    await page.goto("/help", { waitUntil: "networkidle" });
    const pageText = await page.locator("main").innerText();
    expect(pageText).toMatch(/30-day/i);

    await page.getByText("How long does express shipping take and is it free?").click();
    await expect(page.locator("main").getByText(/\$100\b/)).toBeVisible();
    await expect(page.locator("main").getByText(/\$5\b/)).toBeVisible();

    // Newsletter validation
    const footerEmail = page.locator("footer").getByPlaceholder("Enter your email");
    await footerEmail.fill("not-an-email");
    await page.locator("footer").getByRole("button", { name: "Subscribe" }).click();
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();

    await footerEmail.fill(`qa_e2e_news_${ts}@kixora.test`);
    await page.locator("footer").getByRole("button", { name: "Subscribe" }).click();
    await expect(page.getByText(/Subscribed! You will hear about new drops first\./i)).toBeVisible();

    // Support inquiry validation & valid submission
    await page.getByRole("button", { name: "Send Inquiry" }).click();
    await expect(page.getByText(/Please fill out all fields/i)).toBeVisible();

    await page.getByLabel("Your Name").fill("QA E2E Shopper");
    await page.getByLabel("Your Email or Phone").fill(`qa_e2e_help_${ts}@kixora.test`);
    await page
      .getByLabel("Your Message or Size Inquiry")
      .fill("Checking EU 42 sizing fit before ordering marathon shoes.");
    await page.getByRole("button", { name: "Send Inquiry" }).click();
    await expect(page.getByText(/Thank you! Your message was received/i)).toBeVisible();

    await assertAllVisibleImagesLoaded(page, "j1-help");
    monitor.assertClean("journey1-storefront");
  });
});
