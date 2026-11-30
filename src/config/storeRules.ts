import { FREE_DELIVERY_THRESHOLD, DELIVERY_FEE, POINTS_PER_DOLLARS } from "../libs/orderRules";
import { ProductCollection } from "../libs/enums/product.enum";
import { OrderStatus } from "../libs/enums/order.enum";

/**
 * Single Source of Truth for Kixora Store Rules & Constants.
 * Consumed by Express BFF, FastAPI AI Agent, and Frontend Client.
 */
export const STORE_RULES = {
  storeName: "Kixora Premium Footwear",
  currency: "USD",
  freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
  deliveryFee: DELIVERY_FEE,
  pointsPerDollar: POINTS_PER_DOLLARS,
  returnDays: 30,
  euSizes: [38, 39, 40, 41, 42, 43, 44, 45],
  collections: Object.values(ProductCollection),
  orderStatuses: Object.values(OrderStatus),
  cancellableByMemberStatuses: [OrderStatus.PENDING_PAYMENT],
} as const;

export type StoreRules = typeof STORE_RULES;
