import type { PipelineStage } from "mongoose";
import OrderModel from "../models/Order.model";
import OrderItemModel from "../models/OrderItem.model";
import { Order, OrderItem } from "../libs/types/order";
import { OrderStatus } from "../libs/enums/order.enum";
import { shapeIntoMongooseObjectId } from "../libs/config";

export const ORDER_PRODUCT_PROJECT = {
  _id: 1,
  productName: 1,
  productPrice: 1,
  productCompareAtPrice: 1,
  productImages: 1,
  productCollection: 1,
  productSizes: 1,
  productSizeStock: 1,
  productColors: 1,
  productVariants: 1,
  productLeftCount: 1,
  productStatus: 1,
} as const;

/** Shared aggregation stages attaching orderItems, projected productData, and returnRequest */
export function orderDetailLookupStages(
  returnFields: Record<string, 1> = { _id: 1, status: 1, reason: 1, note: 1, adminNote: 1, createdAt: 1 }
): PipelineStage[] {
  return [
    { $lookup: { from: "orderitems", localField: "_id", foreignField: "orderId", as: "orderItems" } },
    {
      $lookup: {
        from: "products",
        localField: "orderItems.productId",
        foreignField: "_id",
        as: "productData",
        pipeline: [{ $project: ORDER_PRODUCT_PROJECT }],
      },
    },
    {
      $lookup: {
        from: "returnrequests",
        localField: "_id",
        foreignField: "orderId",
        as: "returnRequest",
        pipeline: [{ $project: returnFields }],
      },
    },
    { $unwind: { path: "$returnRequest", preserveNullAndEmptyArrays: true } },
  ];
}

export class OrderRepository {
  private readonly orderModel = OrderModel;
  private readonly orderItemModel = OrderItemModel;

  public async findMyOrders(
    memberId: string,
    status: OrderStatus,
    page: number,
    limit: number
  ): Promise<Order[]> {
    const skip = (page - 1) * limit;
    return this.orderModel
      .aggregate<Order>([
        { $match: { memberId: shapeIntoMongooseObjectId(memberId), orderStatus: status } },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        ...orderDetailLookupStages(),
      ])
      .exec();
  }

  public async findById(orderId: string): Promise<Order | null> {
    return this.orderModel.findById(shapeIntoMongooseObjectId(orderId)).lean<Order>().exec();
  }

  public async findOrderItems(orderId: string): Promise<OrderItem[]> {
    return this.orderItemModel.find({ orderId: shapeIntoMongooseObjectId(orderId) }).lean<OrderItem[]>().exec();
  }

  public async updateStatus(orderId: string, toStatus: OrderStatus): Promise<Order | null> {
    return this.orderModel
      .findByIdAndUpdate(shapeIntoMongooseObjectId(orderId), { $set: { orderStatus: toStatus } }, { new: true })
      .lean<Order>()
      .exec();
  }
}

export default new OrderRepository();
