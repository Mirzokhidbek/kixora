import mongoose, { Schema } from "mongoose";
import { CouponType } from "../libs/enums/coupon.enum";

/** Promo code (rules in libs/couponRules.ts) */
const couponSchema = new Schema(
  {
    /** Upper-case, unique */
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, default: "" },
    type: { type: String, enum: CouponType, required: true },
    value: { type: Number, required: true, min: 0 },
    minSubtotal: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: null, min: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    /** null = unlimited */
    usageLimit: { type: Number, default: null, min: 1 },
    /** Successful (not cancelled) orders that used the code; changed atomically */
    usedCount: { type: Number, default: 0, min: 0 },
    perMemberLimit: { type: Number, default: 1, min: 1 },
    collections: { type: [String], default: [] },
    excludeSaleItems: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

couponSchema.index({ isActive: 1, createdAt: -1 });

export default mongoose.model("Coupon", couponSchema);
