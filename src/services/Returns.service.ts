import { Types } from "mongoose";
import ReturnRequestModel from "../models/ReturnRequest.model";
import OrderModel from "../models/Order.model";
import { OrderStatus } from "../libs/enums/order.enum";
import { RETURN_REASON_LABELS, ReturnReason, ReturnStatus } from "../libs/enums/account.enum";
import { STORE_RULES } from "../config/storeRules";
import { Order } from "../libs/types/order";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { env, shapeIntoMongooseObjectId } from "../libs/config";
import { isDuplicateKeyError } from "../libs/mongo";
import OrderService from "./Order.service";
import { notificationService, orderNumber } from "./Notification.service";

export interface ReturnRequestDoc {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  memberId: Types.ObjectId;
  reason: ReturnReason;
  note: string;
  status: ReturnStatus;
  adminNote: string;
  createdAt: Date;
  updatedAt: Date;
}

/** When the order was delivered (from its history; older orders fall back to their last update) */
export function deliveredAt(order: Pick<Order, "statusHistory" | "updatedAt">): Date {
  const event = [...(order.statusHistory || [])].reverse().find((e) => e.status === OrderStatus.DELIVERED);
  return new Date(event?.at || order.updatedAt);
}

/** Last moment a return can be requested */
export function returnDeadline(order: Pick<Order, "statusHistory" | "updatedAt">, days = STORE_RULES.returnDays): Date {
  return new Date(deliveredAt(order).getTime() + days * 24 * 60 * 60 * 1000);
}

const ordersLink = () => `${env.appUrl}/orders?tab=finish`;

/**
 * Return requests: the customer asks (delivered orders, within the return window), the store
 * approves or rejects, and completing an approved request marks the order RETURNED (which
 * restores stock, marks the payment refunded and takes back loyalty points).
 */
class ReturnsService {
  private readonly returnModel = ReturnRequestModel;
  private readonly orderModel = OrderModel;
  private readonly orderService = new OrderService();

  public async request(memberId: string, input: { orderId: string; reason: ReturnReason; note?: string }) {
    const order = await this.orderModel
      .findOne({ _id: shapeIntoMongooseObjectId(input.orderId), memberId: shapeIntoMongooseObjectId(memberId) })
      .lean<Order>()
      .exec();
    if (!order) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    if (order.orderStatus !== OrderStatus.DELIVERED) {
      throw new Errors(HTTPCode.BAD_REQUEST, "Only delivered orders can be returned.");
    }
    if (Date.now() > returnDeadline(order).getTime()) {
      throw new Errors(HTTPCode.BAD_REQUEST, `The ${STORE_RULES.returnDays}-day return window for this order has closed.`);
    }
    try {
      const created = await this.returnModel.create({
        orderId: order._id,
        memberId: order.memberId,
        reason: input.reason,
        note: input.note || "",
      });
      void notificationService.emailMember(
        order.memberId,
        `Return request received · ${orderNumber(order)}`,
        `We received your return request for order ${orderNumber(order)} (${RETURN_REASON_LABELS[input.reason]}).\nWe will reply within 1-2 business days.\n\nTrack it: ${ordersLink()}`
      );
      return created.toObject() as unknown as ReturnRequestDoc;
    } catch (err: unknown) {
      if (isDuplicateKeyError(err)) throw new Errors(HTTPCode.BAD_REQUEST, "A return was already requested for this order.");
      throw err;
    }
  }

  // ---------- Admin ----------
  public async listForAdmin(status?: ReturnStatus) {
    const match = status ? { status } : {};
    const [requests, counts] = await Promise.all([
      this.returnModel
        .aggregate([
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $limit: 200 },
          { $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "order" } },
          { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: "members",
              localField: "memberId",
              foreignField: "_id",
              as: "member",
              pipeline: [{ $project: { memberNick: 1, memberEmail: 1, memberPhone: 1 } }],
            },
          },
          { $unwind: { path: "$member", preserveNullAndEmptyArrays: true } },
        ])
        .exec(),
      this.returnModel.aggregate<{ _id: ReturnStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).exec(),
    ]);
    const statusCounts = Object.fromEntries(Object.values(ReturnStatus).map((s) => [s, counts.find((c) => c._id === s)?.n || 0]));
    return { requests, statusCounts };
  }

  /** Approve or reject a waiting request (exactly once) */
  public async decide(id: string, decision: ReturnStatus.APPROVED | ReturnStatus.REJECTED, adminNote = "") {
    const updated = await this.returnModel
      .findOneAndUpdate(
        { _id: shapeIntoMongooseObjectId(id), status: ReturnStatus.REQUESTED },
        { $set: { status: decision, adminNote } },
        { new: true }
      )
      .lean<ReturnRequestDoc>()
      .exec();
    if (!updated) throw new Errors(HTTPCode.BAD_REQUEST, "This return request was already handled.");
    const order = { _id: updated.orderId };
    const approved = decision === ReturnStatus.APPROVED;
    void notificationService.emailMember(
      updated.memberId,
      `Return ${approved ? "approved" : "declined"} · ${orderNumber(order)}`,
      approved
        ? `Your return for order ${orderNumber(order)} is approved. Please send the pair back unworn, in its original box.${adminNote ? `\n\n${adminNote}` : ""}\n\nWe refund you as soon as it arrives.`
        : `We could not accept the return for order ${orderNumber(order)}.${adminNote ? `\n\nReason: ${adminNote}` : ""}\n\nQuestions? Reply via the Help page.`
    );
    return updated;
  }

  /** The pair came back: the order becomes RETURNED (stock, refund, points) and the request COMPLETED */
  public async complete(id: string) {
    const request = await this.returnModel
      .findOneAndUpdate(
        { _id: shapeIntoMongooseObjectId(id), status: ReturnStatus.APPROVED },
        { $set: { status: ReturnStatus.COMPLETED } },
        { new: true }
      )
      .lean<ReturnRequestDoc>()
      .exec();
    if (!request) throw new Errors(HTTPCode.BAD_REQUEST, "Only approved returns can be completed.");
    try {
      const existingOrder = await this.orderModel
        .findById(request.orderId)
        .select("orderStatus")
        .lean<{ orderStatus?: OrderStatus }>()
        .exec();
      if (existingOrder?.orderStatus !== OrderStatus.RETURNED) {
        // also emails the customer ("Your return is complete")
        await this.orderService.updateOrderByAdmin({ orderId: String(request.orderId), orderStatus: OrderStatus.RETURNED });
      }
    } catch (err) {
      await this.returnModel.updateOne({ _id: request._id }, { $set: { status: ReturnStatus.APPROVED } }).exec();
      throw err;
    }
    return request;
  }
}

export const returnsService = new ReturnsService();
export default ReturnsService;
