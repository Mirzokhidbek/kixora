/**
 * One-off migration: gives products with per-size stock color + size variants.
 *
 *   npm run products:variants                    -> dry run: lists what would change
 *   npm run products:variants -- --apply         -> writes the variants
 *   npm run products:variants -- --apply --down  -> removes all variants again
 *
 * The existing per-size stock goes to the product's FIRST color. Its other colors get
 * variants with 0 stock (shown as sold out) so no color disappears from the store; the
 * admin then fills in their real stock. Totals stay exactly the same.
 * Products that only have a total (no per-size stock) are left unchanged.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../libs/config";
import { deriveFromVariants, normalizeVariants, type VariantInput } from "../libs/productVariants";

const APPLY = process.argv.includes("--apply");
const DOWN = process.argv.includes("--down");

type RawProduct = {
  _id: mongoose.Types.ObjectId;
  productName: string;
  productColors?: string[];
  productSizeStock?: { size: number; count: number }[];
  productLeftCount?: number;
  productVariants?: unknown[];
};

async function main() {
  await mongoose.connect(env.mongoUrl);
  const products = mongoose.connection.collection<RawProduct>("products");
  console.log(APPLY ? "APPLY" : "DRY RUN (add --apply to make changes)", DOWN ? "· removing variants" : "");

  if (DOWN) {
    const filter = { "productVariants.0": { $exists: true } };
    console.log(`  ${await products.countDocuments(filter)} product(s) have variants`);
    if (APPLY) await products.updateMany(filter, { $set: { productVariants: [] } });
    await mongoose.disconnect();
    return;
  }

  const todo = await products
    .find({ "productSizeStock.0": { $exists: true }, "productVariants.0": { $exists: false } })
    .toArray();
  let skipped = 0;

  for (const p of todo) {
    const colors = (p.productColors || []).map((c) => c.trim()).filter(Boolean);
    const [first, ...others] = colors.length ? colors : ["Default"];
    const sizeStock = p.productSizeStock || [];
    const input: VariantInput[] = [
      ...sizeStock.map((s) => ({ color: first, size: s.size, stock: s.count })),
      ...others.flatMap((color) => sizeStock.map((s) => ({ color, size: s.size, stock: 0 }))),
    ];
    const variants = normalizeVariants(String(p._id), input);
    const derived = deriveFromVariants(variants);

    if (derived.productLeftCount !== (p.productLeftCount ?? derived.productLeftCount)) {
      // per-size stock and total disagree already: do not guess, report it
      skipped++;
      console.warn(`  ! ${p.productName}: size stock sums to ${derived.productLeftCount} but total is ${p.productLeftCount}; skipped`);
      continue;
    }
    console.log(`  ${p.productName}: ${variants.length} variants (${first}: ${derived.productLeftCount} pairs; ${others.length} other color(s) at 0)`);
    if (APPLY) {
      await products.updateOne({ _id: p._id }, { $set: { productVariants: variants, ...derived } });
    }
  }

  const untracked = await products.countDocuments({ "productSizeStock.0": { $exists: false } });
  console.log(`\n${todo.length - skipped} product(s) ${APPLY ? "migrated" : "to migrate"}, ${skipped} skipped, ${untracked} without size stock left unchanged`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
