import { z } from "zod";
import { ReviewStatus } from "../libs/enums/review.enum";
import { objectId, userText } from "./common.validator";

export const likeSyncSchema = z.object({
  productIds: z.array(objectId).max(100),
});

export const reviewSaveSchema = z.object({
  reviewRating: z.coerce.number().int().min(1).max(5),
  reviewComment: userText(3, 1000),
});

export const reviewListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export const adminReviewListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  status: z.nativeEnum(ReviewStatus).optional(),
});

export const adminReviewStatusSchema = z.object({
  reviewStatus: z.nativeEnum(ReviewStatus),
});

export const adminReviewReplySchema = z.object({
  adminReply: userText(0, 1000),
});
