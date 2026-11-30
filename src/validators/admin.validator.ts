import { z } from "zod";
import { MemberStatus } from "../libs/enums/member.enum";
import { ProductCollection, ProductSize, ProductStatus } from "../libs/enums/product.enum";
import {
  commaList,
  emailField,
  intFromForm,
  nonBlankPassword,
  objectId,
  optionalText,
  trimmed,
  userText,
} from "./common.validator";

export const adminSignupSchema = z.object({
  memberNick: trimmed(2, 40),
  memberPhone: z.string().trim().regex(/^\+?[0-9\s()-]{5,24}$/, "Invalid phone number"),
  memberPassword: nonBlankPassword(8),
});

export const adminLoginSchema = z.object({
  memberNick: trimmed(1, 40),
  memberPassword: z.string().min(1).max(128),
});

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const adminStatusSchema = z.object({
  memberStatus: z.enum([MemberStatus.ACTIVE, MemberStatus.BLOCK]),
});

export const adminUserUpdateSchema = z.object({
  _id: objectId,
  memberStatus: z.nativeEnum(MemberStatus),
});

export const adminPointsSchema = z.object({
  points: z.coerce.number().int().min(0).max(1_000_000),
});

const productBaseSchema = z.object({
  productName: trimmed(1, 120),
  productPrice: z.coerce.number().min(0).max(100_000),
  /** Old price; empty clears it */
  productCompareAtPrice: z.preprocess(
    (v) => (v === "" || v === null ? null : v),
    z.union([z.null(), z.coerce.number().positive().max(100_000)]).optional()
  ),
  productLeftCount: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : v),
    intFromForm(0, 1_000_000).optional()
  ),
  productCollection: z.nativeEnum(ProductCollection),
  productStatus: z.nativeEnum(ProductStatus).optional(),
  productSize: z.nativeEnum(ProductSize).optional(),
  productDesc: optionalText(2000),
  productMaterial: optionalText(100),
  productMidsole: optionalText(100),
  productOutsole: optionalText(100),
  productWeight: optionalText(100),
  productSizes: commaList(z.coerce.number().min(10).max(60)),
  /** "40:5, 41:3" (admin form) or [{size, count}] (JSON) */
  productSizeStock: z.preprocess((v) => {
    if (v === undefined || v === "") return undefined;
    if (Array.isArray(v)) return v;
    return String(v)
      .split(",")
      .map((pair) => pair.trim())
      .filter(Boolean)
      .map((pair) => {
        const [size, count] = pair.split(":").map((x) => x.trim());
        return { size, count };
      });
  }, z
    .array(z.object({ size: z.coerce.number().min(10).max(60), count: z.coerce.number().int().min(0).max(1_000_000) }))
    .max(30)
    .refine((list) => new Set(list.map((s) => s.size)).size === list.length, "Each size may appear only once")
    .optional()),
  productColors: commaList(z.string().trim().min(1).max(30)),
  /** "Black:40:5, White:41:2" (admin form: color:size:stock) or [{color, size, stock, sku?}] (JSON) */
  productVariants: z.preprocess((v) => {
    if (v === undefined) return undefined;
    if (Array.isArray(v)) return v;
    return String(v)
      .split(",")
      .map((row) => row.trim())
      .filter(Boolean)
      .map((row) => {
        const [color, size, stock] = row.split(":").map((x) => x.trim());
        return { color, size, stock };
      });
  }, z
    .array(
      z.object({
        color: z.string().trim().min(1).max(30).regex(/^[^:,<>]+$/, "Invalid color name"),
        size: z.coerce.number().min(10).max(60),
        stock: z.coerce.number().int().min(0).max(1_000_000),
        sku: z.string().trim().regex(/^[A-Za-z0-9-]{3,40}$/).optional(),
      })
    )
    .max(200)
    .refine(
      (list) => new Set(list.map((v) => `${v.color.trim().toLowerCase()}:${v.size}`)).size === list.length,
      "Each color + size may appear only once"
    )
    .optional()),
});

export const productCreateSchema = productBaseSchema.transform((data, ctx) => {
  if (data.productCompareAtPrice != null && data.productCompareAtPrice <= data.productPrice) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["productCompareAtPrice"],
      message: "Old price must be higher than the price",
    });
    return z.NEVER;
  }
  if (data.productVariants && data.productVariants.length > 0) {
    // the total is derived from the variants by the product service
    return { ...data, productLeftCount: data.productVariants.reduce((sum, v) => sum + v.stock, 0) };
  }
  if (data.productSizeStock && data.productSizeStock.length > 0) {
    const computedTotal = data.productSizeStock.reduce((sum, entry) => sum + entry.count, 0);
    return { ...data, productLeftCount: computedTotal };
  }
  if (data.productLeftCount === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["productLeftCount"],
      message: "Required when per-size stock is not specified",
    });
    return z.NEVER;
  }
  return { ...data, productLeftCount: data.productLeftCount };
});

export const productUpdateSchema = productBaseSchema.partial().superRefine((data, ctx) => {
  if (data.productCompareAtPrice != null && data.productPrice !== undefined && data.productCompareAtPrice <= data.productPrice) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["productCompareAtPrice"], message: "Old price must be higher than the price" });
  }
});

export const supportMessageSchema = z.object({
  name: userText(2, 80),
  contact: userText(3, 120),
  message: userText(10, 2000),
});

export const subscribeSchema = z.object({ email: emailField });

export const unsubscribeSchema = z.object({ email: emailField, token: z.string().min(10).max(200) });

export const adminInboxSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  status: z.enum(["NEW", "RESOLVED"]).optional(),
});

export const adminMessageStatusSchema = z.object({ status: z.enum(["NEW", "RESOLVED"]) });

export const adminListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
