export enum CouponType {
  /** value = percent off the eligible items (optionally capped by maxDiscount) */
  PERCENT = "PERCENT",
  /** value = dollars off the eligible items (never more than they cost) */
  FIXED = "FIXED",
  /** delivery fee is waived; value is ignored */
  FREE_SHIPPING = "FREE_SHIPPING",
}

export enum CouponRedemptionStatus {
  ACTIVE = "ACTIVE",
  /** the order was cancelled, so the use was given back */
  RELEASED = "RELEASED",
}
