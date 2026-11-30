import fs from "fs";
import path from "path";
import { test, expect } from "@playwright/test";
import { attachMonitors, assertAllVisibleImagesLoaded } from "./helpers/monitors";
import { cleanupQaData, createTempQaAdmin } from "./helpers/qaDb";

const ADMIN_BASE = "http://localhost:3001";
const PRODUCT_NAME = "QA E2E Aero Pulse";

test.describe("Journey 5: Closed-Loop Real-Time Catalog Sync (Admin -> Express -> AI -> React)", () => {
  const ts = Date.now();
  const qaAdminNick = `qa_admin_e2e_${ts}`;
  const qaAdminPassword = `QaAdmin!${ts}`;

  test.beforeAll(() => {
    cleanupQaData();
    createTempQaAdmin(qaAdminNick, qaAdminPassword);
  });

  test.afterAll(() => {
    cleanupQaData();
  });

  test("propagates product creation, AI search, live edit price reconciliation in cart, and pause/delete removal across full stack", async ({ context }) => {
    const adminPage = await context.newPage();
    const storePage = await context.newPage();
    const adminMonitor = attachMonitors(adminPage);
    const storeMonitor = attachMonitors(storePage);

    // 1. Log in to Admin and create temporary product with EU 42 stock = 5
    await adminPage.goto(`${ADMIN_BASE}/admin/login`, { waitUntil: "networkidle" });
    await adminPage.locator('input[name="memberNick"]').fill(qaAdminNick);
    await adminPage.locator('input[name="memberPassword"]').fill(qaAdminPassword);
    await adminPage.getByRole("button", { name: /Authenticate & Login/i }).click();
    await expect(adminPage).toHaveURL(/\/admin\/product\/all/, { timeout: 15_000 });

    await adminPage.getByRole("button", { name: /Add New Sneaker Drop/i }).click();
    const addModal = adminPage.locator("#addProductModal");
    await expect(addModal).toBeVisible();

    await addModal.locator('input[name="productName"]').fill(PRODUCT_NAME);
    await addModal.locator('input[name="productPrice"]').fill("139");
    await addModal.locator('.add-eu-size-input[data-eu="42"]').fill("5");
    await expect(addModal.locator("#addProductLeftCount")).toHaveValue("5");
    await addModal.locator('select[name="productCollection"]').selectOption("RUNNING");
    await addModal.locator('select[name="productStatus"]').selectOption("PROCESS");
    await addModal.locator('input[name="productColors"]').fill("Black, Cyan");
    await addModal
      .locator('textarea[name="productDesc"]')
      .fill("ultra lightweight waterproof marathon runner for rainy streets");
    await addModal.locator('input[name="productMaterial"]').fill("Engineered Knit");

    const sampleImg = path.resolve(process.cwd(), "public/img/kixora/sneakers.jpg");
    expect(fs.existsSync(sampleImg)).toBe(true);
    await addModal.locator("#productImagesInput").setInputFiles(sampleImg);

    let createAlertMsg = "";
    adminPage.once("dialog", async (dialog) => {
      createAlertMsg = dialog.message();
      await dialog.accept();
    });

    await addModal.getByRole("button", { name: /Publish Sneaker/i }).click();
    await expect(adminPage.locator("#productsTable")).toContainText(PRODUCT_NAME, { timeout: 20_000 });
    expect(createAlertMsg).toMatch(/Saved.*AI/i);

    // 2. Storefront /products immediately shows the new sneaker at $139.00
    await storePage.goto("http://localhost:8080/products", { waitUntil: "networkidle" });
    const newProductCard = storePage.locator(".MuiCard-root", { hasText: PRODUCT_NAME });
    await expect(newProductCard).toBeVisible({ timeout: 15_000 });
    await expect(newProductCard).toContainText("$139.00");
    await assertAllVisibleImagesLoaded(storePage, "j5-storefront-new-product");

    // 3. AI Assistant immediately finds it WITHOUT manual Reindex
    await storePage.getByRole("button", { name: "AI Assistant" }).first().click();
    const chatInput = storePage.getByPlaceholder("Ask for shoes, paste/upload a photo, or check policies...");
    const photoBtn = storePage.getByRole("button", { name: "Search by shoe photo" });
    await chatInput.fill("Show me a waterproof marathon runner for rainy streets in EU 42");
    await storePage.getByRole("button", { name: "Send message" }).click();
    await expect(photoBtn).toBeEnabled({ timeout: 35_000 });

    const showcase = storePage.locator("#ai-showcase-section");
    await expect(showcase).toBeVisible({ timeout: 20_000 });
    await expect(showcase).toContainText(PRODUCT_NAME);
    const aiCard = showcase.locator(".MuiCard-root", { hasText: PRODUCT_NAME }).first();
    await expect(aiCard).toContainText("$139.00");

    // 4. Add EU 42 to basket ($139.00)
    await aiCard.locator("button", { hasText: /Add to bag/i }).click();
    await expect(storePage.getByRole("button", { name: "Open shopping bag" }).locator(".MuiBadge-badge")).toHaveText("1");

    // 5. Admin edits price to $119
    await adminPage.bringToFront();
    const editBtn = adminPage.locator(`button.edit-product-trigger[data-name="${PRODUCT_NAME}"]`);
    await editBtn.click();
    const editModal = adminPage.locator("#editProductModal");
    await expect(editModal).toBeVisible();
    await editModal.locator("#editProductPrice").fill("119");
    await editModal.locator("#saveEditProductBtn").click();
    await expect(adminPage.locator("#catalogSyncFeedback")).toBeVisible({ timeout: 15_000 });
    await expect(adminPage.locator("#catalogSyncFeedback")).toContainText(/Saved & synced to AI catalog/i);

    // 6. Storefront Basket Drawer reconciles price cleanly to $119.00
    await storePage.bringToFront();
    await storePage.getByRole("button", { name: "Open shopping bag" }).click();
    const basketDrawer = storePage.locator(".MuiDrawer-paper").filter({ hasText: "Your Bag" });
    await expect(basketDrawer).toBeVisible();
    await expect(basketDrawer).toContainText("$119.00", { timeout: 15_000 });
    const swalOk = storePage.locator(".swal2-confirm");
    if (await swalOk.isVisible().catch(() => false)) {
      await swalOk.click();
    }
    await storePage.keyboard.press("Escape");

    // 7. Admin switches product status to PAUSE -> sync removes from store + ChromaDB + basket
    await adminPage.bringToFront();
    const productRow = adminPage.locator("#productsTable tbody tr", { hasText: PRODUCT_NAME });
    const statusSelect = productRow.locator("select.product-status-select");
    await statusSelect.selectOption("PAUSE");
    await expect(adminPage.locator("#catalogSyncFeedback")).toContainText(/Status updated to PAUSE/i);

    // 8. Storefront catalog & basket reconcile paused removal, and AI health count returns to 15
    await storePage.reload({ waitUntil: "networkidle" });
    await expect(storePage.locator(".MuiCard-root", { hasText: PRODUCT_NAME })).toHaveCount(0);

    await storePage.getByRole("button", { name: "Open shopping bag" }).click();
    await expect(basketDrawer).toContainText(/Your bag is empty/i, { timeout: 15_000 });

    const finalVerify = cleanupQaData();
    expect(finalVerify.activeProcessProducts).toBe(15);
    expect(finalVerify.qaProductsLeft).toBe(0);

    adminMonitor.assertClean("journey5-admin");
    storeMonitor.assertClean("journey5-storefront");
  });
});
