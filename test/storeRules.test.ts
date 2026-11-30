import { test } from "node:test";
import assert from "node:assert/strict";
import { STORE_RULES } from "../src/config/storeRules";
import { ProductCollection } from "../src/libs/enums/product.enum";
import { OrderStatus } from "../src/libs/enums/order.enum";
import {
  signupSchema,
  loginSchema,
  productInquirySchema,
  orderCreateSchema,
  aiChatSchema,
  aiConfirmSchema,
  parse,
} from "../src/libs/validation";
import { validateBody } from "../src/middlewares/validate";

test("STORE_RULES provides authoritative and consistent store constants", () => {
  assert.equal(STORE_RULES.currency, "USD");
  assert.equal(STORE_RULES.freeDeliveryThreshold, 100);
  assert.equal(STORE_RULES.deliveryFee, 5);
  assert.equal(STORE_RULES.pointsPerDollar, 10);
  assert.equal(STORE_RULES.returnDays, 30);
  assert.deepEqual(STORE_RULES.euSizes, [38, 39, 40, 41, 42, 43, 44, 45]);
  assert.deepEqual(STORE_RULES.cancellableByMemberStatuses, [OrderStatus.PENDING_PAYMENT]);

  // Ensure all collections are accounted for
  for (const col of Object.values(ProductCollection)) {
    assert.ok(STORE_RULES.collections.includes(col));
  }

  // Ensure all order statuses are accounted for
  for (const st of Object.values(OrderStatus)) {
    assert.ok(STORE_RULES.orderStatuses.includes(st));
  }
});

test("Validation barrel export exposes all domain schemas cleanly", () => {
  assert.ok(signupSchema);
  assert.ok(loginSchema);
  assert.ok(productInquirySchema);
  assert.ok(orderCreateSchema);
  assert.ok(aiChatSchema);
  assert.ok(aiConfirmSchema);
  assert.ok(typeof parse === "function");
});

test("validateBody middleware passes valid input and intercepts invalid input", () => {
  const middleware = validateBody(aiChatSchema);

  // Valid body
  let nextCalled = false;
  let nextError: any = null;
  const mockReqValid: any = {
    body: { message: "Hello", sessionId: "sess_123" },
  };
  const mockRes: any = {};
  middleware(mockReqValid, mockRes, (err?: any) => {
    nextCalled = true;
    nextError = err;
  });

  assert.ok(nextCalled);
  assert.equal(nextError, undefined);
  assert.equal(mockReqValid.body.message, "Hello");
  assert.equal(mockReqValid.body.sessionId, "sess_123");
  assert.deepEqual(mockReqValid.body.cartSnapshot, []);

  // Invalid body (missing message)
  let nextInvalidCalled = false;
  let nextInvalidError: any = null;
  const mockReqInvalid: any = { body: {} };
  middleware(mockReqInvalid, mockRes, (err?: any) => {
    nextInvalidCalled = true;
    nextInvalidError = err;
  });

  assert.ok(nextInvalidCalled);
  assert.ok(nextInvalidError);
  assert.equal(nextInvalidError.code, 400);
});
