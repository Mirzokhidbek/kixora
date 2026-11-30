import { Router } from "express";
import supportController from "../controllers/support.controller";
import { contactLimiter } from "../libs/rateLimiter";
import { retrieveAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * Support & Newsletter Domain Routes
 * ============================================================================
 * Method | Path                   | Auth           | Purpose
 * -------|------------------------|----------------|--------------------------
 * POST   | /support/message       | Rate-limited   | Contact inquiry message
 * POST   | /newsletter/subscribe  | Rate-limited   | Newsletter subscription
 * POST   | /newsletter/unsubscribe| Rate-limited   | Unsubscribe token verify
 * ============================================================================
 */
const router = Router();

router.post("/support/message", contactLimiter, retrieveAuth, supportController.createMessage);
router.post("/newsletter/subscribe", contactLimiter, supportController.subscribe);
router.post("/newsletter/unsubscribe", contactLimiter, supportController.unsubscribe);

export default router;
