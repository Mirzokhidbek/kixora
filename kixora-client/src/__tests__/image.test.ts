import { describe, expect, it } from "vitest";
import {
  getImageUrl,
  resolveProductImage,
  handleProductImageError,
  productImageSrcSet,
  PRODUCT_PLACEHOLDER_IMAGE,
} from "../lib/image";
import { serverApi } from "../lib/config";
import { mapAIProductToProduct } from "../features/ai-assistant/api/aiAgentService";

describe("getImageUrl", () => {
  it("maps stored upload paths to the API", () => {
    expect(getImageUrl("public/uploads/products/a.jpg")).toBe(`${serverApi}/uploads/products/a.jpg`);
  });
  it("keeps bundled static assets local", () => {
    expect(getImageUrl("/img/kixora/logo.png")).toBe("/img/kixora/logo.png");
  });
  it("passes external URLs through", () => {
    expect(getImageUrl("https://cdn.example.com/x.png")).toBe("https://cdn.example.com/x.png");
  });
  it("returns empty string for empty input", () => {
    expect(getImageUrl("")).toBe("");
    expect(getImageUrl(undefined)).toBe("");
  });
});

describe("resolveProductImage", () => {
  it("returns full http://, https://, and data: URLs as-is", () => {
    expect(resolveProductImage("https://cdn.example.com/shoe.png")).toBe("https://cdn.example.com/shoe.png");
    expect(resolveProductImage("http://assets.example.com/shoe.png")).toBe("http://assets.example.com/shoe.png");
    expect(resolveProductImage("data:image/png;base64,iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
  });

  it("normalizes backslashes and strips duplicate leading slashes cleanly", () => {
    expect(resolveProductImage("public\\uploads\\products\\shoe.png")).toBe(
      `${serverApi}/uploads/products/shoe.png`
    );
    expect(resolveProductImage("///uploads//products\\shoe.png")).toBe(
      `${serverApi}/uploads/products/shoe.png`
    );
    expect(resolveProductImage("/public//uploads/products/shoe.png")).toBe(
      `${serverApi}/uploads/products/shoe.png`
    );
  });

  it("keeps bundled /img/kixora assets local and resolves empty input to neutral studio SVG placeholder", () => {
    expect(PRODUCT_PLACEHOLDER_IMAGE).toBe("/img/kixora/shoe-placeholder.svg");
    expect(resolveProductImage("/img/kixora/running.jpg")).toBe("/img/kixora/running.jpg");
    expect(resolveProductImage("")).toBe(PRODUCT_PLACEHOLDER_IMAGE);
    expect(resolveProductImage("   ")).toBe(PRODUCT_PLACEHOLDER_IMAGE);
    expect(resolveProductImage(undefined)).toBe(PRODUCT_PLACEHOLDER_IMAGE);
    expect(resolveProductImage(null)).toBe(PRODUCT_PLACEHOLDER_IMAGE);
  });

  it("applies fallback placeholder via handleProductImageError once without looping", () => {
    const mockImg = { src: "http://localhost:3001/uploads/products/missing.png", dataset: {} as Record<string, string> };
    handleProductImageError({ currentTarget: mockImg as unknown as HTMLImageElement });
    expect(mockImg.src).toBe(PRODUCT_PLACEHOLDER_IMAGE);
    expect(mockImg.dataset.fallbackApplied).toBe("true");

    // Second error call does not overwrite src again
    mockImg.src = "custom";
    handleProductImageError({ currentTarget: mockImg as unknown as HTMLImageElement });
    expect(mockImg.src).toBe("custom");
  });
});

describe("optimized image sizes", () => {
  const optimized = "/uploads/products/123_abc_w1600.webp";

  it("picks a smaller variant for optimized uploads", () => {
    expect(getImageUrl(optimized, 480)).toBe(`${serverApi}/uploads/products/123_abc_w480.webp`);
    expect(resolveProductImage(optimized, undefined, 960)).toBe(`${serverApi}/uploads/products/123_abc_w960.webp`);
  });

  it("leaves older single-file images unchanged", () => {
    expect(getImageUrl("public/uploads/products/a.png", 480)).toBe(`${serverApi}/uploads/products/a.png`);
    expect(resolveProductImage("", undefined, 480)).toBe(PRODUCT_PLACEHOLDER_IMAGE);
  });

  it("builds srcset only for optimized uploads", () => {
    expect(productImageSrcSet(optimized)).toBe(
      `${serverApi}/uploads/products/123_abc_w480.webp 480w, ` +
        `${serverApi}/uploads/products/123_abc_w960.webp 960w, ` +
        `${serverApi}/uploads/products/123_abc_w1600.webp 1600w`
    );
    expect(productImageSrcSet("/uploads/products/a.png")).toBeUndefined();
  });

  it("uses the real width for photos smaller than 1600px", () => {
    const small = "/uploads/products/9_x_w698.webp";
    expect(productImageSrcSet(small)).toBe(
      `${serverApi}/uploads/products/9_x_w480.webp 480w, ${serverApi}/uploads/products/9_x_w698.webp 698w`
    );
    expect(getImageUrl(small, 480)).toBe(`${serverApi}/uploads/products/9_x_w480.webp`);
    expect(getImageUrl(small, 960)).toBe(`${serverApi}/uploads/products/9_x_w698.webp`);
    expect(getImageUrl("/uploads/products/tiny_w300.webp", 480)).toBe(`${serverApi}/uploads/products/tiny_w300.webp`);
    expect(productImageSrcSet(undefined)).toBeUndefined();
  });
});

describe("mapAIProductToProduct", () => {
  it("preserves non-empty productImages and normalizes backslashes", () => {
    const product = mapAIProductToProduct({
      id: "prod_1",
      productName: "Nike Dunk Low",
      productPrice: 134,
      productCollection: "SNEAKERS",
      productImages: ["public\\uploads\\products\\1.png", "", "  "],
    });
    expect(product._id).toBe("prod_1");
    expect(product.productImages).toEqual(["public/uploads/products/1.png"]);
  });

  it("falls back to image_url when productImages is empty or blank", () => {
    const product = mapAIProductToProduct({
      _id: "prod_2",
      productName: "Air ZoomX",
      productPrice: 160,
      productCollection: "RUNNING",
      productImages: ["", "   "],
      image_url: "https://cdn.example.com/zoomx.png",
    });
    expect(product.productImages).toEqual(["https://cdn.example.com/zoomx.png"]);
  });

  it("always guarantees a non-empty placeholder productImages array", () => {
    const product = mapAIProductToProduct({
      id: "prod_3",
      productName: "Fallback Runner",
      productPrice: 99,
      productCollection: "RUNNING",
      productImages: [],
    });
    expect(product.productImages).toEqual([PRODUCT_PLACEHOLDER_IMAGE]);
  });
});
