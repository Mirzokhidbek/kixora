import { OrderStatus } from "./enums/common.enum";
import type { Order } from "./types/order";

/** Orders page tabs (same grouping as ORDER_STATUS_GROUPS in the backend's orderRules.ts) */
export const ORDER_STATUS_GROUPS = {
  pending: [OrderStatus.PENDING_PAYMENT],
  active: [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED],
  history: [OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.RETURNED],
} as const;
export type OrderGroup = keyof typeof ORDER_STATUS_GROUPS;

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; group: OrderGroup; bg: string; color: string }> = {
  [OrderStatus.PENDING_PAYMENT]: { label: "Awaiting payment", group: "pending", bg: "#FEF3C7", color: "#92400E" },
  [OrderStatus.PAID]: { label: "Paid", group: "active", bg: "#E0F2FE", color: "#075985" },
  [OrderStatus.PROCESSING]: { label: "Being packed", group: "active", bg: "#EDE9FE", color: "#5B21B6" },
  [OrderStatus.SHIPPED]: { label: "On the way", group: "active", bg: "#E0E7FF", color: "#3730A3" },
  [OrderStatus.DELIVERED]: { label: "Delivered", group: "history", bg: "#DCFCE7", color: "#166534" },
  [OrderStatus.CANCELLED]: { label: "Cancelled", group: "history", bg: "#FEE2E2", color: "#991B1B" },
  [OrderStatus.RETURNED]: { label: "Returned", group: "history", bg: "#F1F5F9", color: "#475569" },
};

export function orderStatusMeta(status: string) {
  return (
    ORDER_STATUS_META[status as OrderStatus] || { label: status, group: "history" as OrderGroup, bg: "#F3F4F6", color: "#374151" }
  );
}

/** Customer-facing order number, same as in emails and the admin panel */
export const orderNumber = (order: Pick<Order, "_id">) => `#KX-${String(order._id).slice(-6).toUpperCase()}`;

/** When the order reached a status, from its history (undefined if it never did) */
export function statusReachedAt(order: Order, status: OrderStatus): string | undefined {
  return order.statusHistory?.find((e) => e.status === status)?.at;
}
