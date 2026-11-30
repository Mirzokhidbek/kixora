/**
 * Product variants: one row per (color, EU size) with its own SKU and stock.
 * Pure functions (no DB) so the rules are unit-testable.
 *
 * When a product has variants they are the source of truth, and these fields are derived
 * from them so existing readers (catalog, filters, AI agent) keep working:
 *   productColors    = colors in the order the admin listed them
 *   productSizes     = every size offered in any color
 *   productSizeStock = stock per size summed over colors
 *   productLeftCount = total stock
 * Products without variants keep the older size-only / total-only stock.
 */
export interface ProductVariant {
  sku: string;
  color: string;
  size: number;
  stock: number;
}

export type VariantInput = { color: string; size: number; stock: number; sku?: string };

/** "Black" -> "BLACK", "Sand / Gum" -> "SANDG" (used inside SKUs) */
export function colorCode(color: string): string {
  return color.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || "COLOR";
}

/** Same color regardless of case/extra spaces ("black " == "Black") */
export const sameColor = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Cleans admin input and gives every variant a SKU: KX-<last 6 of product id>-<COLOR>-<size>.
 * Kept SKUs stay as they are; two colors with the same code get -2, -3 suffixes.
 */
export function normalizeVariants(productId: string, input: VariantInput[]): ProductVariant[] {
  const idPart = String(productId).slice(-6).toUpperCase();
  const used = new Set<string>();
  const codeByColor = new Map<string, string>();

  const rows = input.map((v) => ({ ...v, color: v.color.trim().replace(/\s+/g, " "), stock: Math.max(0, Math.floor(v.stock)) }));
  rows.forEach((v) => v.sku && used.add(v.sku));

  return rows.map((v) => {
    if (v.sku) return { sku: v.sku, color: v.color, size: v.size, stock: v.stock };
    const key = v.color.toLowerCase();
    if (!codeByColor.has(key)) {
      const base = colorCode(v.color);
      const taken = new Set(codeByColor.values());
      let code = base;
      for (let n = 2; taken.has(code); n++) code = `${base}${n}`;
      codeByColor.set(key, code);
    }
    let sku = `KX-${idPart}-${codeByColor.get(key)}-${v.size}`;
    for (let n = 2; used.has(sku); n++) sku = `KX-${idPart}-${codeByColor.get(key)}-${v.size}-${n}`;
    used.add(sku);
    return { sku, color: v.color, size: v.size, stock: v.stock };
  });
}

/** Fields derived from the variants (see module comment) */
export function deriveFromVariants(variants: ProductVariant[]) {
  const colors: string[] = [];
  for (const v of variants) if (!colors.some((c) => sameColor(c, v.color))) colors.push(v.color);

  const bySize = new Map<number, number>();
  for (const v of variants) bySize.set(v.size, (bySize.get(v.size) || 0) + v.stock);
  const productSizeStock = [...bySize.entries()].sort((a, b) => a[0] - b[0]).map(([size, count]) => ({ size, count }));

  return {
    productColors: colors,
    productSizes: productSizeStock.map((s) => s.size),
    productSizeStock,
    productLeftCount: productSizeStock.reduce((sum, s) => sum + s.count, 0),
  };
}

/** The variant a customer picked; with a single color the color may be omitted */
export function findVariant(variants: ProductVariant[], size?: number, color?: string): ProductVariant | null {
  if (size === undefined) return null;
  const colors = deriveFromVariants(variants).productColors;
  const wanted = color ?? (colors.length === 1 ? colors[0] : undefined);
  if (!wanted) return null;
  return variants.find((v) => v.size === size && sameColor(v.color, wanted)) || null;
}

/** Discount shown on the storefront, e.g. 120 -> 90 = 25 (%). 0 when there is no real "old price". */
export function discountPercent(price: number, compareAtPrice?: number | null): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round((1 - price / compareAtPrice) * 100);
}

/**
 * Pairs that can be bought now for an optional size / color (used by stock alerts).
 * Variant products count per color + size; per-size products per size; otherwise the total.
 */
export function availableStock(
  product: {
    productVariants?: ProductVariant[];
    productSizeStock?: { size: number; count: number }[];
    productLeftCount?: number;
  },
  size?: number | null,
  color?: string | null
): number {
  if (product.productVariants?.length) {
    return product.productVariants
      .filter((v) => (size == null || v.size === size) && (color == null || sameColor(v.color, color)))
      .reduce((sum, v) => sum + v.stock, 0);
  }
  if (size != null && product.productSizeStock?.length) {
    return product.productSizeStock.find((s) => s.size === size)?.count ?? 0;
  }
  return Math.max(0, product.productLeftCount ?? 0);
}
