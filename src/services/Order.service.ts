import crypto from "crypto";
import { z } from "zod";
import { env, shapeIntoMongooseObjectId } from "../libs/config";
import { CouponLine, describeCoupon } from "../libs/couponRules";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { OrderStatus } from "../libs/enums/order.enum";
import { PaymentMethod, PaymentStatus } from "../libs/enums/payment.enum";
import { ProductStatus } from "../libs/enums/product.enum";
import { logger } from "../libs/logger";
import { isDuplicateKeyError } from "../libs/mongo";
import {
  OrderActor,
  ORDER_STATUS_GROUPS,
  REVENUE_STATUSES,
  allowedSourceStatuses,
  calculateTotals,
  mergeOrderLines,
  pointsForTotal,
  requiresShipment,
} from "../libs/orderRules";
import { AuthPayload } from "../libs/types/member";
import { Order, OrderDashboardMetrics, OrderItem } from "../libs/types/order";
import { Product } from "../libs/types/product";
import {
  adminOrderUpdateSchema,
  couponPreviewSchema,
  orderCreateSchema,
  orderInquirySchema,
  orderUpdateSchema,
} from "../libs/validation";
import MemberModel from "../models/Member.model";
import OrderItemModel from "../models/OrderItem.model";
import OrderModel from "../models/Order.model";
import PaymentModel from "../models/Payment.model";
import ProductModel from "../models/Product.model";
import { orderDetailLookupStages } from "../repositories/Order.repository";
import { couponService } from "./Coupon.service";
import { notificationService } from "./Notification.service";
import {
  resolveAndMergeOrderLines,
  reserveOrderStock,
  restoreOrderStock,
  type StockLine,
} from "./OrderInventory.service";

type OrderCreate = z.infer<typeof orderCreateSchema>;
type OrderInquiry = z.infer<typeof orderInquirySchema>;
type OrderUpdate = z.infer<typeof orderUpdateSchema>;
type AdminOrderUpdate = z.infer<typeof adminOrderUpdateSchema>;
type CouponPreview = z.infer<typeof couponPreviewSchema>;
type TransitionExtras = { shipment?: AdminOrderUpdate["shipment"]; note?: string };

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function couponLinesFor(
  lines: { productId: string; itemQuantity: number }[],
  productById: Map<string, Product>
): CouponLine[] {
  return lines.map((l) => {
    const p = productById.get(l.productId)!;
    return {
      price: p.productPrice,
      quantity: l.itemQuantity,
      collection: p.productCollection,
      onSale: Boolean(p.productCompareAtPrice && p.productCompareAtPrice > p.productPrice),
    };
  });
}

class OrderService {
  private readonly orderModel = OrderModel;
  private readonly orderItemModel = OrderItemModel;
  private readonly memberModel = MemberModel;
  private readonly productModel = ProductModel;
  private readonly paymentModel = PaymentModel;

  private async loadBuyableProductMap(productIds: string[]): Promise<Map<string, Product>> {
    const uniqueIds = [...new Set(productIds)];
    const products = await this.productModel
      .find({
        _id: { $in: uniqueIds.map((id) => shapeIntoMongooseObjectId(id)) },
        productStatus: ProductStatus.PROCESS,
      })
      .lean<Product[]>()
      .exec();
    const map = new Map(products.map((p) => [String(p._id), p]));
    if (map.size !== uniqueIds.length) {
      throw new Errors(HTTPCode.BAD_REQUEST, Message.OUT_OF_STOCK);
    }
    return map;
  }

  /**
   * SPA: Create order.
   * Prices come from the DB and stock is reserved via atomic conditional decrements.
   * Any failure compensates completed stock/coupon/order writes cleanly.
   */
  public async createOrder(member: AuthPayload, input: OrderCreate): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const lines = mergeOrderLines(input.items);
    const productById = await this.loadBuyableProductMap(lines.map((l) => l.productId));
    const itemLines = resolveAndMergeOrderLines(input.items, productById);

    const promo = input.couponCode
      ? await couponService.check(input.couponCode, member._id, couponLinesFor(itemLines, productById))
      : null;

