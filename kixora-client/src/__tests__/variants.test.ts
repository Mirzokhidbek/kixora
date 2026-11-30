import { describe, expect, it } from "vitest";
import {
  availableFor,
  colorsOf,
  discountPercent,
  firstAvailableColor,
  firstAvailableSize,
  sizesFor,
  skuFor,
} from "../lib/stock";
import type { Product } from "../lib/types/product";

const product = {
  productLeftCount: 4,
  productSizeStock: [
    { size: 40, count: 3 },
    { size: 41, count: 1 },
  ],
  productColors: ["Black", "White"],
  productVariants: [
    { sku: "KX-1-BLACK-40", color: "Black", size: 40, stock: 0 },
    { sku: "KX-1-BLACK-41", color: "Black", size: 41, stock: 1 },
    { sku: "KX-1-WHITE-40", color: "White", size: 40, stock: 3 },
  ],
} as unknown as Product;

describe("color variants on the storefront", () => {
  it("lists colors and the sizes made in each color", () => {
    expect(colorsOf(product)).toEqual(["Black", "White"]);
    expect(sizesFor(product, "Black")).toEqual([40, 41]);
    expect(sizesFor(product, "White")).toEqual([40]);
  });

  it("counts stock per color + size, or summed over colors without a color", () => {
    expect(availableFor(product, 40, "Black")).toBe(0);
    expect(availableFor(product, 40, "white")).toBe(3);
    expect(availableFor(product, 41, "White")).toBe(0);
    expect(availableFor(product, 40)).toBe(3);
  });

  it("picks an in-stock color for a size, and an in-stock size for a color", () => {
    expect(firstAvailableColor(product, 40)).toBe("White");
    expect(firstAvailableColor(product)).toBe("Black");
    expect(firstAvailableSize(product, 42, "Black")).toBe(41);
    expect(skuFor(product, 41, "Black")).toBe("KX-1-BLACK-41");
  });

  it("shows a discount only for a real, higher old price", () => {
    expect(discountPercent(90, 120)).toBe(25);
    expect(discountPercent(90, 90)).toBe(0);
    expect(discountPercent(90, undefined)).toBe(0);
  });

  it("products without variants keep the per-size rules", () => {
    const plain = { ...product, productVariants: [] } as unknown as Product;
    expect(availableFor(plain, 40, "Black")).toBe(3);
    expect(colorsOf(plain)).toEqual(["Black", "White"]);
    expect(firstAvailableColor(plain, 40)).toBe("Black");
  });
});
