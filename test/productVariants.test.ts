import { test } from "node:test";
import assert from "node:assert/strict";
import {
  colorCode,
  deriveFromVariants,
  discountPercent,
  findVariant,
  normalizeVariants,
} from "../src/libs/productVariants";
import { productCreateSchema, productUpdateSchema } from "../src/validators/admin.validator";
import { mergeOrderLinesBySize } from "../src/libs/orderRules";

const ID = "64b0000000000000000abc12";

test("SKUs: product id + color code + size, unique even when color codes clash", () => {
  const v = normalizeVariants(ID, [
    { color: "Black", size: 40, stock: 2 },
    { color: "  black ", size: 41, stock: 1 },
    { color: "Blackout", size: 40, stock: 0 },
    { color: "Sand / Gum", size: 42, stock: 3 },
  ]);
  assert.deepEqual(
    v.map((x) => x.sku),
    ["KX-0ABC12-BLACK-40", "KX-0ABC12-BLACK-41", "KX-0ABC12-BLACK2-40", "KX-0ABC12-SANDG-42"]
  );
  assert.equal(v[1].color, "black", "spaces trimmed, spelling kept");
  assert.equal(colorCode("!!"), "COLOR");
});

test("existing SKUs are kept and never duplicated", () => {
  const v = normalizeVariants(ID, [
    { color: "Red", size: 40, stock: 1, sku: "KX-0ABC12-RED-41" },
    { color: "Red", size: 41, stock: 1 },
  ]);
  assert.equal(v[0].sku, "KX-0ABC12-RED-41");
  assert.equal(v[1].sku, "KX-0ABC12-RED-41-2");
});

test("colors, sizes, per-size stock and total are derived from variants", () => {
  const v = normalizeVariants(ID, [
    { color: "White", size: 41, stock: 2 },
    { color: "Black", size: 40, stock: 1 },
    { color: "White", size: 40, stock: 3 },
    { color: "black", size: 42, stock: 0 },
  ]);
  assert.deepEqual(deriveFromVariants(v), {
    productColors: ["White", "Black"],
    productSizes: [40, 41, 42],
    productSizeStock: [
      { size: 40, count: 4 },
      { size: 41, count: 2 },
      { size: 42, count: 0 },
    ],
    productLeftCount: 6,
  });
});

test("finding the customer's variant: color needed only when there are several", () => {
  const two = normalizeVariants(ID, [
    { color: "White", size: 40, stock: 1 },
    { color: "Black", size: 40, stock: 1 },
  ]);
  assert.equal(findVariant(two, 40, "black")?.color, "Black", "case-insensitive");
  assert.equal(findVariant(two, 40), null, "two colors: must choose");
  assert.equal(findVariant(two, 41, "Black"), null, "size not made");
  assert.equal(findVariant(two, undefined, "Black"), null, "size required");
  const one = normalizeVariants(ID, [{ color: "Olive", size: 43, stock: 1 }]);
  assert.equal(findVariant(one, 43)?.color, "Olive");
});

test("discount only for a real, higher old price", () => {
  assert.equal(discountPercent(90, 120), 25);
  assert.equal(discountPercent(90, 90), 0);
  assert.equal(discountPercent(90, null), 0);
  assert.equal(discountPercent(90, 60), 0);
});

test("admin form: variants parsed from 'Color:size:stock' text; duplicates and bad old price rejected", () => {
  const base = { productName: "Runner", productPrice: "90", productCollection: "RUNNING" };
  const ok = productCreateSchema.parse({ ...base, productVariants: "Black:40:2, White:41:3", productCompareAtPrice: "120" });
  assert.equal(ok.productLeftCount, 5);
  assert.deepEqual(ok.productVariants?.map((v) => [v.color, v.size, v.stock]), [
    ["Black", 40, 2],
    ["White", 41, 3],
  ]);
  assert.equal(ok.productCompareAtPrice, 120);

  assert.equal(productCreateSchema.safeParse({ ...base, productVariants: "Black:40:2, black:40:1" }).success, false);
  assert.equal(productCreateSchema.safeParse({ ...base, productVariants: "Black:40:2", productCompareAtPrice: "80" }).success, false);
  assert.equal(productUpdateSchema.safeParse({ productPrice: 90, productCompareAtPrice: 70 }).success, false);
  assert.equal(productUpdateSchema.parse({ productCompareAtPrice: "" }).productCompareAtPrice, null, "empty clears it");
});

test("order lines: two colors of one size stay separate, same color merges", () => {
  const merged = mergeOrderLinesBySize([
    { productId: "p", itemQuantity: 1, itemSize: 40, itemColor: "Black" },
    { productId: "p", itemQuantity: 2, itemSize: 40, itemColor: "black" },
    { productId: "p", itemQuantity: 1, itemSize: 40, itemColor: "White" },
  ]);
  assert.deepEqual(
    merged.map((l) => [l.itemColor, l.itemQuantity]),
    [
      ["Black", 3],
      ["White", 1],
    ]
  );
});
