import { z } from "zod";
import { ProductCollection } from "../libs/enums/product.enum";
import { objectId, trimmed } from "./common.validator";

export const productInquirySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(8),
  order: z.enum(["createdAt", "productViews", "productPrice", "productLikes", "ratingAvg"]).default("createdAt"),
  productCollection: z.nativeEnum(ProductCollection).optional(),
  search: z.string().trim().max(100).optional(),
  size: z.coerce.number().min(10).max(60).optional(),
  color: z.string().trim().max(30).optional(),
  minPrice: z.coerce.number().min(0).max(100_000).optional(),
  maxPrice: z.coerce.number().min(0).max(100_000).optional(),
});

export const productBatchSchema = z.object({
  ids: z.preprocess(
    (v) => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : v),
    z.array(objectId).min(1).max(50)
  ),
});

export const aiSearchSchema = z.object({
  query: trimmed(1, 300),
});
