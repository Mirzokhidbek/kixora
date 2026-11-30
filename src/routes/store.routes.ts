import { Router, Request, Response } from "express";
import { STORE_RULES } from "../config/storeRules";
import catalogSyncService from "../services/CatalogSync.service";

/**
 * ============================================================================
 * Store Rules & Single Source of Truth Routes
 * ============================================================================
 * Method | Path           | Auth   | Purpose
 * -------|----------------|--------|------------------------------------------
 * GET    | /store/rules   | Public | Authoritative store rules, delivery fees,
 *        |                |        | return window, loyalty ratio, and sizes.
 * ============================================================================
 */
const router = Router();

router.get("/store/rules", (_req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-cache");
  res.status(200).json({
    ...STORE_RULES,
    catalogVersion: catalogSyncService.getCatalogVersion(),
  });
});

export default router;
