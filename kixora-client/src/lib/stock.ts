import type { Product, ProductVariant } from "./types/product";

type StockFields = Pick<Product, "productLeftCount" | "productSizeStock"> & {
  productVariants?: ProductVariant[];
  productSizes?: number[];
  productColors?: string[];
};

const sameColor = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** Products sold per color + size (each with its own SKU and stock) */
export const hasVariants = (product: StockFields) => Boolean(product.productVariants?.length);

/** Colors the product is offered in (variants first, then the plain color list) */
export function colorsOf(product: StockFields): string[] {
  if (hasVariants(product)) {
    const colors: string[] = [];
    for (const v of product.productVariants!) if (!colors.some((c) => sameColor(c, v.color))) colors.push(v.color);
    return colors;
  }
  return product.productColors || [];
}

/** Sizes offered in a color (all offered sizes when the product has no variants) */
export function sizesFor(product: StockFields, color?: string): number[] {
  if (hasVariants(product)) {
    return product
      .productVariants!.filter((v) => !color || sameColor(v.color, color))
      .map((v) => v.size)
      .filter((s, i, all) => all.indexOf(s) === i)
      .sort((a, b) => a - b);
  }
  return product.productSizeStock?.length ? product.productSizeStock.map((s) => s.size) : product.productSizes || [];
}

/**
 * How many pairs can be bought for a size (and color). Variant products count each
 * color + size separately; per-size products each size; otherwise the total applies.
 */
export function availableFor(product: StockFields, size?: number, color?: string): number {
  if (hasVariants(product)) {
    const pool = product.productVariants!.filter((v) => v.size === size && (!color || sameColor(v.color, color)));
    return color ? pool[0]?.stock ?? 0 : pool.reduce((sum, v) => sum + v.stock, 0);
  }
  if (product.productSizeStock?.length) {
    return product.productSizeStock.find((s) => s.size === size)?.count ?? 0;
  }
  return Math.max(0, product.productLeftCount ?? 0);
}

/**
 * Picks the first EU size that currently has stock > 0 (in the given color, if any),
 * falling back to the product's listed sizes or default EU 42.
 */
export function firstAvailableSize(product: StockFields, fallback: number = 42, color?: string): number {
  if (hasVariants(product)) {
    const sizes = sizesFor(product, color);
    return sizes.find((s) => availableFor(product, s, color) > 0) ?? sizes[0] ?? fallback;
  }
  if (product.productSizeStock?.length) {
    const firstInStock = product.productSizeStock.find((s) => s.count > 0);
    if (firstInStock) return firstInStock.size;
  }
  if (product.productSizes?.length) {
    return product.productSizes[0];
  }
  return fallback;
}

/** First color that has this size (or anything) in stock; the first color otherwise */
export function firstAvailableColor(product: StockFields, size?: number): string | undefined {
  const colors = colorsOf(product);
  if (!hasVariants(product)) return colors[0];
  const inStock = colors.find((c) =>
    size !== undefined ? availableFor(product, size, c) > 0 : sizesFor(product, c).some((s) => availableFor(product, s, c) > 0)
  );
  return inStock ?? colors[0];
}

/** SKU of the chosen variant (undefined for products without variants) */
export function skuFor(product: StockFields, size?: number, color?: string): string | undefined {
  return product.productVariants?.find((v) => v.size === size && sameColor(v.color, color))?.sku;
}

/** "-25%" style discount when an old price is set and higher than the price, else 0 */
export function discountPercent(price: number, compareAtPrice?: number | null): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round((1 - price / compareAtPrice) * 100);
}
