import fs from "fs/promises";
import ProductModel from "../models/Product.model";
import { normalizeProductImagePath, resolveStoredPath } from "../libs/uploader";
import { AISearchResponse, Product, ProductDashboardMetrics } from "../libs/types/product";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { escapeRegex, shapeIntoMongooseObjectId } from "../libs/config";
import { ProductCollection, ProductStatus } from "../libs/enums/product.enum";
import { T } from "../libs/types/common";
import { Types } from "mongoose";
import ViewService from "./View.service";
import ProductLikeModel from "../models/ProductLike.model";
import { ViewGroup } from "../libs/enums/view.enum";
import { extractAISearchIntent } from "../libs/aiSearch";
import { z } from "zod";
import { productCreateSchema, productInquirySchema, productUpdateSchema } from "../libs/validation";
import { logger } from "../libs/logger";
import defaultCatalogSync, { CatalogSyncService } from "./CatalogSync.service";
import { deriveFromVariants, normalizeVariants, type VariantInput } from "../libs/productVariants";
import { stockAlertService } from "./StockAlert.service";

type ProductInquiry = z.infer<typeof productInquirySchema>;
type ProductCreate = z.infer<typeof productCreateSchema> & { productImages: string[] };
type ProductUpdate = z.infer<typeof productUpdateSchema>;

const LOW_STOCK_THRESHOLD = 5;

/**
 * With per-size stock, the offered sizes and the total come from it, so the three
 * fields can never disagree.
 */
function withSizeStock<T extends { productSizeStock?: { size: number; count: number }[] }>(input: T) {
  if (!input.productSizeStock) return input;
  const sizeStock = [...input.productSizeStock].sort((a, b) => a.size - b.size);
  return {
    ...input,
    productSizeStock: sizeStock,
    productSizes: sizeStock.map((s) => s.size),
    productLeftCount: sizeStock.reduce((sum, s) => sum + s.count, 0),
  };
}

/**
 * With variants (color + size + stock), SKUs are assigned and colors/sizes/stock totals are
 * derived from them. An empty list removes the variants (the product keeps its other stock fields).
 */
function withStock<T extends { productVariants?: VariantInput[]; productSizeStock?: { size: number; count: number }[] }>(
  productId: string,
  input: T
) {
  if (input.productVariants === undefined) return withSizeStock(input);
  if (input.productVariants.length === 0) {
    const cleared = { ...input, productVariants: [] };
    return input.productSizeStock !== undefined
      ? withSizeStock(cleared)
      : { ...cleared, productSizeStock: [] };
  }
  const variants = normalizeVariants(productId, input.productVariants);
  return { ...input, productVariants: variants, ...deriveFromVariants(variants) };
}

