import { z } from "zod";
import { CouponType } from "../libs/enums/coupon.enum";
import { ProductCollection } from "../libs/enums/product.enum";
import { orderItemsSchema } from "./order.validator";
import { optionalText } from "./common.validator";

/** Promo codes: letters, digits, dash/underscore; stored upper-case */
export const couponCodeField = z
  .string()
  .trim()
  .min(3)
  .max(30)
  .regex(/^[A-Za-z0-9_-]+$/, "Use letters, digits, - or _ only")
  .transform((c) => c.toUpperCase());

const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.null(), z.coerce.number().pipe(schema)]));
const optionalDate = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.null(), z.coerce.date()]));

/** Admin: create a promo code */
export const couponCreateSchema = z
  .object({
    code: couponCodeField,
    description: optionalText(200),
    type: z.nativeEnum(CouponType),
    value: z.coerce.number().min(0).max(100_000).default(0),
    minSubtotal: z.coerce.number().min(0).max(100_000).default(0),
    maxDiscount: optionalNumber(z.number().positive().max(100_000)),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: optionalNumber(z.number().int().min(1).max(10_000_000)),
    perMemberLimit: optionalNumber(z.number().int().min(1).max(1000)),
    collections: z.array(z.nativeEnum(ProductCollection)).max(20).default([]),
    excludeSaleItems: z.coerce.boolean().default(false),
    isActive: z.coerce.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    if (c.type === CouponType.PERCENT && (c.value <= 0 || c.value > 100)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "Percent must be between 1 and 100" });
    }
    if (c.type === CouponType.FIXED && c.value <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "Amount must be above 0" });
    }
    if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "End date must be after the start date" });
    }
  });

export const couponStatusSchema = z.object({ isActive: z.coerce.boolean() });

/** Shopper: check a code against the current bag before placing the order */
export const couponPreviewSchema = z.object({
  code: couponCodeField,
  items: orderItemsSchema,
});
