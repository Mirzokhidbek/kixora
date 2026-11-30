import { test, expect } from "@playwright/test";
import {
  attachMonitors,
  assertAllVisibleImagesLoaded,
  assertNoHorizontalOverflow,
} from "./helpers/monitors";
import { cleanupQaData, verifyJwtAbsentFromCheckpoints } from "./helpers/qaDb";

test.describe("Journey 3: Auth, Account Hub, Wishlist, Basket Math, HITL Checkout & Order Cancel", () => {
  test.afterAll(() => {
    cleanupQaData();
  });

  test("registers QA member, persists session, exercises /user Account Hub tabs & password change, checks wishlist/basket math, places and cancels HITL order, and checks zero JWT in checkpoints.db", async ({ page, context }) => {
    const monitor = attachMonitors(page);
    const ts = Date.now();
    const qaNick = `qa_e2e_${ts}`;
    const qaEmail = `qa_e2e_${ts}@kixora.test`;
    const qaPassword = `QaTestPass!${ts}`;
    const updatedPassword = `UpdatedQaPass9!${ts}`;

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Register via real Auth Modal UI
    await page.getByRole("button", { name: "Sign In" }).click();
    const authDialog = page.getByRole("dialog");
    await expect(authDialog).toBeVisible();
    await authDialog.getByText("Sign Up").first().click();

    await authDialog.getByPlaceholder("John Doe").fill(qaNick);
    await authDialog.getByPlaceholder("you@example.com").fill(qaEmail);
    await authDialog.getByPlaceholder("At least 6 characters").fill(qaPassword);
    await authDialog.getByRole("button", { name: "Sign Up" }).click();

    await expect(authDialog).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText(qaNick).first()).toBeVisible();

    // Reload and verify httpOnly session cookie persists user login
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(qaNick).first()).toBeVisible();

    // Capture httpOnly accessToken JWT safely in memory for checkpoint audit (never printed)
    const cookies = await context.cookies();
    const accessCookie = cookies.find((c) => c.name === "accessToken");
    expect(accessCookie?.value.length || 0).toBeGreaterThan(20);
    expect(accessCookie?.httpOnly).toBe(true);

    // 2. Like product -> inspect redesigned /user Account Hub & /member-page redirect
    await page.goto("/products", { waitUntil: "networkidle" });
    const firstFavBtn = page.locator('button[aria-label*="wishlist"]').first();
    await expect(firstFavBtn).toBeVisible();
    await firstFavBtn.click();
    await expect(page.locator('button[aria-label*="Remove"][aria-label*="wishlist"]').first()).toBeVisible();

    await page.goto("/member-page", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/user$/);
    await expect(page.getByRole("heading", { name: "Your Kixora Account" })).toBeVisible();
    await expect(page.getByText(qaNick).first()).toBeVisible();
    await assertAllVisibleImagesLoaded(page, "j3-user-profile");

    // 2a. Profile & Delivery save
    const qaPhone = `+9989${String(ts).slice(-8)}`;
    await page.getByLabel("Phone Number").fill(qaPhone);
    await page.getByLabel("Default Delivery Address").fill("45 Amir Timur Ave, Tashkent");
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByText("Profile & delivery details saved.")).toBeVisible({ timeout: 10_000 });

    // 2b. Fit Preferences tab -> save EU 42 + Sneakers + Black -> verify reload persistence
    await page.getByRole("tab", { name: /Fit/i }).click();
    await expect(page).toHaveURL(/\/user\?tab=fit$/);
    await page.getByRole("button", { name: "EU 42", exact: true }).click();
    await page.getByRole("button", { name: "Sneakers" }).first().click();
    await page.getByRole("button", { name: "Black" }).first().click();
    await page.getByRole("button", { name: "Save Fit Preferences" }).click();
    await expect(page.getByText(/Fit preferences updated/i)).toBeVisible({ timeout: 10_000 });

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: "EU 42", exact: true })).toHaveAttribute("aria-pressed", "true");

    // 2c. Saved Wishlist tab
    await page.getByRole("tab", { name: /Wishlist/i }).click();
    await expect(page).toHaveURL(/\/user\?tab=wishlist$/);
    await expect(page.getByText("Saved Wishlist (1)")).toBeVisible();
    await assertAllVisibleImagesLoaded(page, "j3-account-wishlist");

    // 2d. Recent Orders tab
    await page.getByRole("tab", { name: /Orders/i }).click();
    await expect(page).toHaveURL(/\/user\?tab=orders$/);
    await expect(page.getByText(/Recent Orders/i).first()).toBeVisible();

    // 2e. Mobile responsiveness (390x844) + Security password change
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page, "j3-user-mobile");
    await page.getByRole("tab", { name: /Security/i }).click();
    await expect(page).toHaveURL(/\/user\?tab=security$/);
    await assertNoHorizontalOverflow(page, "j3-user-security-mobile");

    await page.getByLabel("Current Password", { exact: true }).fill(qaPassword);
    await page.getByLabel("New Password", { exact: true }).fill(updatedPassword);
    await page.getByLabel("Confirm New Password", { exact: true }).fill(updatedPassword);
    await page.getByRole("button", { name: "Update Password" }).click();
    await expect(page.getByText(/Password updated cleanly/i)).toBeVisible({ timeout: 10_000 });

    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto("/products", { waitUntil: "networkidle" });
    const removeFavBtn = page.locator('button[aria-label*="Remove"][aria-label*="wishlist"]').first();
    await removeFavBtn.click();

    // 3. Basket math check (<$100 adds $5; >=$100 unlocks FREE shipping) + HITL checkout
    const searchInput = page.getByLabel("Search footwear models");
    await searchInput.fill("Breeze Knit");
    await searchInput.press("Enter");
    const knitCard = page.locator(".MuiCard-root", { hasText: "Kixora Breeze Knit Summer" }).first();
    await expect(knitCard).toBeVisible({ timeout: 15_000 });
    await knitCard.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Open shopping bag" }).click();

    const basketPaper = page.locator(".MuiDrawer-paper").filter({ hasText: "Your Bag" });
    await expect(basketPaper).toBeVisible();
    await expect(basketPaper).toContainText("Subtotal:");
    await expect(basketPaper).toContainText("$98.00");
    await expect(basketPaper).toContainText("$5.00");
    await expect(basketPaper).toContainText("$103.00");

    // Increment quantity to 2 -> $196.00 (>= $100 -> FREE shipping)
    const bagPlusBtn = basketPaper
      .locator("button")
      .filter({ has: page.locator('svg[data-testid="AddIcon"]') })
      .first();
    await bagPlusBtn.click();
    await expect(basketPaper).toContainText("$196.00");
    await expect(basketPaper).toContainText("FREE");

    // Close basket drawer via Escape and trigger AI HITL Checkout
    await page.keyboard.press("Escape");
    await expect(basketPaper).toBeHidden();

    await page.getByRole("button", { name: "AI Assistant" }).first().click();
    const chatInput = page.getByPlaceholder("Ask for shoes, paste/upload a photo, or check policies...");
    await expect(chatInput).toBeVisible();

    await chatInput.fill("Place an order for my cart for QA Tester, phone 01012345678, address 123 Seoul St");
    await page.getByRole("button", { name: "Send message" }).click();

    const confirmDialog = page.getByRole("dialog").filter({ hasText: "Confirm Your Order" });
    await expect(confirmDialog).toBeVisible({ timeout: 35_000 });
    await expect(confirmDialog).toContainText("QA Tester");
    await expect(confirmDialog).toContainText("01012345678");
    await expect(confirmDialog).toContainText("123 Seoul St");
    await confirmDialog.getByRole("button", { name: "Confirm Order" }).click();

    await expect(confirmDialog).toBeHidden({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/orders/, { timeout: 20_000 });
    await expect(page.getByText("PENDING PAYMENT").first()).toBeVisible({ timeout: 15_000 });
    await assertAllVisibleImagesLoaded(page, "j3-orders-pause");

    // Cancel the PAUSE order cleanly via Cancel Order action
    await page.getByRole("button", { name: "Cancel Order" }).first().click();
    await expect(page.getByText("No Pending Payment Orders")).toBeVisible({ timeout: 15_000 });

    // Security check: confirm user JWT bytes never appear in ai-agent/data/checkpoints.db
    const jwtAudit = verifyJwtAbsentFromCheckpoints(accessCookie!.value);
    expect(jwtAudit.dbBytes).toBeGreaterThan(0);
    expect(jwtAudit.jwtOccurrences).toBe(0);

    // Log out cleanly
    await page.getByText(qaNick).first().click();
    await page.getByRole("menuitem", { name: "Sign Out" }).click();
    await expect(page.getByRole("button", { name: "Sign In", exact: true })).toBeVisible({ timeout: 10_000 });

    monitor.assertClean("journey3-auth-orders");
  });
});
