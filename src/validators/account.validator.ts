import { z } from "zod";
import { ReturnReason, ReturnStatus } from "../libs/enums/account.enum";
import { objectId, userText } from "./common.validator";

/** Customer: ask to return a delivered order */
export const returnRequestSchema = z.object({
  orderId: objectId,
  reason: z.nativeEnum(ReturnReason),
  note: userText(0, 500).optional(),
});

/** Admin: approve or reject a return request */
export const returnDecisionSchema = z.object({
  decision: z.enum([ReturnStatus.APPROVED, ReturnStatus.REJECTED]),
  adminNote: userText(0, 500).optional(),
});

export const returnListSchema = z.object({
  status: z.nativeEnum(ReturnStatus).optional(),
});

/** Back-in-stock alert: a size and/or color, or the whole product */
export const stockAlertSchema = z.object({
  size: z.preprocess((v) => (v === "" || v === undefined || v === null ? null : v), z.union([z.null(), z.coerce.number().min(10).max(60)])),
  color: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.null(), z.string().trim().min(1).max(30)])),
});

export const stockAlertListSchema = z.object({
  productId: objectId.optional(),
});
