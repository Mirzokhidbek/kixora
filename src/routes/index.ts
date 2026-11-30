import { Router } from "express";
import memberRoutes from "./member.routes";
import productRoutes from "./product.routes";
import orderRoutes from "./order.routes";
import paymentRoutes from "./payment.routes";
import supportRoutes from "./support.routes";
import aiRoutes from "./ai.routes";
import storeRoutes from "./store.routes";
import accountRoutes from "./account.routes";

/**
 * Root SPA REST API Router
 * Combines all domain-modular routers in clean, deterministic mount order.
 */
const router = Router();

router.use(memberRoutes);
router.use(productRoutes);
router.use(orderRoutes);
router.use(paymentRoutes);
router.use(supportRoutes);
router.use(aiRoutes);
router.use(storeRoutes);
router.use(accountRoutes);

export default router;
