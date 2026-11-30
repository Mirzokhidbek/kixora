import defaultAiService from "./AI.service";

export interface CatalogSyncAIClient {
  syncProductUpsert: (product: Record<string, unknown>) => Promise<boolean>;
  syncProductDelete: (productId: string) => Promise<boolean>;
}

/**
 * Coordinates monotonic catalog versioning for frontend freshness detection
 * and non-blocking event-driven ChromaDB updates in FastAPI.
 */
export class CatalogSyncService {
  private catalogVersion: number = Date.now();

  constructor(private readonly aiClient: CatalogSyncAIClient = defaultAiService) {}

  public getCatalogVersion(): number {
    return this.catalogVersion;
  }

  public bumpCatalogVersion(): number {
    this.catalogVersion = Math.max(Date.now(), this.catalogVersion + 1);
    return this.catalogVersion;
  }

  /**
   * Bumps local `catalogVersion` and fires a non-blocking single-product webhook
   * to FastAPI (`POST /upsert` for `PROCESS`, `DELETE /:id` for `PAUSE` / `DELETE`).
   * Never blocks or throws into the Admin CRUD path if FastAPI is offline.
   */
  public notifyCatalogChanged(product: any): number {
    const version = this.bumpCatalogVersion();
    if (!product || typeof product !== "object") return version;

    const plain: Record<string, unknown> =
      typeof product.toObject === "function" ? product.toObject() : { ...product };
    const productId = String(plain._id || plain.id || "").trim();
    if (!productId) return version;

    const normalizedPayload: Record<string, unknown> = {
      ...plain,
      _id: productId,
    };

    const status = String(plain.productStatus || "").toUpperCase();
    if (status === "PROCESS") {
      void this.aiClient.syncProductUpsert(normalizedPayload).catch(() => false);
    } else if (status === "PAUSE" || status === "DELETE") {
      void this.aiClient.syncProductDelete(productId).catch(() => false);
    }

    return version;
  }
}

export default new CatalogSyncService();
