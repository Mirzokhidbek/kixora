import { Request, Response } from "express";
import { HTTPCode } from "../libs/Errors";
import ProductService from "../services/Product.service";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { aiSearchSchema, parse, productBatchSchema, productInquirySchema } from "../libs/validation";
import catalogSyncService from "../services/CatalogSync.service";

const productService = new ProductService();

const productController = {
  /** SPA: Products with filters, search, sorting & pagination **/
  getProducts: async (req: Request, res: Response) => {
    const inquiry = parse(productInquirySchema, req.query);
    const { products, total } = await productService.getProducts(inquiry);
    // Total for pagination travels in a header so the body stays a plain array (backward compatible)
    res.setHeader("X-Total-Count", String(total));
    res.status(HTTPCode.OK).json(products);
  },

  /** SPA: refresh bag items (current price, stock, availability) */
  getProductsBatch: async (req: Request, res: Response) => {
    const { ids } = parse(productBatchSchema, req.query);
    res.status(HTTPCode.OK).json(await productService.getProductsBatch(ids));
  },

  /** SPA: Single product (+ unique view tracking for signed-in members) **/
  getProduct: async (req: Request, res: Response) => {
    const memberId = req.member?._id ? shapeIntoMongooseObjectId(req.member._id) : undefined;
    res.status(HTTPCode.OK).json(await productService.getProduct(memberId, String(req.params.id)));
  },

  /** SPA: Catalog monotonic version for lightweight freshness detection **/
  getCatalogVersion: (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(HTTPCode.OK).json({ catalogVersion: catalogSyncService.getCatalogVersion() });
  },

  /** SPA: AI natural-language search **/
  aiSearchProducts: async (req: Request, res: Response) => {
    const { query } = parse(aiSearchSchema, req.body);
    res.status(HTTPCode.OK).json(await productService.aiSearchProducts(query));
  },
};

export default productController;
