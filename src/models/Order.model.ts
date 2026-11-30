import mongoose, { Schema } from "mongoose";
import { OrderStatus } from "../libs/enums/order.enum";

const orderSchema = new Schema(
  {
    orderTotal: {
      type: Number,
      required: true,
    },

    orderDelivery: {
      type: Number,
      required: true,
    },

    /** Items before the promo discount, the discount and the code used (orderTotal is what is paid) */
    orderSubtotal: { type: Number },
    orderDiscount: { type: Number, default: 0 },
    couponCode: { type: String, default: null },

    orderStatus: {
      type: String,
      enum: OrderStatus,
      default: OrderStatus.PENDING_PAYMENT,
    },

    /** Every status change, oldest first (shown to the customer as a timeline) */
    statusHistory: {
      type: [
        {
          _id: false,
          status: { type: String, enum: OrderStatus, required: true },
          at: { type: Date, default: Date.now },
          actor: { type: String, enum: ["member", "admin", "payment", "system"], default: "system" },
          note: { type: String, default: "" },
        },
      ],
      default: () => [{ status: OrderStatus.PENDING_PAYMENT, actor: "member" }],
    },

    /** Courier details, filled when the order is shipped */
    shipment: {
      carrier: { type: String, default: "" },
      trackingNumber: { type: String, default: "" },
      trackingUrl: { type: String, default: "" },
      shippedAt: { type: Date },
    },

    memberId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Member",
    },
    /** Shipping details captured at checkout (snapshot, independent of later profile edits) */
    orderRecipient: { type: String, default: "" },
    orderPhone: { type: String, default: "" },
    orderAddress: { type: String, default: "" },
    orderNote: { type: String, default: "" },
  },
  { timestamps: true }
);

/** High-Performance MongoDB Database Indexes **/
orderSchema.index({ memberId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export default mongoose.model("Order", orderSchema);
