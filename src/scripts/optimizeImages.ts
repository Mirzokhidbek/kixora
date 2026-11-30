/**
 * One-off migration: converts product images uploaded before the WebP pipeline into
 * optimized WebP variants (`_w480.webp`, ... see imageOptimizer.ts) and points the products at them.
 *
 *   npm run images:optimize                    -> dry run: only reports what would change
 *   npm run images:optimize -- --apply         -> converts files and updates the database
 *   npm run images:optimize -- --apply --redo  -> also re-converts already optimized images
 *                                                 from their kept original (after pipeline changes)
 *
 * Original files are kept (old links and caches keep working); delete them by hand later.
 * Run it where the upload files live (the server / volume that holds UPLOAD_DIR).
 */
import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import ProductModel from "../models/Product.model";
import { env } from "../libs/config";
import { IMAGE_WIDTHS, imageVariantFiles, optimizeImageFile } from "../libs/imageOptimizer";
import { normalizeProductImagePath } from "../libs/uploader";

const APPLY = process.argv.includes("--apply");
const REDO = process.argv.includes("--redo");
const OPTIMIZED_RE = /_w\d+\.webp$/;
const ORIGINAL_EXTS = [".png", ".jpg", ".jpeg", ".webp", ".gif"];
const UPLOAD_RE = /^\/uploads\/(products\/[\w.-]+)$/;
const UPLOAD_ROOTS = [env.uploadDir, path.resolve("uploads")]; // current + legacy location (see app.ts)

function findFile(relative: string): string | null {
  for (const root of UPLOAD_ROOTS) {
    const abs = path.join(root, relative);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

/** The kept original next to an optimized image (e.g. `x_w1600.webp` -> `x.png`), if any */
function findOriginal(optimizedRelative: string): string | null {
  const base = optimizedRelative.replace(OPTIMIZED_RE, "");
  for (const ext of ORIGINAL_EXTS) {
    const found = findFile(base + ext);
    if (found) return found;
  }
  return null;
}

/** Files written for a stored image of width `max` (mirrors optimizeImageFile) */
function producedFiles(mainAbs: string): Set<string> {
  const max = Number(mainAbs.match(/_w(\d+)\.webp$/)?.[1]);
  const base = mainAbs.replace(OPTIMIZED_RE, "");
  return new Set([...IMAGE_WIDTHS.products.filter((w) => w < max), max].map((w) => `${base}_w${w}.webp`));
}

async function main() {
  await mongoose.connect(env.mongoUrl);
  console.log(APPLY ? "APPLY mode: files and database will be updated" : "DRY RUN (add --apply to make changes)");

  const stats = { products: 0, converted: 0, alreadyOptimized: 0, external: 0, missing: 0, failed: 0, savedBytes: 0 };
  const products = await ProductModel.find({}, { productName: 1, productImages: 1 }).lean();

  for (const product of products) {
    const images: string[] = product.productImages || [];
    const next: string[] = [];
    const obsolete: string[] = []; // superseded variant files, deleted after the DB points elsewhere
    let changed = false;

    for (const raw of images) {
      const web = normalizeProductImagePath(raw);
      const match = web.match(UPLOAD_RE);
      let redoFrom: string | null = null;
      if (OPTIMIZED_RE.test(web)) {
        redoFrom = REDO && match ? findOriginal(match[1]) : null;
        if (!redoFrom) {
          stats.alreadyOptimized++;
          next.push(raw);
          continue;
        }
      }
      if (!match) {
        stats.external++; // http(s) URLs or non-upload paths are left as they are
        next.push(raw);
        continue;
      }
      const abs = redoFrom || findFile(match[1]);
      if (!abs) {
        stats.missing++;
        console.warn(`  missing file: ${web} (${product.productName})`);
        next.push(raw);
        continue;
      }
      if (!APPLY) {
        stats.converted++;
        console.log(`  would ${redoFrom ? "re-convert" : "convert"}: ${web}`);
        next.push(raw);
        continue;
      }
      try {
        const before = fs.statSync(abs).size;
        const optimized = await optimizeImageFile(abs, "products");
        const after = fs.statSync(optimized).size;
        stats.converted++;
        stats.savedBytes += before - after;
        const stored = `/uploads/products/${path.basename(optimized)}`;
        if (redoFrom) {
          const keep = producedFiles(optimized);
          const old = findFile(match[1]);
          if (old) obsolete.push(...imageVariantFiles(old).filter((f) => !keep.has(f)));
        }
        console.log(`  ${web} -> ${stored} (${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB)`);
        next.push(stored);
        changed = true;
      } catch (err) {
        stats.failed++;
        console.error(`  failed: ${web}`, err instanceof Error ? err.message : err);
        next.push(raw);
      }
    }

    if (changed) {
      await ProductModel.updateOne({ _id: product._id }, { $set: { productImages: next } });
      await Promise.all(obsolete.map((f) => fs.promises.unlink(f).catch(() => undefined)));
      stats.products++;
    }
  }

  console.log("\nSummary:", { ...stats, savedMB: +(stats.savedBytes / 1024 / 1024).toFixed(2) });
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
