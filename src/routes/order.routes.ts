import { Router } from "express";
import orderController from "../controllers/order.controller";
import { couponLimiter, orderLimiter } from "../libs/rateLimiter";
import { verifyAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * Order Domain Routes
 * ============================================================================
 * Method | Path           | Auth           | Purpose
 * -------|----------------|----------------|----------------------------------
 * POST   | /order/create  | Required       | Place new order (atomic stock)
 * GET    | /order/all     | Required       | List member's orders by status
 * POST   | /order/update  | Required       | Cancel unpaid / confirm receipt
 * POST   | /order/coupon/preview | Required | Check a promo code for the bag
 * ============================================================================
 */
const router = Router();

router.post("/order/create", verifyAuth, orderLimiter, orderController.createOrder);
router.get("/order/all", verifyAuth, orderController.getMyOrders);
router.post("/order/update", verifyAuth, orderLimiter, orderController.updateOrder);
router.post("/order/coupon/preview", verifyAuth, couponLimiter, orderController.previewCoupon);

export default router;