/** Deletes product upload files by exact stored path; never touches anything else */
async function removeUploads(images: string[]) {
  await Promise.all(
    images
      .filter((img) => /^\/?(?:public\/)?uploads\/products\//.test(img))
      .map((img) => resolveStoredPath(img))
      .filter((file): file is string => Boolean(file))
      .map((file) =>
        fs.unlink(file).catch((err) => {
          if (err.code !== "ENOENT") logger.error("Failed to remove upload", { file, err });
        })
      )
  );
}

class ProductService {
  private readonly productModel = ProductModel;
  private readonly viewService = new ViewService();
  private readonly catalogSync: CatalogSyncService;

  constructor(catalogSync: CatalogSyncService = defaultCatalogSync) {
    this.catalogSync = catalogSync;
  }

  /** SPA: Get Products with filters, search, sorting & pagination **/
  public async getProducts(inquiry: ProductInquiry): Promise<{ products: Product[]; total: number }> {
    const match: T = { productStatus: ProductStatus.PROCESS };
    if (inquiry.productCollection) match.productCollection = inquiry.productCollection;
    if (inquiry.search) match.productName = { $regex: escapeRegex(inquiry.search), $options: "i" };
    if (inquiry.size) match.productSizes = inquiry.size;
    if (inquiry.color) match.productColors = { $regex: new RegExp(`^${escapeRegex(inquiry.color)}$`, "i") };
    if (inquiry.minPrice !== undefined || inquiry.maxPrice !== undefined) {
      match.productPrice = {};
      if (inquiry.minPrice !== undefined) match.productPrice.$gte = inquiry.minPrice;
      if (inquiry.maxPrice !== undefined) match.productPrice.$lte = inquiry.maxPrice;
    }

    // order is whitelisted by the validation schema
    const sort: Record<string, 1 | -1> =
      inquiry.order === "productPrice" ? { productPrice: 1 } : { [inquiry.order]: -1 };

    const [products, total] = await Promise.all([
      this.productModel
        .find(match)
        .sort({ ...sort, _id: -1 })
        .skip((inquiry.page - 1) * inquiry.limit)
        .limit(inquiry.limit)
        .lean<Product[]>()
        .exec(),
      this.productModel.countDocuments(match).exec(),
    ]);
    return { products, total };
  }

  /** SPA: current price/stock for the products in a shopping bag or semantic hydration (only buyable ones are returned) */
  public async getProductsBatch(ids: string[]): Promise<Product[]> {
    return this.productModel
      .find({ _id: { $in: ids.map((id) => shapeIntoMongooseObjectId(id)) }, productStatus: ProductStatus.PROCESS })
      .select(
        "productName productPrice productCompareAtPrice productCollection productColors productVariants productLeftCount productSizeStock productSizes productImages productStatus productDesc productMaterial productMidsole productOutsole productWeight ratingAvg reviewCount productViews"
      )
      .lean<Product[]>()
      .exec();
  }

  /** SPA: Get Single Product & track unique member views **/
  public async getProduct(memberId: Types.ObjectId | undefined, id: string): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);
    const foundProduct = await this.productModel
      .findOne({ _id: productId, productStatus: ProductStatus.PROCESS })
      .lean<Product>()
      .exec();
    if (!foundProduct) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);

    let result = foundProduct;
    if (memberId) {
      const isNewView = await this.viewService.recordView({
        memberId,
        viewRefId: productId,
        viewGroup: ViewGroup.PRODUCT,
      });
      if (isNewView) {
        const updated = await this.productModel
          .findByIdAndUpdate(productId, { $inc: { productViews: 1 } }, { new: true })
          .lean<Product>()
          .exec();
        if (updated) result = updated;
      }
      const meLiked = Boolean(await ProductLikeModel.exists({ memberId, productId }));
      return { ...result, meLiked };
    }
    return result;
  }

  /** BSSR: Paginated product list for admin **/
  public async getAllProducts(page: number, limit: number): Promise<{ products: Product[]; total: number }> {
    const filter = { productStatus: { $ne: ProductStatus.DELETE } };
    const [products, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<Product[]>()
        .exec(),
      this.productModel.countDocuments(filter).exec(),
    ]);
    return { products, total };
  }

  /** BSSR: Create New Product (validated, whitelisted input) **/
  public async createNewProduct(input: ProductCreate): Promise<Product> {
    const normalizedImages = (input.productImages || []).map(normalizeProductImagePath).filter(Boolean);
    const doc = { ...input, productImages: normalizedImages };
    // Variant SKUs include the product id, so it is chosen up front when there are variants
    const result = input.productVariants?.length
      ? await this.productModel.create(((_id) => ({ _id, ...withStock(String(_id), doc) }))(new Types.ObjectId()))
      : await this.productModel.create(withStock("", doc));
    const created = result.toObject() as Product;
    this.catalogSync.notifyCatalogChanged(created);
    return created;
  }

  /** BSSR: Update Product by ID (validated, whitelisted input) **/
  public async updateChosenProduct(id: string, input: ProductUpdate): Promise<Product> {
    const prepared = await this.prepareProductUpdate(id, input);
    const result = await this.productModel
      .findByIdAndUpdate(shapeIntoMongooseObjectId(id), { $set: withStock(id, prepared) }, { new: true, runValidators: true })
      .lean<Product>()
      .exec();
    if (!result) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    this.catalogSync.notifyCatalogChanged(result);
    void stockAlertService.notifyIfAvailable([result._id]); // restocked or re-published
    return result;
  }

  /** Preserves existing variant SKUs and validates cross-field pricing against stored values */
  private async prepareProductUpdate<T extends ProductUpdate>(id: string, update: T): Promise<T> {
    const needsCurrent =
      Boolean(update.productVariants?.length) ||
      update.productPrice !== undefined ||
      update.productCompareAtPrice !== undefined;
    if (!needsCurrent) return update;

    const current = await this.productModel
      .findById(shapeIntoMongooseObjectId(id), {
        productVariants: 1,
        productPrice: 1,
        productCompareAtPrice: 1,
      })
      .lean<Pick<Product, "productVariants" | "productPrice" | "productCompareAtPrice">>()
      .exec();
    if (!current) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const finalPrice = update.productPrice ?? current.productPrice;
    const finalCompareAt =
      update.productCompareAtPrice !== undefined
        ? update.productCompareAtPrice
        : current.productCompareAtPrice;
    if (finalCompareAt != null && finalPrice !== undefined && finalCompareAt <= finalPrice) {
      throw new Errors(HTTPCode.BAD_REQUEST, "Old price must be higher than the price");
    }

    if (!update.productVariants?.length) return update;
    const existing = new Map(
      (current.productVariants || []).map((v) => [`${v.color.trim().toLowerCase()}:${v.size}`, v.sku])
    );
    const productVariants = update.productVariants.map((v) => ({
      ...v,
      sku: v.sku || existing.get(`${v.color.trim().toLowerCase()}:${v.size}`),
    }));
    return { ...update, productVariants };
  }

  /**
   * BSSR: Replace a product's images.
   * Old files are removed only after DB update succeeds and no other product references them.
   */
  public async replaceProductImages(id: string, newImages: string[]): Promise<Product> {
    const normalizedImages = (newImages || []).map(normalizeProductImagePath).filter(Boolean);
    const productId = shapeIntoMongooseObjectId(id);
    const before = await this.productModel.findById(productId).select("productImages").lean<Product>().exec();
    if (!before) {
      await removeUploads(normalizedImages);
      throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    const result = await this.productModel
      .findByIdAndUpdate(productId, { $set: { productImages: normalizedImages } }, { new: true })
      .lean<Product>()
      .exec();
    if (!result) {
      await removeUploads(normalizedImages);
      throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    const stale = (before.productImages || []).filter(
      (img) => !normalizedImages.includes(normalizeProductImagePath(img))
    );
    if (stale.length) {
      const stillUsed = await this.productModel
        .find({ productImages: { $in: stale } })
        .distinct("productImages")
        .exec();
      const stillUsedNormalized = new Set(stillUsed.map((img) => normalizeProductImagePath(String(img))));
      await removeUploads(stale.filter((img) => !stillUsedNormalized.has(normalizeProductImagePath(img))));
    }

    this.catalogSync.notifyCatalogChanged(result);
    return result;
  }

  /** Alias supporting image-addition callers while keeping clean single replacement path */
  public async addProductImages(id: string, newImages: string[]): Promise<Product> {
    return this.replaceProductImages(id, newImages);
  }

  /** BSSR: Catalog metrics computed inside MongoDB **/
  public async getProductDashboardMetrics(): Promise<ProductDashboardMetrics> {
    const [facet] = await this.productModel
      .aggregate<{
        total: { n: number }[];
        active: { n: number }[];
        lowStock: { n: number }[];
        byCollection: { _id: string; n: number }[];
      }>([
        { $match: { productStatus: { $ne: ProductStatus.DELETE } } },
        {
          $facet: {
            total: [{ $count: "n" }],
            active: [{ $match: { productStatus: ProductStatus.PROCESS } }, { $count: "n" }],
            lowStock: [{ $match: { productLeftCount: { $lte: LOW_STOCK_THRESHOLD } } }, { $count: "n" }],
            byCollection: [{ $group: { _id: "$productCollection", n: { $sum: 1 } } }],
          },
        },
      ])
      .exec();

    const categoryBreakdown: Record<string, number> = {};
    facet?.byCollection.forEach((c) => (categoryBreakdown[c._id || "SNEAKERS"] = c.n));
    return {
      totalProducts: facet?.total[0]?.n || 0,
      activeProducts: facet?.active[0]?.n || 0,
      lowStockCount: facet?.lowStock[0]?.n || 0,
      categoryBreakdown,
    };
  }

  /** SPA: AI natural-language search via Gemini **/
  public async aiSearchProducts(query: string): Promise<AISearchResponse> {
    const intent = await extractAISearchIntent(query);

    const orClauses: T[] = [];
    if (intent.collection) orClauses.push({ productCollection: intent.collection });
    if (intent.color) {
      const color = { $regex: escapeRegex(intent.color), $options: "i" };
      orClauses.push({ productColors: color }, { productName: color });
    }
    intent.keywords
      .filter((k) => k.trim().length > 2)
      .forEach((keyword) => {
        const kw = { $regex: escapeRegex(keyword.trim()), $options: "i" };
        orClauses.push({ productName: kw }, { productDesc: kw });
      });

    const finalQuery: T = orClauses.length
      ? { productStatus: ProductStatus.PROCESS, $or: orClauses }
      : { productStatus: ProductStatus.PROCESS };

    let products = await this.productModel
      .find(finalQuery)
      .sort({ productViews: -1, createdAt: -1 })
      .limit(12)
      .lean<Product[]>()
      .exec();

    // Nothing matched: show the most popular active models instead of an empty page
    if (products.length === 0) {
      products = await this.productModel
        .find({ productStatus: ProductStatus.PROCESS })
        .sort({ productViews: -1 })
        .limit(6)
        .lean<Product[]>()
        .exec();
    }

    return {
      query,
      intent: {
        collection: intent.collection as ProductCollection | null,
        color: intent.color,
        keywords: intent.keywords,
        recommendation: intent.recommendation,
      },
      products,
    };
  }
}

export default ProductService;
