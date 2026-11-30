import { CouponType } from "./enums/coupon.enum";

/**
 * Promo code rules. Pure functions (no DB) so every condition is unit-testable.
 * The server is the only place a discount is calculated; the client only shows it.
 */
export interface CouponTerms {
  code: string;
  type: CouponType;
  value: number;
  isActive: boolean;
  minSubtotal?: number | null;
  /** cap for PERCENT coupons */
  maxDiscount?: number | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  usageLimit?: number | null;
  usedCount?: number;
  perMemberLimit?: number | null;
  /** empty = every collection */
  collections?: string[];
  /** true = items with an "old price" (already on sale) get no extra discount */
  excludeSaleItems?: boolean;
}

export interface CouponLine {
  price: number;
  quantity: number;
  collection: string;
  onSale: boolean;
}

export type CouponCheck =
  | { ok: true; discount: number; freeDelivery: boolean; eligibleSubtotal: number }
  | { ok: false; reason: string };

/** Codes are case-insensitive and stored upper-case: " summer25 " -> "SUMMER25" */
export const normalizeCouponCode = (code: string) => code.trim().toUpperCase();

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Checks a coupon against the order lines (prices from the DB) and how many times this
 * member already used it. Messages are customer-facing.
 */
export function evaluateCoupon(coupon: CouponTerms, lines: CouponLine[], memberUses: number, now = new Date()): CouponCheck {
  if (!coupon.isActive) return { ok: false, reason: "This promo code is no longer active." };
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, reason: "This promo code is not active yet." };
  if (coupon.endsAt && now > coupon.endsAt) return { ok: false, reason: "This promo code has expired." };
  if (coupon.usageLimit != null && (coupon.usedCount || 0) >= coupon.usageLimit) {
    return { ok: false, reason: "This promo code has been fully used." };
  }
  if (coupon.perMemberLimit != null && memberUses >= coupon.perMemberLimit) {
    return { ok: false, reason: "You have already used this promo code." };
  }

  const subtotal = round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
    return { ok: false, reason: `Add $${round(coupon.minSubtotal - subtotal).toFixed(2)} more to use this code (minimum $${coupon.minSubtotal.toFixed(2)}).` };
  }

  const collections = coupon.collections || [];
  const eligible = lines.filter(
    (l) => (!collections.length || collections.includes(l.collection)) && !(coupon.excludeSaleItems && l.onSale)
  );
  const eligibleSubtotal = round(eligible.reduce((sum, l) => sum + l.price * l.quantity, 0));

  if (coupon.type === CouponType.FREE_SHIPPING) {
    if (!eligible.length) return { ok: false, reason: "None of the items in your bag qualify for this code." };
    return { ok: true, discount: 0, freeDelivery: true, eligibleSubtotal };
  }
  if (eligibleSubtotal <= 0) {
    return {
      ok: false,
      reason: coupon.excludeSaleItems
        ? "This code does not apply to items that are already on sale."
        : "None of the items in your bag qualify for this code.",
    };
  }

  let discount =
    coupon.type === CouponType.PERCENT ? (eligibleSubtotal * Math.min(coupon.value, 100)) / 100 : coupon.value;
  if (coupon.type === CouponType.PERCENT && coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = round(Math.min(discount, eligibleSubtotal));
  return { ok: true, discount, freeDelivery: false, eligibleSubtotal };
}

/** Short label for admin lists and emails: "15% off (max $30)", "$10 off", "Free delivery" */
export function describeCoupon(c: Pick<CouponTerms, "type" | "value" | "maxDiscount">): string {
  if (c.type === CouponType.FREE_SHIPPING) return "Free delivery";
  if (c.type === CouponType.FIXED) return `$${c.value.toFixed(2)} off`;
  return `${c.value}% off${c.maxDiscount ? ` (max $${c.maxDiscount.toFixed(2)})` : ""}`;
}
