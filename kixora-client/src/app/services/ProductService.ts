/**
 * ============================================================================
 * ProductService.ts - Client API Service for Menu & Product Operations
 * ============================================================================
 * Handles fetching product listings, filtering by category, search queries,
 * sorting, pagination, and fetching detailed product info by ID.
 */

import { httpClient } from "../../lib/api/httpClient";
import type { AISearchResponse, Product, ProductInquiry } from "../../lib/types/product";
import type { MyReviewState, ProductReview, ProductReviewsPage, ReviewInput } from "../../lib/types/review";

export class ProductService {
  /** Current price/stock for bag items; products no longer sold are simply absent */
  public async getProductsBatch(ids: string[]): Promise<Product[]> {
    const result = await httpClient.get<Product[]>("/product/batch", { params: { ids: ids.join(",") } });
    return result.data;
  }

  /** Lightweight catalog mutation timestamp check so focused tabs detect Admin edits */
  public async getCatalogVersion(): Promise<number | null> {
    try {
      const result = await httpClient.get<{ catalogVersion?: number }>("/product/version");
      return typeof result.data?.catalogVersion === "number" ? result.data.catalogVersion : null;
    } catch {
      return null;
    }
  }

  // ---------- Likes (account wishlist) ----------
  public async getLikedProducts(): Promise<Product[]> {
    const result = await httpClient.get<Product[]>("/product/liked");
    return result.data;
  }

  /** Merges a guest wishlist into the account; returns the account's liked products */
  public async syncLikes(productIds: string[]): Promise<Product[]> {
    const result = await httpClient.post<Product[]>("/product/liked/sync", { productIds });
    return result.data;
  }

  public async likeProduct(productId: string): Promise<{ liked: boolean; productLikes: number }> {
    const result = await httpClient.post<{ liked: boolean; productLikes: number }>(`/product/${productId}/like`, {});
    return result.data;
  }

  public async unlikeProduct(productId: string): Promise<{ liked: boolean; productLikes: number }> {
    const result = await httpClient.delete<{ liked: boolean; productLikes: number }>(`/product/${productId}/like`);
    return result.data;
  }

  // ---------- Reviews ----------
  public async getReviews(productId: string, page = 1, limit = 5): Promise<ProductReviewsPage> {
    const result = await httpClient.get<ProductReviewsPage>(`/product/${productId}/reviews`, {
      params: { page, limit },
    });
    return result.data;
  }

  public async getMyReview(productId: string): Promise<MyReviewState> {
    const result = await httpClient.get<MyReviewState>(`/product/${productId}/reviews/me`);
    return result.data;
  }

  public async saveMyReview(productId: string, input: ReviewInput): Promise<ProductReview> {
    const result = await httpClient.put<ProductReview>(`/product/${productId}/reviews/me`, input);
    return result.data;
  }

  public async deleteMyReview(productId: string): Promise<void> {
    await httpClient.delete(`/product/${productId}/reviews/me`);
  }

  /**
   * AI Semantic Natural Language Search via Gemini AI
   * @param query - Free text user prompt in Uzbek, English, or Russian
   * @returns Intent extraction, recommendation and matched products
   */
  public async aiSearchProducts(query: string): Promise<AISearchResponse> {
    const result = await httpClient.post<any>("/product/ai-search", { query });
    const data = result.data || {};
    return {
      query: data.query || query,
      products: Array.isArray(data.products) ? data.products : [],
      intent: {
        recommendation: data.intent?.recommendation || "Here are our top recommended footwear styles for you.",
        collection: data.intent?.collection || null,
        color: data.intent?.color || null,
        keywords: Array.isArray(data.intent?.keywords) ? data.intent.keywords : [],
      },
    };
  }

  /**
   * Fetch paginated list of products with optional search and category filters.
   * @param inquiry - Query options: page, limit, order, category, search
   * @returns List of matching Product objects
   */
  public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {
    return (await this.getProductsPage(inquiry)).products;
  }

  /** Products plus the total match count (from the X-Total-Count header) for pagination */
  public async getProductsPage(inquiry: ProductInquiry): Promise<{ products: Product[]; total: number }> {
    try {
      const params: Record<string, any> = {
        order: inquiry.order || "createdAt",
        page: inquiry.page,
        limit: inquiry.limit,
      };
      if (inquiry.productCollection) params.productCollection = inquiry.productCollection;
      if (inquiry.search) params.search = inquiry.search;
      if (inquiry.size) params.size = inquiry.size;
      if (inquiry.color) params.color = inquiry.color;
      if (inquiry.minPrice !== undefined) params.minPrice = inquiry.minPrice;
      if (inquiry.maxPrice !== undefined) params.maxPrice = inquiry.maxPrice;

      const result = await httpClient.get<Product[]>("/product/all", { params });
      const products: Product[] = Array.isArray(result.data) ? result.data : [];
      const header = Number(result.headers["x-total-count"]);
      return { products, total: Number.isFinite(header) ? header : products.length };
    } catch (err) {
      console.log("Error, getProducts:", err);
      return { products: [], total: 0 };
    }
  }

  /**
   * Fetch a single product by MongoDB ObjectId and increments view counter.
   * @param productId - MongoDB ObjectId string
   * @returns Detailed Product object
   */
  public async getProduct(productId: string): Promise<Product> {
    try {
      const result = await httpClient.get<Product>(`/product/${productId}`);
      return result.data;
    } catch (err) {
      console.log("Error, getProduct:", err);
      throw err;
    }
  }
}

export const productService = new ProductService();
export default ProductService;
