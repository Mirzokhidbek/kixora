import { Router } from "express";
import accountController from "../controllers/account.controller";
import { engagementLimiter } from "../libs/rateLimiter";
import { verifyAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * Customer Account Routes (all require sign-in)
 * ============================================================================
 * GET    /member/addresses              | Address book
 * POST   /member/addresses              | Add an address (max 10)
 * PUT    /member/addresses/:id          | Edit an address
 * DELETE /member/addresses/:id          | Remove an address
 * POST   /member/addresses/:id/default  | Make it the default
 * POST   /order/return                  | Ask to return a delivered order
 * GET    /member/stock-alerts           | Waiting back-in-stock alerts (?productId=)
 * POST   /product/:id/stock-alert       | Email me when back ({size?, color?})
 * DELETE /product/:id/stock-alert       | Stop waiting (?size=&color=)
 * ============================================================================
 */
const router = Router();

router.get("/member/addresses", verifyAuth, accountController.getAddresses);
router.post("/member/addresses", verifyAuth, engagementLimiter, accountController.addAddress);
router.put("/member/addresses/:id", verifyAuth, engagementLimiter, accountController.updateAddress);
router.delete("/member/addresses/:id", verifyAuth, engagementLimiter, accountController.deleteAddress);
router.post("/member/addresses/:id/default", verifyAuth, engagementLimiter, accountController.setDefaultAddress);

router.post("/order/return", verifyAuth, engagementLimiter, accountController.requestReturn);

router.get("/member/stock-alerts", verifyAuth, accountController.getStockAlerts);
router.post("/product/:id/stock-alert", verifyAuth, engagementLimiter, accountController.subscribeStockAlert);
router.delete("/product/:id/stock-alert", verifyAuth, engagementLimiter, accountController.unsubscribeStockAlert);

export default router;
