import mongoose, { Schema } from "mongoose";
import { StockAlertStatus } from "../libs/enums/account.enum";

/** "Email me when it's back": a member waiting for a product (optionally a size / color) */
const stockAlertSchema = new Schema(
  {
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    /** null = any size / any color */
    size: { type: Number, default: null },
    color: { type: String, default: null },
    status: { type: String, enum: StockAlertStatus, default: StockAlertStatus.PENDING },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// One waiting alert per member + product + size + color
stockAlertSchema.index(
  { memberId: 1, productId: 1, size: 1, color: 1 },
  { unique: true, partialFilterExpression: { status: StockAlertStatus.PENDING } }
);
stockAlertSchema.index({ productId: 1, status: 1 });

export default mongoose.model("StockAlert", stockAlertSchema);
