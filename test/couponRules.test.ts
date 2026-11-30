import { test } from "node:test";
import assert from "node:assert/strict";
import { CouponType } from "../src/libs/enums/coupon.enum";
import { CouponTerms, describeCoupon, evaluateCoupon, normalizeCouponCode } from "../src/libs/couponRules";
import { calculateTotals } from "../src/libs/orderRules";
import { couponCreateSchema } from "../src/validators/coupon.validator";

const base: CouponTerms = { code: "SAVE", type: CouponType.PERCENT, value: 20, isActive: true, perMemberLimit: 1, usedCount: 0 };
const bag = [
  { price: 100, quantity: 1, collection: "RUNNING", onSale: false },
  { price: 50, quantity: 2, collection: "BOOTS", onSale: true },
];
const now = new Date("2026-06-15T12:00:00Z");
const ok = (r: ReturnType<typeof evaluateCoupon>) => {
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return r as Extract<typeof r, { ok: true }>;
};

test("percent off the whole bag, capped by maxDiscount", () => {
  assert.equal(ok(evaluateCoupon(base, bag, 0, now)).discount, 40);
  assert.equal(ok(evaluateCoupon({ ...base, maxDiscount: 25 }, bag, 0, now)).discount, 25);
});

test("fixed amount never exceeds what the eligible items cost", () => {
  assert.equal(ok(evaluateCoupon({ ...base, type: CouponType.FIXED, value: 15 }, bag, 0, now)).discount, 15);
  const onlyRunning = { ...base, type: CouponType.FIXED, value: 500, collections: ["RUNNING"] };
  assert.equal(ok(evaluateCoupon(onlyRunning, bag, 0, now)).discount, 100);
});

test("collections and sale items narrow what is discounted", () => {
  assert.equal(ok(evaluateCoupon({ ...base, collections: ["RUNNING"] }, bag, 0, now)).discount, 20);
  assert.equal(ok(evaluateCoupon({ ...base, excludeSaleItems: true }, bag, 0, now)).discount, 20);
  const r = evaluateCoupon({ ...base, collections: ["BOOTS"], excludeSaleItems: true }, bag, 0, now);
  assert.equal(r.ok, false);
  assert.match((r as any).reason, /already on sale/);
});

test("free delivery coupons give no money off but waive delivery", () => {
  const r = ok(evaluateCoupon({ ...base, type: CouponType.FREE_SHIPPING, value: 0 }, [bag[0]], 0, now));
  assert.equal(r.discount, 0);
  assert.equal(r.freeDelivery, true);
});

test("inactive, not started, expired, used up, already used and too small bags are refused", () => {
  const reason = (c: Partial<CouponTerms>, uses = 0) => {
    const r = evaluateCoupon({ ...base, ...c }, bag, uses, now);
    return r.ok ? "ok" : r.reason;
  };
  assert.match(reason({ isActive: false }), /no longer active/);
  assert.match(reason({ startsAt: new Date("2026-07-01") }), /not active yet/);
  assert.match(reason({ endsAt: new Date("2026-06-01") }), /expired/);
  assert.match(reason({ usageLimit: 5, usedCount: 5 }), /fully used/);
  assert.match(reason({}, 1), /already used/);
  assert.equal(reason({ perMemberLimit: null }, 3), "ok", "no per-customer limit");
  assert.match(reason({ minSubtotal: 250 }), /Add \$50\.00 more/);
});

test("totals: discount first, then free delivery is judged on what is paid for items", () => {
  assert.deepEqual(calculateTotals([{ price: 110, quantity: 1 }]), { subtotal: 110, discount: 0, delivery: 0, total: 110 });
  // $110 - $20 = $90 is below the $100 free-delivery threshold, so delivery is charged
  assert.deepEqual(calculateTotals([{ price: 110, quantity: 1 }], { discount: 20 }), { subtotal: 110, discount: 20, delivery: 5, total: 95 });
  assert.deepEqual(calculateTotals([{ price: 40, quantity: 1 }], { freeDelivery: true }), { subtotal: 40, discount: 0, delivery: 0, total: 40 });
  assert.equal(calculateTotals([{ price: 10, quantity: 1 }], { discount: 99 }).discount, 10, "never more than the items");
});

test("codes are case-insensitive; admin input is validated", () => {
  assert.equal(normalizeCouponCode("  summer25 "), "SUMMER25");
  assert.equal(describeCoupon({ type: CouponType.PERCENT, value: 15, maxDiscount: 30 }), "15% off (max $30.00)");
  const parsed = couponCreateSchema.parse({ code: "welcome-10", type: "PERCENT", value: "10", usageLimit: "", perMemberLimit: "1" });
  assert.equal(parsed.code, "WELCOME-10");
  assert.equal(parsed.usageLimit, null);
  assert.equal(couponCreateSchema.safeParse({ code: "X1", type: "PERCENT", value: 10 }).success, false, "too short");
  assert.equal(couponCreateSchema.safeParse({ code: "BIG", type: "PERCENT", value: 150 }).success, false, "over 100%");
  assert.equal(couponCreateSchema.safeParse({ code: "BAD CODE", type: "FIXED", value: 5 }).success, false, "spaces");
  assert.equal(
    couponCreateSchema.safeParse({ code: "DATES", type: "FIXED", value: 5, startsAt: "2026-02-01", endsAt: "2026-01-01" }).success,
    false
  );
});