    const reserved: StockLine[] = [];
    let orderId: unknown = null;
    let couponReserved = false;
    try {
      for (const line of itemLines) {
        const ok = await reserveOrderStock(line);
        if (!ok) throw new Errors(HTTPCode.BAD_REQUEST, Message.OUT_OF_STOCK);
        reserved.push({
          productId: line.productId,
          itemQuantity: line.itemQuantity,
          itemSize: line.mode === "total" ? undefined : line.itemSize,
          itemColor: line.mode === "variant" ? line.itemColor : undefined,
        });
      }

      if (promo) {
        couponReserved = await couponService.reserveUse(promo.coupon._id);
        if (!couponReserved) throw new Errors(HTTPCode.BAD_REQUEST, "This promo code has been fully used.");
      }

      const totals = calculateTotals(
        lines.map((l) => ({ price: productById.get(l.productId)!.productPrice, quantity: l.itemQuantity })),
        { discount: promo?.discount, freeDelivery: promo?.freeDelivery }
      );

      const newOrder = await this.orderModel.create({
        orderTotal: totals.total,
        orderDelivery: totals.delivery,
        orderSubtotal: totals.subtotal,
        orderDiscount: totals.discount,
        couponCode: promo ? promo.coupon.code : null,
        memberId,
        orderRecipient: input.shipping.recipient,
        orderPhone: input.shipping.phone,
        orderAddress: input.shipping.address,
        orderNote: input.shipping.note || "",
      });
      orderId = newOrder._id;

      await this.orderItemModel.insertMany(
        itemLines.map((l) => ({
          itemQuantity: l.itemQuantity,
          itemSize: l.itemSize,
          itemColor: l.itemSku ? l.itemColor : undefined,
          itemSku: l.itemSku,
          itemPrice: productById.get(l.productId)!.productPrice,
          orderId: newOrder._id,
          productId: shapeIntoMongooseObjectId(l.productId),
        }))
      );

      if (promo) {
        await couponService.recordRedemption(
          promo.coupon._id,
          memberId,
          newOrder._id,
          totals.discount,
          promo.coupon.perMemberLimit
        );
      }

      const created = newOrder.toObject() as Order;
      void notificationService.orderStatusChanged(created);
      return created;
    } catch (err) {
      await restoreOrderStock(reserved);
      if (couponReserved && promo) await couponService.unreserveUse(promo.coupon._id);
      if (orderId) {
        await this.orderItemModel.deleteMany({ orderId }).exec().catch(() => undefined);
        await this.orderModel.deleteOne({ _id: orderId }).exec().catch(() => undefined);
      }
      throw err;
    }
  }

  /**
   * SPA: Checks a promo code against the bag and returns simulated totals.
   * Rejects unavailable/paused items consistently with createOrder().
   */
  public async previewCoupon(member: AuthPayload, input: CouponPreview) {
    const productById = await this.loadBuyableProductMap(input.items.map((i) => i.productId));
    const itemLines = resolveAndMergeOrderLines(input.items, productById);
    const promo = await couponService.check(input.code, member._id, couponLinesFor(itemLines, productById));
    const totals = calculateTotals(
      itemLines.map((l) => ({ price: productById.get(l.productId)!.productPrice, quantity: l.itemQuantity })),
      { discount: promo.discount, freeDelivery: promo.freeDelivery }
    );
    return {
      code: promo.coupon.code,
      description: promo.coupon.description || describeCoupon(promo.coupon),
      freeDelivery: promo.freeDelivery,
      ...totals,
    };
  }

  /** SPA: Get Authenticated User's Orders **/
  public async getMyOrders(member: AuthPayload, inquiry: OrderInquiry): Promise<Order[]> {
    return this.orderModel
      .aggregate<Order>([
        { $match: { memberId: shapeIntoMongooseObjectId(member._id), orderStatus: { $in: inquiry.orderStatus } } },
        { $sort: { updatedAt: -1 } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        ...orderDetailLookupStages(),
      ])
      .exec();
  }

  /** SPA: Customer status change (cancel unpaid / confirm delivery receipt) **/
  public async updateOrder(member: AuthPayload, input: OrderUpdate): Promise<Order> {
    return this.transitionOrder(input.orderId, input.orderStatus, "member", member._id);
  }

  /** BSSR: Admin status change **/
  public async updateOrderByAdmin(input: AdminOrderUpdate): Promise<Order> {
    if (input.orderStatus === OrderStatus.PAID) {
      return this.markPaid(input.orderId, PaymentMethod.MANUAL, "admin", undefined, undefined, input.note);
    }
    if (requiresShipment(input.orderStatus) && !input.shipment) {
      throw new Errors(HTTPCode.BAD_REQUEST, Message.SHIPMENT_REQUIRED);
    }
    return this.transitionOrder(input.orderId, input.orderStatus, "admin", undefined, {
      shipment: input.shipment,
      note: input.note,
    });
  }

  /**
   * Confirms payment for an unpaid order once, with compensation if the ledger insert fails
   * for any non-duplicate reason so the order is never stranded in PAID without a Payment row.
   */
  public async markPaid(
    orderIdRaw: string,
    method: PaymentMethod,
    confirmedBy: "provider" | "admin",
    memberIdRaw?: string,
    providerTxnId?: string,
    note?: string
  ): Promise<Order> {
    const order = await this.transitionOrder(
      orderIdRaw,
      OrderStatus.PAID,
      memberIdRaw ? "payment" : "admin",
      memberIdRaw,
      { note }
    );
    try {
      await this.paymentModel.create({
        orderId: order._id,
        memberId: order.memberId,
        amount: order.orderTotal,
        paymentMethod: method,
        paymentStatus: PaymentStatus.PAID,
        providerTxnId: providerTxnId || `${method.toLowerCase()}_${crypto.randomBytes(8).toString("hex")}`,
        confirmedBy,
      });
    } catch (err) {
      if (!isDuplicateKeyError(err)) {
        await this.orderModel
          .updateOne(
            { _id: order._id, orderStatus: OrderStatus.PAID },
            {
              $set: { orderStatus: OrderStatus.PENDING_PAYMENT },
              $push: { statusHistory: { status: OrderStatus.PENDING_PAYMENT, at: new Date(), actor: "system", note: "Payment ledger rollback" } },
            }
          )
          .exec()
          .catch((revertErr) => logger.error("Failed to rollback PAID order", { orderId: String(order._id), err: revertErr }));
        throw err;
      }
    }
    return order;
  }

  private async transitionOrder(
    orderIdRaw: string,
    to: OrderStatus,
    actor: OrderActor,
    memberIdRaw?: string,
    extras: TransitionExtras = {}
  ): Promise<Order> {
    const from = allowedSourceStatuses(to, actor);
    if (from.length === 0) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);

    const filter: Record<string, unknown> = {
      _id: shapeIntoMongooseObjectId(orderIdRaw),
      orderStatus: { $in: from },
    };
    if (memberIdRaw) filter.memberId = shapeIntoMongooseObjectId(memberIdRaw);

    const set: Record<string, unknown> = { orderStatus: to };
    if (to === OrderStatus.SHIPPED && extras.shipment) {
      set.shipment = { ...extras.shipment, trackingUrl: extras.shipment.trackingUrl || "", shippedAt: new Date() };
    }
    const event = { status: to, at: new Date(), actor, note: extras.note || "" };

    const result = await this.orderModel
      .findOneAndUpdate(filter, { $set: set, $push: { statusHistory: event } }, { new: true })
      .lean<Order>()
      .exec();
    if (!result) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);

    if (to === OrderStatus.DELIVERED) {
      await this.memberModel
        .updateOne({ _id: result.memberId }, { $inc: { memberPoints: pointsForTotal(result.orderTotal) } })
        .exec();
    } else if (to === OrderStatus.CANCELLED || to === OrderStatus.RETURNED) {
      if (to === OrderStatus.CANCELLED) await couponService.releaseForOrder(result._id);
      const items = await this.orderItemModel.find({ orderId: result._id }).lean<OrderItem[]>().exec();
      await restoreOrderStock(
        items.map((i) => ({ productId: i.productId, itemQuantity: i.itemQuantity, itemSize: i.itemSize, itemColor: i.itemColor }))
      );
      await this.paymentModel
        .updateOne(
          { orderId: result._id, paymentStatus: PaymentStatus.PAID },
          { $set: { paymentStatus: PaymentStatus.REFUNDED, refundedAt: new Date() } }
        )
        .exec();
      if (to === OrderStatus.RETURNED) {
        const points = pointsForTotal(result.orderTotal);
        await this.memberModel
          .updateOne({ _id: result.memberId }, [
            { $set: { memberPoints: { $max: [0, { $subtract: [{ $ifNull: ["$memberPoints", 0] }, points] }] } } },
          ])
          .exec();
      }
    }

    void notificationService.orderStatusChanged(result);
    return result;
  }

  /** BSSR: Paginated orders with customer, payment & product details **/
  public async getAllOrdersByAdmin(page: number, limit: number): Promise<{ orders: Order[]; total: number }> {
    const [orders, total] = await Promise.all([
      this.orderModel
        .aggregate<Order>([
          { $sort: { createdAt: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $lookup: {
              from: "members",
              localField: "memberId",
              foreignField: "_id",
              as: "memberData",
              pipeline: [{ $project: { memberNick: 1, memberPhone: 1, memberEmail: 1, memberImage: 1, memberAddress: 1 } }],
            },
          },
          { $unwind: { path: "$memberData", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: "payments",
              localField: "_id",
              foreignField: "orderId",
              as: "paymentData",
              pipeline: [{ $project: { _id: 0, paymentMethod: 1, paymentStatus: 1, amount: 1, paidAt: 1 } }],
            },
          },
          { $unwind: { path: "$paymentData", preserveNullAndEmptyArrays: true } },
          ...orderDetailLookupStages({ _id: 1, status: 1, reason: 1 }),
        ])
        .exec(),
      this.orderModel.countDocuments().exec(),
    ]);
    return { orders, total };
  }

  /** BSSR: Dashboard metrics computed inside MongoDB **/
  public async getAdminDashboardMetrics(): Promise<OrderDashboardMetrics> {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [statusAgg, monthlyAgg] = await Promise.all([
      this.orderModel
        .aggregate<{ _id: OrderStatus; count: number; revenue: number }>([
          { $group: { _id: "$orderStatus", count: { $sum: 1 }, revenue: { $sum: "$orderTotal" } } },
        ])
        .exec(),
      this.orderModel
        .aggregate<{ _id: { y: number; m: number }; revenue: number }>([
          { $match: { createdAt: { $gte: start }, orderStatus: { $in: REVENUE_STATUSES } } },
          {
            $group: {
              _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
              revenue: { $sum: "$orderTotal" },
            },
          },
        ])
        .exec(),
    ]);

    const countOf = (statuses: readonly OrderStatus[]) =>
      statusAgg.filter((r) => statuses.includes(r._id)).reduce((acc, r) => acc + r.count, 0);
    const pendingOrders = countOf(ORDER_STATUS_GROUPS.pending);
    const processOrders = countOf(ORDER_STATUS_GROUPS.active);
    const finishOrders = countOf([OrderStatus.DELIVERED]);
    const totalOrders = statusAgg.reduce((acc, r) => acc + r.count, 0);
    const totalRevenue = statusAgg
      .filter((r) => REVENUE_STATUSES.includes(r._id))
      .reduce((acc, r) => acc + r.revenue, 0);

    const months: string[] = [];
    const revenues: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const row = monthlyAgg.find((r) => r._id.y === d.getFullYear() && r._id.m === d.getMonth() + 1);
      months.push(MONTH_NAMES[d.getMonth()]);
      revenues.push(Math.round((row?.revenue || 0) * 100) / 100);
    }

    return {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalOrders,
      pendingOrders,
      processOrders,
      finishOrders,
      monthlySales: { months, revenues },
      statusBreakdown: { pause: pendingOrders, process: processOrders, finish: finishOrders },
    };
  }
}

export default OrderService;
