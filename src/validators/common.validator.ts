import { z } from "zod";
import mongoose from "mongoose";
import Errors, { HTTPCode } from "../libs/Errors";
import { escapeRegex } from "../libs/config";

export { escapeRegex };

export const objectId = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid id format");

export const objectIdSchema = objectId;

export const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
export const optionalText = (max: number) => z.string().trim().max(max).optional();

/** Multipart/form fields arrive as strings, so numbers are coerced */
export const intFromForm = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

/** Free text: trims, drops control characters (keeps newlines/tabs) */
export const userText = (min: number, max: number) =>
  z
    .string()
    .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().min(min).max(max));

export const emailField = z.string().trim().toLowerCase().email().max(120);

export const phoneField = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s()-]{7,20}$/, "Invalid phone number");

export const optionalPhoneField = z
  .union([
    z.literal(""),
    z.string().trim().regex(/^\+?[0-9\s()-]{5,24}$/, "Invalid phone number"),
  ])
  .optional();

export const httpUrlField = z
  .string()
  .trim()
  .url()
  .max(300)
  .refine((u) => /^https?:\/\//i.test(u), "URL must start with http:// or https://");

export const nonBlankPassword = (min: number) =>
  z
    .string()
    .min(min)
    .max(128)
    .refine((v) => v.trim().length >= min, "Password cannot be blank spaces");

export const commaList = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => {
    if (v === undefined || v === "") return undefined;
    if (Array.isArray(v)) return v;
    return String(v).split(",").map((s) => s.trim()).filter(Boolean);
  }, z.array(item).max(20).optional());

/** Parses input with a schema, converting validation failures into a 400 Errors */
export function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join(".");
    throw new Errors(
      HTTPCode.BAD_REQUEST,
      field ? `Invalid ${field}: ${issue.message}` : issue.message
    );
  }
  return result.data;
}
