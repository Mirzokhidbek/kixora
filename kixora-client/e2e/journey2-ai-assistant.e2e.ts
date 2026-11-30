import fs from "fs";
import path from "path";
import { test, expect, type Page } from "@playwright/test";
import { attachMonitors, assertAllVisibleImagesLoaded } from "./helpers/monitors";

async function openDrawer(page: Page) {
  const input = page.getByPlaceholder("Ask for shoes, paste/upload a photo, or check policies...");
  if (!(await input.isVisible())) {
    await page.getByRole("button", { name: "AI Assistant" }).first().click();
  }
  await expect(input).toBeVisible();
  return input;
}

async function sendChatAndWait(page: Page, text: string): Promise<number> {
  const input = page.getByPlaceholder("Ask for shoes, paste/upload a photo, or check policies...");
  const sendBtn = page.getByRole("button", { name: "Send message" });
  const photoBtn = page.getByRole("button", { name: "Search by shoe photo" });

  await input.fill(text);
  const t0 = Date.now();
  await sendBtn.click();
  // Photo button is disabled exclusively during active LLM streaming / image compression
  await expect(photoBtn).toBeDisabled({ timeout: 5_000 }).catch(() => {});
  await expect(photoBtn).toBeEnabled({ timeout: 35_000 });
  // Let final UIAction dispatch & images mount
  await page.waitForTimeout(250);
  return Date.now() - t0;
}

