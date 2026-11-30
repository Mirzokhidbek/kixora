import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import Errors, { HTTPCode, Message } from "./Errors";
import { UPLOAD_MAX_BYTES, env } from "./config";
import { imageVariantFiles, optimizeUploadedImages, type UploadFolder } from "./imageOptimizer";
import { deleteKeys, isS3Enabled, putLocalFiles, s3KeyForLocalPath } from "./mediaStorage";
import { logger } from "./logger";

/** S3 keys of every size variant of one local upload path */
const variantKeys = (absPath: string): string[] =>
  imageVariantFiles(absPath)
    .map((p) => s3KeyForLocalPath(p))
    .filter((key): key is string => Boolean(key));

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i;
const URL_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

/** Only raster images. SVG/HTML are rejected: they can carry scripts (stored XSS). */
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

/**
 * Stored path format kept in the DB: "public/uploads/<folder>/<file>".
 * It is independent of where files physically live (env.uploadDir), so the upload
 * directory can move (e.g. to a Railway Volume) without migrating data.
 */
const STORED_PREFIX = "public/uploads/";
const UPLOAD_RELATIVE_RE = /^(?:members|products)\/[\w.-]+$/;

/**
 * Normalizes any uploaded or legacy product image path into a clean web-safe path
 * (e.g. `public\uploads\products\shoe.png` -> `/uploads/products/shoe.png`).
 */
export function normalizeProductImagePath(rawPath: string): string {
  const forward = String(rawPath || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/{2,}/g, "/");
  if (!forward) return "";
  if (
    /^https?:\/\//i.test(forward) ||
    forward.startsWith("blob:") ||
    SAFE_DATA_IMAGE_RE.test(forward)
  ) {
    return forward;
  }
  if (URL_SCHEME_RE.test(forward) || forward.split("/").includes("..")) return "";
  const withoutPublic = forward.replace(/^\/+/, "").replace(/^public\/+/, "");
  if (!withoutPublic) return "";
  return `/${withoutPublic.replace(/^\/+/, "")}`;
}

export const storedPath = (file: Express.Multer.File) => {
  const rel = path.relative(env.uploadDir, file.path).split(path.sep).join("/");
  return normalizeProductImagePath(`${STORED_PREFIX}${rel}`);
};

/** Absolute file location for a stored upload path, or null if it isn't one of our uploads */
export const resolveStoredPath = (stored: string): string | null => {
  const cleaned = String(stored || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/^public\/+/, "");
  if (!cleaned.startsWith("uploads/")) return null;
  const subPath = cleaned.slice("uploads/".length);
  return UPLOAD_RELATIVE_RE.test(subPath) ? path.join(env.uploadDir, subPath) : null;
};

/** Normalizes member avatar paths (preserves OAuth https:// URLs; cleans local upload paths) */
export const normalizeMemberImagePath = (rawPath?: string | null): string => {
  const raw = String(rawPath || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (URL_SCHEME_RE.test(raw) || raw.replace(/\\/g, "/").split("/").includes("..")) return "";
  const slashClean = raw.replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/^\/+/, "").replace(/^public\/+/, "");
  if (!slashClean) return "";
  if (slashClean.startsWith("uploads/")) return `/${slashClean}`;
  return raw.startsWith("/") ? `/${slashClean}` : slashClean;
};

/** Best-effort removal of a superseded uploaded file (local disk and, when enabled, S3) */
export const deleteStoredFile = async (stored?: string | null): Promise<void> => {
  if (!stored) return;
  const absPath = resolveStoredPath(stored);
  if (!absPath) return;
  // Optimized uploads have size siblings (_w480/_w960/...): remove them all
  await Promise.all(imageVariantFiles(absPath).map((p) => fs.promises.unlink(p).catch(() => undefined)));
  if (isS3Enabled()) await deleteKeys(variantKeys(absPath));
};

/** Best-effort cleanup of files uploaded during a request that later failed validation or DB save */
export const cleanupRequestUploads = async (req: Request): Promise<void> => {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  else if (req.files && typeof req.files === "object") {
    for (const group of Object.values(req.files)) files.push(...group);
  }
  if (!files.length) return;
  const paths = files.flatMap((f) => (f?.path ? imageVariantFiles(f.path) : []));
  await Promise.all(paths.map((p) => fs.promises.unlink(p).catch(() => undefined)));
  if (isS3Enabled()) await deleteKeys(files.flatMap((f) => (f?.path ? variantKeys(f.path) : [])));
};

/**
 * Runs after the optimizer: when S3 is enabled, copies every generated size variant to S3
 * and deletes the local copies. `file.path` keeps its local value so `storedPath()` still
 * produces the same "/uploads/<folder>/<file>" path for the DB.
 */
const pushUploadsToS3 = async (req: Request, _res: Response, next: NextFunction) => {
  if (!isS3Enabled()) return next();
  const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
  if (!files.length) return next();
  const local = files.flatMap((f) => imageVariantFiles(f.path)).filter((p) => fs.existsSync(p));
  try {
    await putLocalFiles(local);
    next();
  } catch (err) {
    logger.error("S3 upload failed", { count: local.length, err });
    next(new Errors(HTTPCode.SERVICE_UNAVAILABLE, Message.SOMETHING_WENT_WRONG));
  } finally {
    await Promise.all(local.map((p) => fs.promises.unlink(p).catch(() => undefined)));
  }
};

/** MULTER UPLOADER CONFIGURATION **/
function getTargetImageStore(folder: string) {
  const dir = path.join(env.uploadDir, folder);
  fs.mkdirSync(dir, { recursive: true });

  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dir),
    // The extension is derived from the validated MIME type, never from the client filename
    filename: (_req, file, cb) =>
      cb(null, `${Date.now()}_${crypto.randomBytes(8).toString("hex")}${ALLOWED_MIME[file.mimetype]}`),
  });
}

/**
 * Upload middleware: multer saves the file, then it is re-encoded to optimized WebP sizes
 * (see imageOptimizer.ts). `.single()` / `.array()` return [multer, optimizer] handler pairs.
 */
const makeUploader = (folder: UploadFolder) => {
  const upload = multer({
    storage: getTargetImageStore(folder),
    limits: { fileSize: UPLOAD_MAX_BYTES, files: 5 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME[file.mimetype]) cb(null, true);
      else cb(new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_FILE));
    },
  });
  const optimize = optimizeUploadedImages(folder);
  return {
    single: (field: string) => [upload.single(field), optimize, pushUploadsToS3],
    array: (field: string, maxCount?: number) => [upload.array(field, maxCount), optimize, pushUploadsToS3],
  };
};

export default makeUploader;
