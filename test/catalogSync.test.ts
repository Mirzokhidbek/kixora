import { test, mock } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { env } from "../src/libs/config";
import { normalizeProductImagePath, resolveStoredPath } from "../src/libs/uploader";
import aiService from "../src/services/AI.service";
import { CatalogSyncService } from "../src/services/CatalogSync.service";
import ProductService from "../src/services/Product.service";
import ProductModel from "../src/models/Product.model";
import { ProductCollection, ProductStatus } from "../src/libs/enums/product.enum";

test("normalizeProductImagePath and resolveStoredPath keep upload paths cross-platform safe", () => {
  assert.equal(
    normalizeProductImagePath("public\\uploads\\products\\shoe-alpha.webp"),
    "/uploads/products/shoe-alpha.webp"
  );
  assert.equal(
    normalizeProductImagePath("/public/uploads/products/shoe-alpha.webp"),
    "/uploads/products/shoe-alpha.webp"
  );
  assert.equal(
    normalizeProductImagePath("uploads/members/avatar.png"),
    "/uploads/members/avatar.png"
  );

  const expectedAbs = path.join(env.uploadDir, "products", "shoe-alpha.webp");
  assert.equal(resolveStoredPath("/uploads/products/shoe-alpha.webp"), expectedAbs);
  assert.equal(resolveStoredPath("public\\uploads\\products\\shoe-alpha.webp"), expectedAbs);
});

test("CatalogSyncService bumps monotonic catalogVersion and dispatches upsert vs delete", async () => {
  const calls: Array<{ type: "upsert" | "delete"; arg: unknown }> = [];
  const syncService = new CatalogSyncService({
    syncProductUpsert: async (product: Record<string, unknown>) => {
      calls.push({ type: "upsert", arg: product._id });
      return true;
    },
    syncProductDelete: async (productId: string) => {
      calls.push({ type: "delete", arg: productId });
      return true;
    },
  });

  const v0 = syncService.getCatalogVersion();
  const v1 = syncService.notifyCatalogChanged({
    _id: "64b000000000000000000011",
    productStatus: ProductStatus.PROCESS,
    productName: "AeroRun Pro",
  });
  const v2 = syncService.notifyCatalogChanged({
    _id: "64b000000000000000000011",
    productStatus: ProductStatus.PAUSE,
    productName: "AeroRun Pro",
  });

  await Promise.resolve();

  assert.equal(v1, v0 + 1);
  assert.equal(v2, v1 + 1);
  assert.equal(syncService.getCatalogVersion(), v2);
  assert.deepEqual(calls, [
    { type: "upsert", arg: "64b000000000000000000011" },
    { type: "delete", arg: "64b000000000000000000011" },
  ]);
});

test("ProductService.createNewProduct succeeds even when AI webhook fails", async () => {
  const failingSync = new CatalogSyncService({
    syncProductUpsert: async () => {
      throw new Error("ECONNREFUSED 127.0.0.1:8001");
    },
    syncProductDelete: async () => {
      throw new Error("ECONNREFUSED 127.0.0.1:8001");
    },
  });

  const createMock = mock.method(ProductModel as any, "create", async (doc: Record<string, unknown>) => ({
    toObject: () => ({ _id: "64b000000000000000000099", ...doc }),
  }));

  try {
    const productSvc = new ProductService(failingSync);
    const created = await productSvc.createNewProduct({
      productName: "Resilient Sneaker",
      productCollection: ProductCollection.SNEAKERS,
      productPrice: 129,
      productLeftCount: 8,
      productStatus: ProductStatus.PROCESS,
      productColors: ["White", "Black"],
      productImages: ["public\\uploads\\products\\resilient.jpg"],
    });

    assert.equal(String(created._id), "64b000000000000000000099");
    assert.deepEqual(created.productImages, ["/uploads/products/resilient.jpg"]);
    assert.equal(failingSync.getCatalogVersion() >= 2, true);
  } finally {
    createMock.mock.restore();
  }
});

test("aiService webhook helpers fail soft on network error and forward X-Internal-Secret", async () => {
  const seenHeaders: string[] = [];
  const fetchMock = mock.method(
    globalThis,
    "fetch",
    async (_input: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      seenHeaders.push(headers["X-Internal-Secret"] || "");
      throw new Error("Simulated offline FastAPI");
    }
  );

  try {
    const upsertOk = await aiService.syncProductUpsert({ _id: "abc", productStatus: "PROCESS" });
    const deleteOk = await aiService.syncProductDelete("abc");
    assert.equal(upsertOk, false);
    assert.equal(deleteOk, false);
    assert.equal(seenHeaders.length, 2);
    assert.ok(seenHeaders[0].length > 0);
    assert.equal(seenHeaders[0], seenHeaders[1]);
  } finally {
    fetchMock.mock.restore();
  }
});
