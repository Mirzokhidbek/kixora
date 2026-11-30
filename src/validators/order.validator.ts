import { z } from "zod";
import { OrderStatus } from "../libs/enums/order.enum";
import { httpUrlField, objectId, phoneField, userText } from "./common.validator";

export const orderItemsSchema = z
  .array(
    z.object({
      productId: objectId,
      itemQuantity: z.coerce.number().int().min(1).max(20),
      itemSize: z.coerce.number().min(10).max(60).optional(),
      /** Required for products with several colors (variants) */
      itemColor: z.string().trim().min(1).max(30).optional(),
    })
  )
  .min(1)
  .max(50);

export const shippingSchema = z.object({
  recipient: userText(2, 80),
  phone: phoneField,
  address: userText(5, 300),
  note: userText(0, 300).optional(),
});

export const orderCreateSchema = z.object({
  items: orderItemsSchema,
  shipping: shippingSchema,
  /** Optional promo code (checked and applied by the server) */
  couponCode: z
    .string()
    .trim()
    .max(30)
    .regex(/^[A-Za-z0-9_-]*$/, "Invalid promo code")
    .transform((c) => c.toUpperCase())
    .optional(),
});

export const orderPaySchema = z.object({
  orderId: objectId,
});

export const orderInquirySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
  /** One status or a comma-separated list, e.g. "PAID,PROCESSING,SHIPPED" */
  orderStatus: z.preprocess(
    (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((s) => String(s).trim()).filter(Boolean),
    z.array(z.nativeEnum(OrderStatus)).min(1).max(Object.values(OrderStatus).length)
  ).default([OrderStatus.PENDING_PAYMENT]),
});

export const orderUpdateSchema = z.object({
  orderId: objectId,
  orderStatus: z.nativeEnum(OrderStatus),
});

/** Admin status change: shipping needs courier details; an optional note goes into the history */
export const adminOrderUpdateSchema = orderUpdateSchema.extend({
  shipment: z
    .object({
      carrier: z.string().trim().min(1).max(60),
      trackingNumber: z.string().trim().min(1).max(80),
      trackingUrl: httpUrlField.optional().or(z.literal("").transform(() => undefined)),
    })
    .optional(),
  note: z.string().trim().max(300).optional(),
});
