import { test } from "node:test";
import assert from "node:assert/strict";
import { deliveredAt, returnDeadline } from "../src/services/Returns.service";
import { availableStock } from "../src/libs/productVariants";
import { OrderStatus } from "../src/libs/enums/order.enum";
import { returnRequestSchema, stockAlertSchema } from "../src/validators/account.validator";
import { savedAddressSchema } from "../src/validators/member.validator";

const DAY = 24 * 60 * 60 * 1000;

test("return window starts at delivery (latest DELIVERED event), else the last update", () => {
  const delivered = new Date("2026-03-01T10:00:00Z");
  const order = {
    updatedAt: new Date("2026-03-20T00:00:00Z"),
    statusHistory: [
      { status: OrderStatus.SHIPPED, at: new Date("2026-02-27"), actor: "admin" as const },
      { status: OrderStatus.DELIVERED, at: delivered, actor: "member" as const },
    ],
  };
  assert.equal(deliveredAt(order).getTime(), delivered.getTime());
  assert.equal(returnDeadline(order, 30).getTime(), delivered.getTime() + 30 * DAY);
  assert.equal(deliveredAt({ updatedAt: order.updatedAt, statusHistory: [] }).getTime(), order.updatedAt.getTime());
});

test("available stock for an alert: color + size, size only, or the whole product", () => {
  const product = {
    productVariants: [
      { sku: "a", color: "Black", size: 40, stock: 0 },
      { sku: "b", color: "White", size: 40, stock: 2 },
      { sku: "c", color: "White", size: 41, stock: 0 },
    ],
  };
  assert.equal(availableStock(product, 40, "black"), 0);
  assert.equal(availableStock(product, 40, null), 2, "any color in EU 40");
  assert.equal(availableStock(product, null, "White"), 2, "any size in White");
  assert.equal(availableStock(product, 41, "White"), 0);
  assert.equal(availableStock({ productSizeStock: [{ size: 42, count: 0 }], productLeftCount: 5 }, 42), 0);
  assert.equal(availableStock({ productLeftCount: 3 }, null, null), 3);
});

test("account inputs are validated like the rest of the store", () => {
  const addr = { recipient: "Aziz Karimov", phone: "+998 90 123 45 67", city: "Tashkent", address: "Amir Temur 45" };
  assert.equal(savedAddressSchema.safeParse(addr).success, true);
  assert.equal(savedAddressSchema.safeParse({ ...addr, phone: "call me" }).success, false);
  assert.equal(savedAddressSchema.safeParse({ ...addr, address: "x" }).success, false);

  assert.equal(returnRequestSchema.safeParse({ orderId: "64b000000000000000000001", reason: "WRONG_SIZE" }).success, true);
  assert.equal(returnRequestSchema.safeParse({ orderId: "64b000000000000000000001", reason: "BORED" }).success, false);

  assert.deepEqual(stockAlertSchema.parse({ size: "42", color: "" }), { size: 42, color: null });
  assert.deepEqual(stockAlertSchema.parse({}), { size: null, color: null });
});
