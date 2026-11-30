import mongoose, { Schema } from "mongoose";
import { CouponRedemptionStatus } from "../libs/enums/coupon.enum";

/** One use of a promo code by one order (used for per-customer limits and reporting) */
const couponRedemptionSchema = new Schema(
  {
    couponId: { type: Schema.Types.ObjectId, ref: "Coupon", required: true },
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    discount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: CouponRedemptionStatus, default: CouponRedemptionStatus.ACTIVE },
  },
  { timestamps: true }
);

couponRedemptionSchema.index({ couponId: 1, memberId: 1, status: 1 });

export default mongoose.model("CouponRedemption", couponRedemptionSchema);
