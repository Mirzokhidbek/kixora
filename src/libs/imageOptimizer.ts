import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { NextFunction, Request, Response } from "express";
import Errors, { HTTPCode, Message } from "./Errors";
import { logger } from "./logger";

/**
 * Uploaded images are re-encoded to WebP. The number in each file name is the file's real width:
 *   products: <base>_w480.webp, <base>_w960.webp ... up to <base>_w<min(source, 1600)>.webp
 *   members:  <base>_w<min(source, 512)>.webp
 * Only widths smaller than the source are generated (no upscaling). The largest file is the
 * path stored in the DB; the web client reads its width from the name and derives the smaller
 * siblings to build `srcset` (see kixora-client/src/lib/image.ts). Widths must stay truthful:
 * the browser sizes the image from the `w` descriptor.
 *
 * Re-encoding also applies EXIF rotation, strips metadata (e.g. GPS location from phone photos)
 * and rejects files that only pretend to be images.
 */
export type UploadFolder = "members" | "products";

export const IMAGE_WIDTHS: Record<UploadFolder, readonly number[]> = {
  products: [480, 960, 1600],
  members: [512],
};

const WEBP_QUALITY = 80;
const MAX_INPUT_PIXELS = 50_000_000; // ~7000x7000; guards against decompression bombs
const MAX_ANIMATED_PAGES = 12; // bounds multi-frame GIF/WebP memory & CPU
const VARIANT_RE = /_w(\d+)\.webp$/;

async function encodeWebp(input: string, output: string, width: number): Promise<void> {
  await sharp(input, {
    animated: true,
    pages: MAX_ANIMATED_PAGES,
    autoOrient: true,
    limitInputPixels: MAX_INPUT_PIXELS,
  })
    .resize({ width, withoutEnlargement: true }) // width only, so the file name's width is exact
    .webp({ quality: WEBP_QUALITY, effort: 4 })
    .toFile(output);
}

/** All files that belong to one stored image (the stored file plus its size variants) */
export function imageVariantFiles(absPath: string): string[] {
  const match = path.basename(absPath).match(VARIANT_RE);
  if (!match) return [absPath];
  const dir = path.dirname(absPath);
  const base = path.basename(absPath).replace(VARIANT_RE, "");
  const widths = new Set([...IMAGE_WIDTHS.products, ...IMAGE_WIDTHS.members, Number(match[1])]);
  return [...widths].map((w) => path.join(dir, `${base}_w${w}.webp`));
}

/** Converts one file on disk into WebP variants; returns the absolute path of the largest one */
export async function optimizeImageFile(inputPath: string, folder: UploadFolder): Promise<string> {
  const dir = path.dirname(inputPath);
  const base = path.parse(inputPath).name;
  const meta = await sharp(inputPath, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  const sourceWidth = meta.autoOrient?.width || meta.width;
  if (!sourceWidth) throw new Error("Image has no width");
  const standard = IMAGE_WIDTHS[folder];
  const largest = Math.min(sourceWidth, standard[standard.length - 1]);
  const widths = [...standard.filter((w) => w < largest), largest];
  const outputs = widths.map((w) => path.join(dir, `${base}_w${w}.webp`));
  try {
    await Promise.all(widths.map((w, i) => encodeWebp(inputPath, outputs[i], w)));
  } catch (err) {
    await Promise.all(outputs.map((p) => fs.promises.unlink(p).catch(() => undefined)));
    throw err;
  }
  return outputs[outputs.length - 1];
}

/**
 * Express middleware placed right after multer: replaces every uploaded file with its
 * optimized WebP version and rewrites `req.file(s)` so controllers keep working unchanged.
 */
export const optimizeUploadedImages =
  (folder: UploadFolder) => async (req: Request, _res: Response, next: NextFunction) => {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
    if (!files.length) return next();

    const originals = files.map((f) => f.path);
    const done: string[] = [];
    try {
      for (const file of files) {
        const before = file.size;
        const main = await optimizeImageFile(file.path, folder);
        done.push(main);
        await fs.promises.unlink(file.path).catch(() => undefined);
        file.path = main;
        file.filename = path.basename(main);
        file.mimetype = "image/webp";
        file.size = (await fs.promises.stat(main)).size;
        logger.info("Image optimized", { folder, before, after: file.size });
      }
      next();
    } catch (err) {
      logger.warn("Image optimization failed; upload rejected", { err });
      const leftovers = [...originals, ...done.flatMap(imageVariantFiles)];
      await Promise.all(leftovers.map((p) => fs.promises.unlink(p).catch(() => undefined)));
      next(new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_FILE));
    }
  };