test.describe("Journey 2: AI Shopping Assistant & Agent-Driven UI", () => {
  test("executes greeting fast-path, showcase non-overlap, semantic search, comparison, RAG, visual search, and cart add", async ({ page }) => {
    const monitor = attachMonitors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await assertAllVisibleImagesLoaded(page, "j2-home-initial");

    const input = await openDrawer(page);
    const drawerPaper = page.locator(".MuiDrawer-paper").filter({ has: input });
    await expect(drawerPaper).toBeVisible();

    // 1. Greeting fast-path & clean Markdown rendering (no literal ** or bullet * )
    const greetLatencyMs = await sendChatAndWait(page, "Hello!");
    console.log(`[Journey 2] Greeting fast-path latency: ${greetLatencyMs}ms`);
    expect(greetLatencyMs).toBeLessThan(8_000);

    const assistantTexts = await drawerPaper.evaluate((root) => {
      const bubbles = Array.from(root.querySelectorAll(".MuiPaper-root"));
      return bubbles.map((b) => b.textContent || "");
    });
    const lastGreetText = assistantTexts[assistantTexts.length - 1] || "";
    expect(lastGreetText.length).toBeGreaterThan(5);
    expect(lastGreetText).not.toMatch(/\*\*[^\n]+\*\*/);
    expect(lastGreetText).not.toMatch(/^\s*\*\s+/m);

    // 2. Product Search + Non-Overlapping Desktop Layout + Auto-selected EU 42 + Smart Quick Replies
    await sendChatAndWait(page, "Recommend black sneakers in EU 42 under $150");
    const showcase = page.locator("#ai-showcase-section");
    await expect(showcase).toBeVisible({ timeout: 25_000 });

    const viewAllBtn = showcase.getByRole("button", { name: "View all products" });
    await expect(viewAllBtn).toBeVisible();

    const firstCard = showcase.locator(".MuiCard-root").first();
    await expect(firstCard).toBeVisible();

    // Verify Drawer never covers View all products button or first showcase card on desktop
    const layoutMetrics = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll("textarea, input")).filter((el) =>
        el.getAttribute("placeholder")?.includes("Ask for shoes")
      );
      const drawerPaperEl = inputs[0]?.closest(".MuiDrawer-paper") as HTMLElement | null;
      const showcaseEl = document.getElementById("ai-showcase-section");
      const viewAllEl = Array.from(showcaseEl?.querySelectorAll("button") || []).find((b) =>
        b.textContent?.includes("View all products")
      );
      const cardEl = showcaseEl?.querySelector(".MuiCard-root");
      return {
        drawer: drawerPaperEl?.getBoundingClientRect().toJSON() || null,
        viewAll: viewAllEl?.getBoundingClientRect().toJSON() || null,
        card: cardEl?.getBoundingClientRect().toJSON() || null,
      };
    });

    expect(layoutMetrics.drawer).not.toBeNull();
    expect(layoutMetrics.viewAll).not.toBeNull();
    expect(layoutMetrics.card).not.toBeNull();
    expect(layoutMetrics.viewAll.right).toBeLessThanOrEqual(layoutMetrics.drawer.left + 2);
    expect(layoutMetrics.card.right).toBeLessThanOrEqual(layoutMetrics.drawer.left + 2);

    // Confirm EU 42 auto-preselected on showcase cards
    const eu42Button = firstCard.locator('button[aria-label="Select EU size 42"]');
    if ((await eu42Button.count()) > 0 && (await eu42Button.isEnabled())) {
      await expect(eu42Button).toHaveAttribute("aria-pressed", "true");
    }

    // Confirm smart contextual quick-reply chips (no redundant "Under $150", no "Compare" if 1 model)
    const cardCount = await showcase.locator(".MuiCard-root").count();
    const compareChip = drawerPaper.locator(".MuiChip-root", { hasText: "Compare the first two" });
    const under150Chip = drawerPaper.locator(".MuiChip-root", { hasText: "Under $150" });
    if (cardCount <= 1) {
      await expect(compareChip).toHaveCount(0);
    } else {
      await expect(compareChip).toBeVisible();
    }
    await expect(under150Chip).toHaveCount(0);
    await assertAllVisibleImagesLoaded(page, "j2-showcase-search");

    // 3. Hybrid Semantic Search
    await sendChatAndWait(page, "I need breathable cushioned shoes for long summer walks");
    await expect(showcase).toBeVisible({ timeout: 25_000 });
    expect(await showcase.locator(".MuiCard-root").count()).toBeGreaterThanOrEqual(1);
    await assertAllVisibleImagesLoaded(page, "j2-semantic-search");

    // 4. Side-by-Side Comparison
    await sendChatAndWait(page, "Compare the first two");
    const comparison = page.locator("#ai-comparison-section");
    await expect(comparison).toBeVisible({ timeout: 25_000 });
    await expect(comparison).toContainText("Price (USD)");
    await expect(comparison).toContainText("Customer Rating");
    await expect(comparison).toContainText("Upper Material");
    await expect(comparison).toContainText("Midsole Cushioning");
    await expect(comparison).toContainText("Outsole Traction");
    await expect(comparison).toContainText("Shoe Weight");
    await assertAllVisibleImagesLoaded(page, "j2-comparison");

    // 5. Policy RAG with SSOT values and clickable Sources badge
    await sendChatAndWait(page, "What is your return policy and shipping fee?");
    const ragText = await drawerPaper.innerText();
    expect(ragText).toMatch(/30/);
    expect(ragText).toMatch(/100/);
    expect(ragText).toMatch(/5/);
    await expect(drawerPaper.getByText("Sources:")).toBeVisible();

    // 6. Multimodal Visual Search (real shoe photo + empty text auto-prompt)
    const shoeImagePath = path.resolve(process.cwd(), "public/img/kixora/sneakers.jpg");
    expect(fs.existsSync(shoeImagePath)).toBe(true);
    const fileInput = drawerPaper.locator('input[type="file"]');
    await fileInput.setInputFiles(shoeImagePath);

    const previewImg = drawerPaper.locator('img[alt="Shoe visual search preview"]');
    await expect(previewImg).toBeVisible();
    const previewBox = await previewImg.boundingBox();
    expect(previewBox?.width).toBeCloseTo(48, 1);
    expect(previewBox?.height).toBeCloseTo(48, 1);

    const photoBtn = page.getByRole("button", { name: "Search by shoe photo" });
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(photoBtn).toBeEnabled({ timeout: 35_000 });

    await expect(showcase).toBeVisible({ timeout: 25_000 });
    await expect(showcase).toContainText(/Visual Match Recommendations/i);
    expect(await showcase.locator(".MuiCard-root").count()).toBeGreaterThanOrEqual(1);
    await assertAllVisibleImagesLoaded(page, "j2-visual-search");

    // Non-footwear tiny solid PNG -> polite refusal without error/crash
    // Valid 16x16 solid blue PNG base64
    const bluePngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAHklEQVR42mNkYPhfzzAKRsEoGAWjYBSMglEwCgYKAACf/w/x54n/7AAAAABJRU5ErkJggg==";
    await fileInput.setInputFiles({
      name: "blue-tile.png",
      mimeType: "image/png",
      buffer: Buffer.from(bluePngBase64, "base64"),
    });
    await expect(previewImg).toBeVisible();
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(photoBtn).toBeEnabled({ timeout: 35_000 });

    // 7. AI Cart Action -> verify showcase Add to bag updates Navbar badge
    await sendChatAndWait(page, "Show me sneakers in EU 42");
    await expect(showcase).toBeVisible({ timeout: 25_000 });
    const addBtn = showcase.locator(".MuiCard-root").first().locator("button", { hasText: /Add to bag/i });
    await addBtn.click();

    const bagBtn = page.getByRole("button", { name: "Open shopping bag" });
    await expect(bagBtn.locator(".MuiBadge-badge")).toHaveText(/^[1-9]\d*$/);

    monitor.assertClean("journey2-ai-assistant");
  });
});
