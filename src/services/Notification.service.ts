import MemberModel from "../models/Member.model";
import { OrderStatus } from "../libs/enums/order.enum";
import { Order } from "../libs/types/order";
import { env } from "../libs/config";
import { mailer } from "../libs/mailer";
import { sms } from "../libs/sms";
import { logger } from "../libs/logger";

/** Customer-facing order number, same format as the admin panel (#KX-1A2B3C) */
export const orderNumber = (order: Pick<Order, "_id">) => `#KX-${String(order._id).slice(-6).toUpperCase()}`;

const STATUS_COPY: Record<OrderStatus, { subject: string; line: string }> = {
  [OrderStatus.PENDING_PAYMENT]: {
    subject: "We received your order",
    line: "Thank you! Your order is placed and waiting for payment.",
  },
  [OrderStatus.PAID]: {
    subject: "Payment confirmed",
    line: "Your payment is confirmed. We will start preparing your order shortly.",
  },
  [OrderStatus.PROCESSING]: {
    subject: "Your order is being prepared",
    line: "Our team is checking and packing your pair(s).",
  },
  [OrderStatus.SHIPPED]: {
    subject: "Your order is on the way",
    line: "Your order has left our warehouse and is with the courier.",
  },
  [OrderStatus.DELIVERED]: {
    subject: "Your order was delivered",
    line: "Your order was delivered. Enjoy your new pair, and let us know what you think in a review!",
  },
  [OrderStatus.CANCELLED]: {
    subject: "Your order was cancelled",
    line: "Your order was cancelled. If you already paid, the refund is on its way.",
  },
  [OrderStatus.RETURNED]: {
    subject: "Your return is complete",
    line: "We received your return. The refund for this order is on its way.",
  },
};

/** Builds the email/SMS text for a status (pure, unit-testable) */
export function buildOrderMessage(order: Order) {
  const copy = STATUS_COPY[order.orderStatus];
  const number = orderNumber(order);
  const link = `${env.appUrl}/orders`;
  const lines = [copy.line, "", `Order: ${number}`, `Total: $${Number(order.orderTotal).toFixed(2)}`];
  if (order.couponCode) {
    lines.push(`Promo code ${order.couponCode}: ${order.orderDiscount ? `-$${Number(order.orderDiscount).toFixed(2)}` : "free delivery"}`);
  }

  const s = order.shipment;
  if (order.orderStatus === OrderStatus.SHIPPED && s?.trackingNumber) {
    lines.push(`Courier: ${s.carrier}`, `Tracking number: ${s.trackingNumber}`);
    if (s.trackingUrl) lines.push(`Track it: ${s.trackingUrl}`);
  }
  lines.push("", `See your order: ${link}`, "", "KIXORA");

  const tracking =
    order.orderStatus === OrderStatus.SHIPPED && s?.trackingNumber ? ` ${s.carrier}: ${s.trackingNumber}.` : "";
  return {
    subject: `${copy.subject} · ${number}`,
    text: lines.join("\n"),
    smsText: `KIXORA ${number}: ${copy.subject}.${tracking}`,
  };
}

class NotificationService {
  /** Plain email to a member (no-op without an email address); never throws */
  public async emailMember(memberId: unknown, subject: string, text: string): Promise<boolean> {
    try {
      const member = await MemberModel.findById(memberId, { memberEmail: 1 }).lean<{ memberEmail?: string }>();
      if (!member?.memberEmail) return false;
      await mailer.send({ to: member.memberEmail, subject, text: `${text}\n\nKIXORA` });
      return true;
    } catch (err) {
      logger.warn("Member email failed", { err });
      return false;
    }
  }

  /**
   * Tells the customer about a status change by email (and SMS when a provider is connected).
   * Never throws: a failed message must not undo or block the order change.
   */
  public async orderStatusChanged(order: Order): Promise<void> {
    try {
      const member = await MemberModel.findById(order.memberId, { memberEmail: 1 }).lean<{ memberEmail?: string }>();
      const message = buildOrderMessage(order);
      const jobs: Promise<void>[] = [];
      if (member?.memberEmail) jobs.push(mailer.send({ to: member.memberEmail, subject: message.subject, text: message.text }));
      if (order.orderPhone) jobs.push(sms.send(order.orderPhone, message.smsText));
      const results = await Promise.allSettled(jobs);
      results
        .filter((r): r is PromiseRejectedResult => r.status === "rejected")
        .forEach((r) => logger.warn("Order notification failed", { orderId: String(order._id), err: r.reason }));
    } catch (err) {
      logger.warn("Order notification failed", { orderId: String(order._id), err });
    }
  }
}

export const notificationService = new NotificationService();
export default NotificationService;
