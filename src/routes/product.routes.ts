import { NextFunction, Request, Response, Router } from "express";
import productController from "../controllers/product.controller";
import engagementController from "../controllers/engagement.controller";
import { aiSearchLimiter, engagementLimiter } from "../libs/rateLimiter";
import { retrieveAuth, verifyAuth } from "../middlewares/auth";

function noCacheProduct(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("Cache-Control", "no-cache");
  next();
}

/**
 * ============================================================================
 * Product & Engagement Domain Routes
 * ============================================================================
 * Method | Path                     | Auth           | Purpose
 * -------|--------------------------|----------------|------------------------
 * GET    | /product/version         | Public         | Monotonic catalog version
 * GET    | /product/all             | Public         | Filtered shoe catalog
 * POST   | /product/ai-search       | Rate-limited   | Legacy AI search
 * GET    | /product/batch           | Public         | Batch bag refresh
 * GET    | /product/liked           | Required       | Member's liked shoes
 * POST   | /product/liked/sync      | Required       | Sync local likes on auth
 * GET    | /product/:id             | Optional       | Single shoe specs
 * POST   | /product/:id/like        | Required       | Like a product
 * DELETE | /product/:id/like        | Required       | Unlike a product
 * GET    | /product/:id/reviews     | Public         | Public reviews list
 * GET    | /product/:id/reviews/me  | Required       | Own submitted review
 * PUT    | /product/:id/reviews/me  | Required       | Save/update own review
 * DELETE | /product/:id/reviews/me  | Required       | Delete own review
 * ============================================================================
 */
const router = Router();

router.get("/product/version", productController.getCatalogVersion);
router.get("/product/all", noCacheProduct, productController.getProducts);
router.post("/product/ai-search", aiSearchLimiter, productController.aiSearchProducts);
router.get("/product/batch", noCacheProduct, productController.getProductsBatch);
router.get("/product/liked", verifyAuth, engagementController.getLikedProducts);
router.post("/product/liked/sync", verifyAuth, engagementLimiter, engagementController.syncLikes);
router.get("/product/:id", noCacheProduct, retrieveAuth, productController.getProduct);

router.post("/product/:id/like", verifyAuth, engagementLimiter, engagementController.likeProduct);
router.delete("/product/:id/like", verifyAuth, engagementLimiter, engagementController.unlikeProduct);
router.get("/product/:id/reviews", engagementController.getProductReviews);
router.get("/product/:id/reviews/me", verifyAuth, engagementController.getMyReview);
router.put("/product/:id/reviews/me", verifyAuth, engagementLimiter, engagementController.saveMyReview);
router.delete("/product/:id/reviews/me", verifyAuth, engagementLimiter, engagementController.deleteMyReview);

export default router;
