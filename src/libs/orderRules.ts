import { OrderStatus } from "./enums/order.enum";

/**
 * Pure order business rules, kept free of DB access so they are unit-testable.
 */

export const FREE_DELIVERY_THRESHOLD = 100;
export const DELIVERY_FEE = 5;
export const POINTS_PER_DOLLARS = 10; // 1 loyalty point per $10 spent

export type OrderActor = "member" | "admin" | "payment";

const S = OrderStatus;

/**
 * Status changes a customer may make on their own order.
 * A customer can NOT mark an order as paid: PENDING_PAYMENT → PAID only happens
 * through a confirmed payment ("payment" actor) or the admin.
 */
const MEMBER_TRANSITIONS: Record<string, OrderStatus[]> = {
  [S.PENDING_PAYMENT]: [S.CANCELLED], // cancel before paying
  [S.SHIPPED]: [S.DELIVERED], // confirm receipt
};

/** A confirmed payment moves an unpaid order to PAID */
const PAYMENT_TRANSITIONS: Record<string, OrderStatus[]> = {
  [S.PENDING_PAYMENT]: [S.PAID],
};

/**
 * Status changes the store admin may make. PENDING_PAYMENT → PAID records a manual payment;
 * SHIPPED needs courier details; RETURNED is only possible after delivery.
 */
const ADMIN_TRANSITIONS: Record<string, OrderStatus[]> = {
  [S.PENDING_PAYMENT]: [S.PAID, S.CANCELLED],
  [S.PAID]: [S.PROCESSING, S.CANCELLED],
  [S.PROCESSING]: [S.SHIPPED, S.CANCELLED],
  [S.SHIPPED]: [S.DELIVERED, S.CANCELLED],
  [S.DELIVERED]: [S.RETURNED],
};

const TABLES: Record<OrderActor, Record<string, OrderStatus[]>> = {
  member: MEMBER_TRANSITIONS,
  admin: ADMIN_TRANSITIONS,
  payment: PAYMENT_TRANSITIONS,
};

/** Customer-facing groups (orders page tabs, AI assistant order lookups) */
export const ORDER_STATUS_GROUPS = {
  pending: [S.PENDING_PAYMENT],
  active: [S.PAID, S.PROCESSING, S.SHIPPED],
  history: [S.DELIVERED, S.CANCELLED, S.RETURNED],
} as const;

/** Orders whose payment counts as revenue (paid and not cancelled/returned) */
export const REVENUE_STATUSES: OrderStatus[] = [S.PAID, S.PROCESSING, S.SHIPPED, S.DELIVERED];

/** Moving to SHIPPED requires the courier and tracking number */
export const requiresShipment = (to: OrderStatus) => to === S.SHIPPED;

/** Statuses the admin can move an order to from its current status */
export function nextAdminStatuses(from: OrderStatus): OrderStatus[] {
  return ADMIN_TRANSITIONS[from] || [];
}

/** Returns the statuses an order may be moved FROM to reach `to` */
export function allowedSourceStatuses(to: OrderStatus, actor: OrderActor): OrderStatus[] {
  const table = TABLES[actor];
  return Object.keys(table).filter((from) => table[from].includes(to)) as OrderStatus[];
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: OrderActor): boolean {
  return allowedSourceStatuses(to, actor).includes(from);
}

const roundMoney = (n: number) => Math.round(n * 100) / 100;

/**
 * Computes order totals from SERVER-side product prices. A promo discount is taken off the
 * items first; free delivery is judged on what the customer pays for the items.
 */
export function calculateTotals(
  items: { price: number; quantity: number }[],
  promo: { discount?: number; freeDelivery?: boolean } = {}
) {
  const subtotal = roundMoney(items.reduce((acc, i) => acc + i.price * i.quantity, 0));
  const discount = roundMoney(Math.min(Math.max(promo.discount || 0, 0), subtotal));
  const itemsTotal = roundMoney(subtotal - discount);
  const delivery = promo.freeDelivery || itemsTotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  return { subtotal, discount, delivery, total: roundMoney(itemsTotal + delivery) };
}

export function pointsForTotal(total: number): number {
  return Math.round(total / POINTS_PER_DOLLARS);
}

/** Total quantity per product, so stock is checked and reserved once per product */
export function mergeOrderLines<T extends { productId: string; itemQuantity: number }>(lines: T[]) {
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.productId, (merged.get(l.productId) || 0) + l.itemQuantity);
  return [...merged.entries()].map(([productId, itemQuantity]) => ({ productId, itemQuantity }));
}

/**
 * Order lines merged per (product, size, color): two sizes or colors of one model stay
 * separate lines. Colors are compared case-insensitively.
 */
export function mergeOrderLinesBySize<
  T extends { productId: string; itemQuantity: number; itemSize?: number; itemColor?: string }
>(lines: T[]) {
  const merged = new Map<string, { productId: string; itemQuantity: number; itemSize?: number; itemColor?: string }>();
  for (const l of lines) {
    const key = `${l.productId}:${l.itemSize ?? ""}:${(l.itemColor ?? "").trim().toLowerCase()}`;
    const prev = merged.get(key);
    const itemColor = prev?.itemColor ?? l.itemColor;
    merged.set(key, {
      productId: l.productId,
      itemSize: l.itemSize,
      ...(itemColor !== undefined ? { itemColor } : {}),
      itemQuantity: (prev?.itemQuantity || 0) + l.itemQuantity,
    });
  }
  return [...merged.values()];
}
