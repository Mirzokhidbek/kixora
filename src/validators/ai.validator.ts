import { z } from "zod";

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BASE64_CHARS = 1_500_000;
const DATA_URL_PREFIX_RE = /^data:(image\/(?:jpeg|png|webp));base64,/i;
const CLEAN_BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function normalizeImageBase64(raw: string): string {
  const trimmed = raw.trim();
  const match = DATA_URL_PREFIX_RE.exec(trimmed);
  if (match) {
    return trimmed.slice(match[0].length).replace(/\s+/g, "");
  }
  return trimmed.replace(/\s+/g, "");
}

export const aiChatSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    sessionId: z.string().trim().min(1).max(100),
    cartSnapshot: z.array(z.record(z.any())).optional().default([]),
    currentRoute: z.string().trim().max(200).optional().default("/"),
    image_base64: z
      .string()
      .max(MAX_IMAGE_BASE64_CHARS + 64, "Encoded image exceeds maximum allowed size")
      .transform((val, ctx) => {
        const trimmed = val.trim();
        if (trimmed.startsWith("data:") && !DATA_URL_PREFIX_RE.test(trimmed)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Unsupported image data URL MIME type. Allowed: image/jpeg, image/png, image/webp",
          });
          return z.NEVER;
        }
        const cleaned = normalizeImageBase64(trimmed);
        if (cleaned.length < 4 || cleaned.length > MAX_IMAGE_BASE64_CHARS) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `image_base64 must be between 4 and ${MAX_IMAGE_BASE64_CHARS} characters`,
          });
          return z.NEVER;
        }
        if (cleaned.length % 4 !== 0 || !CLEAN_BASE64_RE.test(cleaned)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "image_base64 must be valid base64 data",
          });
          return z.NEVER;
        }
        return cleaned;
      })
      .nullable()
      .optional(),
    image_mime_type: z.enum(ALLOWED_IMAGE_MIME_TYPES).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.image_base64 && !data.image_mime_type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["image_mime_type"],
        message: "image_mime_type is required when image_base64 is provided",
      });
    }
    if (data.image_mime_type && !data.image_base64) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["image_base64"],
        message: "image_base64 is required when image_mime_type is provided",
      });
    }
  });

export const aiConfirmSchema = z.object({
  threadId: z.string().trim().min(1).max(200),
  idempotencyKey: z.string().trim().min(1).max(100),
  approved: z.boolean(),
});
