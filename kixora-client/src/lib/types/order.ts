import { OrderStatus } from "../enums/common.enum";
import type { OrderReturnInfo } from "./account";
import type { Product } from "./product";

export interface OrderItem {
  _id: string;
  itemQuantity: number;
  itemPrice: number;
  itemSize?: number;
  itemColor?: string;
  itemSku?: string;
  orderId: string;
  productId: string;
  productData?: Product;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  _id: string;
  orderTotal: number;
  orderDelivery: number;
  orderSubtotal?: number;
  orderDiscount?: number;
  couponCode?: string | null;
  orderStatus: OrderStatus;
  memberId: string;
  orderRecipient?: string;
  orderPhone?: string;
  orderAddress?: string;
  orderNote?: string;
  statusHistory?: OrderStatusEvent[];
  shipment?: OrderShipment;
  /** Return request for this order, if the customer asked for one */
  returnRequest?: OrderReturnInfo;
  orderItems: OrderItem[];
  productData?: Product[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  actor: "member" | "admin" | "payment" | "system";
  note?: string;
}

export interface OrderShipment {
  carrier: string;
  trackingNumber: string;
  trackingUrl?: string;
  shippedAt?: string;
}

/** Server-checked promo code result for the current bag */
export interface CouponPreview {
  code: string;
  description: string;
  freeDelivery: boolean;
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
}

export interface OrderItemInput {
  productId: string;
  itemQuantity: number;
  itemSize?: number;
  itemColor?: string;
}

/** Delivery details sent with a new order */
export interface ShippingInfo {
  recipient: string;
  phone: string;
  address: string;
  note?: string;
}

export interface OrderInquiry {
  page: number;
  limit: number;
  /** One status or several (e.g. every "active" status for one tab) */
  orderStatus: OrderStatus | readonly OrderStatus[];
}

export interface OrderUpdateInput {
  orderId: string;
  orderStatus: OrderStatus;
}
