/**
 * Order lifecycle:
 *   PENDING_PAYMENT -> PAID -> PROCESSING -> SHIPPED -> DELIVERED
 * with CANCELLED (before delivery) and RETURNED (after delivery) as exits.
 * Allowed moves per actor live in libs/orderRules.ts.
 */
export enum OrderStatus {
  PENDING_PAYMENT = "PENDING_PAYMENT",
  PAID = "PAID",
  PROCESSING = "PROCESSING",
  SHIPPED = "SHIPPED",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
  RETURNED = "RETURNED",
}

/** Statuses used before this lifecycle existed, and what they became (see scripts/migrateOrderStatuses.ts) */
export const LEGACY_ORDER_STATUS: Record<string, OrderStatus> = {
  PAUSE: OrderStatus.PENDING_PAYMENT,
  PROCESS: OrderStatus.PAID,
  FINISH: OrderStatus.DELIVERED,
  DELETE: OrderStatus.CANCELLED,
};
