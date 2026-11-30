/**
 * ============================================================================
 * OrderService.ts - Client API Service for Order Management
 * ============================================================================
 * Handles creating customer orders from active cart items, retrieving orders
 * by status (see lib/orderStatus.ts), and updating order workflow states.
 */

import { httpClient } from "../../lib/api/httpClient";
import type { CartItem } from "../../lib/types/cart";
import type { CouponPreview, Order, OrderInquiry, OrderItemInput, OrderUpdateInput, ShippingInfo } from "../../lib/types/order";

/** Bag lines as the API expects them (prices are never sent: the server uses its own) */
function toOrderItems(cartItems: CartItem[]): OrderItemInput[] {
  return cartItems.map((item) => ({
    productId: item._id,
    itemQuantity: item.quantity,
    itemSize: item.size,
    // only real variant colors are sent; "Standard" is the cart's placeholder for no color
    itemColor: item.color && item.color !== "Standard" ? item.color : undefined,
  }));
}

export class OrderService {
  /**
   * Create a new order with multiple line items from customer shopping cart.
   * @param cartItems - Current items in user basket
   * @returns Newly created Order document
   */
  public async createOrder(cartItems: CartItem[], shipping: ShippingInfo, couponCode?: string): Promise<Order> {
    const items = toOrderItems(cartItems);
    const result = await httpClient.post<Order>("/order/create", { items, shipping, couponCode });
    return result.data;
  }

  /** Checks a promo code for the bag; the server answers with the totals it would give (or a 400 reason) */
  public async previewCoupon(cartItems: CartItem[], code: string): Promise<CouponPreview> {
    const result = await httpClient.post<CouponPreview>("/order/coupon/preview", { code, items: toOrderItems(cartItems) });
    return result.data;
  }

  /**
   * Fetch authenticated user's orders filtered by one or more statuses.
   * @param inquiry - Query options including status, page, and limit
   * @returns List of Order documents populated with product details
   */
  public async getMyOrders(inquiry: OrderInquiry): Promise<Order[]> {
    const result = await httpClient.get<Order[]>("/order/all", {
      params: {
        orderStatus: Array.isArray(inquiry.orderStatus) ? inquiry.orderStatus.join(",") : inquiry.orderStatus,
        page: inquiry.page,
        limit: inquiry.limit,
      },
    });
    return result.data;
  }

  /**
   * Transition order status (customer: cancel an unpaid order, or confirm a shipped one was received).
   * @param input - Contains orderId and target orderStatus
   * @returns Updated Order document
   */
  public async updateOrder(input: OrderUpdateInput): Promise<Order> {
    try {
      const result = await httpClient.post<Order>("/order/update", input);
      return result.data;
    } catch (err) {
      console.log("Error, updateOrder:", err);
      throw err;
    }
  }
}

export const orderService = new OrderService();
export default OrderService;
