import { z } from "zod";
import { ProductCollection } from "../libs/enums/product.enum";
import { STORE_RULES } from "../config/storeRules";
import {
  emailField,
  nonBlankPassword,
  optionalPhoneField,
  optionalText,
  phoneField,
  trimmed,
  userText,
} from "./common.validator";

const FOOTWEAR_COLLECTIONS = [
  ProductCollection.SNEAKERS,
  ProductCollection.RUNNING,
  ProductCollection.BOOTS,
  ProductCollection.CASUAL,
  ProductCollection.LIMITED_DROP,
] as const;

function parseStringListInput(raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return [];
  if (Array.isArray(raw)) return raw;
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith("[")) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through to comma split
    }
  }
  return str.split(",").map((s) => s.trim()).filter(Boolean);
}

const preferredSizeField = z
  .preprocess((v) => {
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    return v;
  }, z.union([z.null(), z.coerce.number().int().refine((n) => (STORE_RULES.euSizes as readonly number[]).includes(n), "Preferred size must be an EU size between 38 and 45")]))
  .optional();

const preferredCollectionsField = z
  .preprocess((v) => {
    const parsed = parseStringListInput(v);
    if (!Array.isArray(parsed)) return parsed;
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const clean = String(item).trim().toUpperCase();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
    return out;
  }, z.array(z.enum(FOOTWEAR_COLLECTIONS)).max(5))
  .optional();

const preferredColorsField = z
  .preprocess((v) => {
    const parsed = parseStringListInput(v);
    if (!Array.isArray(parsed)) return parsed;
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const clean = String(item).trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    }
    return out;
  }, z.array(trimmed(1, 30)).max(6))
  .optional();

export const signupSchema = z.object({
  memberNick: trimmed(2, 40),
  memberEmail: emailField.optional(),
  memberPhone: optionalPhoneField,
  memberPassword: nonBlankPassword(6),
});

export const loginSchema = z
  .object({
    memberEmail: z.string().trim().max(120).optional(),
    memberNick: z.string().trim().max(120).optional(),
    memberPassword: z.string().min(1).max(128),
  })
  .refine((v) => Boolean(v.memberEmail || v.memberNick), "Login identifier is required");

export const googleLoginSchema = z.object({
  credential: z.string().min(20).max(5000),
});

export const forgotPasswordSchema = z.object({
  memberEmail: emailField,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  memberPassword: nonBlankPassword(6),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().max(128).optional(),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(128)
    .refine(
      (v) => v.trim().length >= 8 && /[a-zA-Z]/.test(v) && /\d/.test(v),
      "Password must contain at least one letter and one number"
    ),
});

export const memberUpdateSchema = z.object({
  memberNick: trimmed(2, 40).optional(),
  memberPhone: optionalPhoneField,
  memberAddress: optionalText(300),
  memberDesc: optionalText(1000),
  memberPreferredSize: preferredSizeField,
  memberPreferredCollections: preferredCollectionsField,
  memberPreferredColors: preferredColorsField,
});

/** Address book entry (same rules as checkout shipping details) */
export const savedAddressSchema = z.object({
  label: z.string().trim().max(30).optional().default(""),
  recipient: userText(2, 80),
  phone: phoneField,
  city: userText(1, 80),
  address: userText(5, 300),
  postalCode: z.string().trim().max(20).optional().default(""),
  isDefault: z.coerce.boolean().optional(),
});
