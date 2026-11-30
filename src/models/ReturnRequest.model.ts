import mongoose, { Schema } from "mongoose";
import { ReturnReason, ReturnStatus } from "../libs/enums/account.enum";

/** A customer's request to return a delivered order (one per order) */
const returnRequestSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    reason: { type: String, enum: ReturnReason, required: true },
    note: { type: String, default: "" },
    status: { type: String, enum: ReturnStatus, default: ReturnStatus.REQUESTED },
    /** Shown to the customer (e.g. why it was rejected, or where to send the pair) */
    adminNote: { type: String, default: "" },
  },
  { timestamps: true }
);

returnRequestSchema.index({ status: 1, createdAt: -1 });
returnRequestSchema.index({ memberId: 1, createdAt: -1 });

export default mongoose.model("ReturnRequest", returnRequestSchema);
