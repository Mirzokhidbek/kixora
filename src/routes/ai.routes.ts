import { Router } from "express";
import aiController from "../controllers/ai.controller";
import { aiSearchLimiter } from "../libs/rateLimiter";
import { retrieveAuth, verifyAdminApi, verifyAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * AI Shopping Assistant BFF Gateway Routes
 * ============================================================================
 * Method | Path                     | Auth           | Purpose
 * -------|--------------------------|----------------|------------------------
 * GET    | /ai/health               | Public         | Gateway & agent health
 * POST   | /ai/chat                 | Optional Auth  | Non-streaming turn
 * POST   | /ai/chat/stream          | Optional Auth  | Real-time SSE streaming
 * POST   | /ai/confirm              | Required       | HITL action confirmation
 * GET    | /ai/analytics/summary    | Admin API/HMAC | Zero-PII demand summary
 * ============================================================================
 */
const router = Router();

router.get("/ai/health", aiController.health);
router.post("/ai/chat", aiSearchLimiter, retrieveAuth, aiController.chat);
router.post("/ai/chat/stream", aiSearchLimiter, retrieveAuth, aiController.chatStream);
router.post("/ai/confirm", aiSearchLimiter, verifyAuth, aiController.confirm);
router.get("/ai/analytics/summary", verifyAdminApi, aiController.analyticsSummary);

export default router;
