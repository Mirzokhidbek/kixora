import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderStatus } from "../src/libs/enums/order.enum";
import {
  ORDER_STATUS_GROUPS,
  REVENUE_STATUSES,
  allowedSourceStatuses,
  calculateTotals,
  canTransition,
  nextAdminStatuses,
  requiresShipment,
  mergeOrderLines,
  mergeOrderLinesBySize,
  pointsForTotal,
} from "../src/libs/orderRules";

const S = OrderStatus;

test("member may cancel an unpaid order and confirm receipt of a shipped one — nothing else", () => {
  // marking an order as paid is NOT a member action (only a confirmed payment or the admin)
  assert.equal(canTransition(S.PENDING_PAYMENT, S.PAID, "member"), false);
  assert.ok(canTransition(S.PENDING_PAYMENT, S.CANCELLED, "member"));
  assert.ok(canTransition(S.SHIPPED, S.DELIVERED, "member"));

  // skipping steps, re-delivering (points farming) or cancelling a paid order is rejected
  assert.equal(canTransition(S.PENDING_PAYMENT, S.DELIVERED, "member"), false);
  assert.equal(canTransition(S.PAID, S.DELIVERED, "member"), false);
  assert.equal(canTransition(S.PROCESSING, S.DELIVERED, "member"), false);
  assert.equal(canTransition(S.DELIVERED, S.DELIVERED, "member"), false);
  assert.equal(canTransition(S.PAID, S.CANCELLED, "member"), false);
  assert.equal(canTransition(S.DELIVERED, S.RETURNED, "member"), false);
  assert.deepEqual(allowedSourceStatuses(S.PENDING_PAYMENT, "member"), []);
});

test("a confirmed payment moves PENDING_PAYMENT → PAID and nothing else", () => {
  assert.ok(canTransition(S.PENDING_PAYMENT, S.PAID, "payment"));
  assert.equal(canTransition(S.PAID, S.PAID, "payment"), false);
  assert.equal(canTransition(S.PENDING_PAYMENT, S.DELIVERED, "payment"), false);
});

test("admin walks the order forward one step at a time", () => {
  assert.deepEqual(nextAdminStatuses(S.PENDING_PAYMENT), [S.PAID, S.CANCELLED]);
  assert.deepEqual(nextAdminStatuses(S.PAID), [S.PROCESSING, S.CANCELLED]);
  assert.deepEqual(nextAdminStatuses(S.PROCESSING), [S.SHIPPED, S.CANCELLED]);
  assert.deepEqual(nextAdminStatuses(S.SHIPPED), [S.DELIVERED, S.CANCELLED]);
  assert.deepEqual(nextAdminStatuses(S.DELIVERED), [S.RETURNED]);
  assert.deepEqual(nextAdminStatuses(S.CANCELLED), []);
  assert.deepEqual(nextAdminStatuses(S.RETURNED), []);
  // no skipping: paid orders must be packed before they ship
  assert.equal(canTransition(S.PAID, S.SHIPPED, "admin"), false);
  assert.equal(canTransition(S.DELIVERED, S.CANCELLED, "admin"), false);
  assert.ok(requiresShipment(S.SHIPPED));
  assert.equal(requiresShipment(S.DELIVERED), false);
});

test("status groups cover every status exactly once; revenue excludes unpaid, cancelled, returned", () => {
  const grouped = [...ORDER_STATUS_GROUPS.pending, ...ORDER_STATUS_GROUPS.active, ...ORDER_STATUS_GROUPS.history];
  assert.deepEqual([...grouped].sort(), Object.values(S).sort());
  assert.equal(new Set(grouped).size, grouped.length);
  for (const s of [S.PENDING_PAYMENT, S.CANCELLED, S.RETURNED]) assert.equal(REVENUE_STATUSES.includes(s), false);
});

test("totals use given prices, add delivery below $100, and round to cents", () => {
  assert.deepEqual(calculateTotals([{ price: 19.99, quantity: 3 }]), {
    subtotal: 59.97,
    discount: 0,
    delivery: 5,
    total: 64.97,
  });
  assert.deepEqual(calculateTotals([{ price: 50, quantity: 2 }]), {
    subtotal: 100,
    discount: 0,
    delivery: 0,
    total: 100,
  });
});

test("loyalty points: 1 point per $10", () => {
  assert.equal(pointsForTotal(64.97), 6);
  assert.equal(pointsForTotal(4), 0);
});

test("duplicate product lines are merged before stock checks", () => {
  assert.deepEqual(
    mergeOrderLines([
      { productId: "a", itemQuantity: 1 },
      { productId: "b", itemQuantity: 2 },
      { productId: "a", itemQuantity: 3 },
    ]),
    [
      { productId: "a", itemQuantity: 4 },
      { productId: "b", itemQuantity: 2 },
    ]
  );
});

test("order lines keep different sizes of one model apart", () => {
  assert.deepEqual(
    mergeOrderLinesBySize([
      { productId: "a", itemQuantity: 1, itemSize: 42 },
      { productId: "a", itemQuantity: 2, itemSize: 43 },
      { productId: "a", itemQuantity: 1, itemSize: 42 },
    ]),
    [
      { productId: "a", itemSize: 42, itemQuantity: 2 },
      { productId: "a", itemSize: 43, itemQuantity: 2 },
    ]
  );
});
