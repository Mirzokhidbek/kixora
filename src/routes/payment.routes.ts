import { Router } from "express";
import paymentController from "../controllers/payment.controller";
import { orderLimiter } from "../libs/rateLimiter";
import { verifyAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * Payment Domain Routes
 * ============================================================================
 * Method | Path              | Auth           | Purpose
 * -------|-------------------|----------------|-------------------------------
 * GET    | /payment/config   | Public         | Active payment configuration
 * POST   | /payment/test/pay | Required       | Sandbox mock checkout pay
 * ============================================================================
 */
const router = Router();

router.get("/payment/config", paymentController.getConfig);
router.post("/payment/test/pay", verifyAuth, orderLimiter, paymentController.payWithTestProvider);

export default router;
