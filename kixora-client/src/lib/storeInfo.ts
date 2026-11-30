import { getCachedStoreRules } from "../app/hooks/useStoreRules";

/**
 * Customer-facing store promises in one place.
 * Dynamically synchronized with Express BFF GET /store/rules with immediate offline defaults.
 */
export const STORE_INFO = {
  get freeDeliveryFrom(): number {
    return getCachedStoreRules().freeDeliveryThreshold;
  },
  get deliveryFee(): number {
    return getCachedStoreRules().deliveryFee;
  },
  get returnDays(): number {
    return getCachedStoreRules().returnDays;
  },
  paymentNote: "Pay on delivery or by bank transfer",
  supportNote: "Write to us from the Help page",
};
