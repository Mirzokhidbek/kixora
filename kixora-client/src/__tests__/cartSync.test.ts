import { describe, expect, it } from "vitest";
import { reconcileCart } from "../app/hooks/useBasket";
import type { CartItem } from "../lib/types/cart";
import { ProductCollection, ProductSize, ProductStatus } from "../lib/enums/common.enum";
import type { Product } from "../lib/types/product";

function makeProduct(overrides: Partial<Product> & { _id: string }): Product {
  return {
    productStatus: ProductStatus.PROCESS,
    productCollection: ProductCollection.RUNNING,
    productName: "Kixora Runner",
    productPrice: 120,
    productLeftCount: 10,
    productSizeStock: [
      { size: 41, count: 4 },
      { size: 42, count: 6 },
    ],
    productSizes: [41, 42],
    productColors: ["Black"],
    productSize: ProductSize.NORMAL,
    productVolume: 1,
    productDesc: "",
    productImages: ["/uploads/products/runner.png"],
    productViews: 0,
    ratingAvg: 0,
    reviewCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("reconcileCart real-time catalog sync", () => {
  it("updates prices, removes paused or deleted products, and caps quantity by live EU size stock", async () => {
    const initialCart: CartItem[] = [
      {
        _id: "p_price_up",
        cartItemId: "p_price_up_42_Black",
        quantity: 1,
        name: "Kixora Runner",
        price: 120,
        image: "/uploads/products/runner.png",
        size: 42,
        color: "Black",
      },
      {
        _id: "p_paused",
        cartItemId: "p_paused_41_Black",
        quantity: 1,
        name: "Paused Sneaker",
        price: 95,
        image: "/uploads/products/paused.png",
        size: 41,
        color: "Black",
      },
      {
        _id: "p_deleted",
        cartItemId: "p_deleted_42_White",
        quantity: 1,
        name: "Deleted Boot",
        price: 180,
        image: "/uploads/products/deleted.png",
        size: 42,
        color: "White",
      },
      {
        _id: "p_low_stock",
        cartItemId: "p_low_stock_42_Black",
        quantity: 5,
        name: "Limited Drops",
        price: 150,
        image: "/uploads/products/limited.png",
        size: 42,
        color: "Black",
      },
      {
        _id: "p_soldout_size",
        cartItemId: "p_soldout_size_41_Black",
        quantity: 2,
        name: "Soldout Size Shoe",
        price: 110,
        image: "/uploads/products/soldout.png",
        size: 41,
        color: "Black",
      },
    ];

    const liveBatch: Product[] = [
      makeProduct({ _id: "p_price_up", productName: "Kixora Runner", productPrice: 145 }),
      makeProduct({ _id: "p_paused", productName: "Paused Sneaker", productStatus: ProductStatus.PAUSE }),
      makeProduct({
        _id: "p_low_stock",
        productName: "Limited Drops",
        productPrice: 150,
        productLeftCount: 2,
        productSizeStock: [{ size: 42, count: 2 }],
      }),
      makeProduct({
        _id: "p_soldout_size",
        productName: "Soldout Size Shoe",
        productPrice: 110,
        productLeftCount: 3,
        productSizeStock: [
          { size: 41, count: 0 },
          { size: 42, count: 3 },
        ],
      }),
    ];

    const result = await reconcileCart(initialCart, async () => liveBatch);

    expect(result.items.map((item) => item._id)).toEqual(["p_price_up", "p_low_stock"]);
    expect(result.items[0].price).toBe(145);
    expect(result.items[0].maxQuantity).toBe(6);
    expect(result.items[1].quantity).toBe(2);
    expect(result.items[1].maxQuantity).toBe(2);

    expect(result.notes.some((n) => n.includes("Kixora Runner") && n.includes("145.00"))).toBe(true);
    expect(result.notes.some((n) => n.includes("Paused Sneaker") && n.includes("no longer available"))).toBe(true);
    expect(result.notes.some((n) => n.includes("Deleted Boot") && n.includes("no longer available"))).toBe(true);
    expect(result.notes.some((n) => n.includes("Only 2 of \"Limited Drops\"") && n.includes("quantity reduced"))).toBe(true);
    expect(result.notes.some((n) => n.includes("Soldout Size Shoe") && n.includes("sold out"))).toBe(true);
  });

  it("returns unchanged state cleanly on empty cart without calling batch API", async () => {
    let called = false;
    const result = await reconcileCart([], async () => {
      called = true;
      return [];
    });

    expect(called).toBe(false);
    expect(result).toEqual({ items: [], notes: [] });
  });
});
