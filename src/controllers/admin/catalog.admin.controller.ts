import { Request, Response } from "express";
import { sendAdminAlert } from "../../libs/adminResponse";
import Errors, { HTTPCode, Message } from "../../libs/Errors";
import { ProductStatus } from "../../libs/enums/product.enum";
import { cleanupRequestUploads, storedPath } from "../../libs/uploader";
import { adminListSchema, parse, productCreateSchema, productUpdateSchema } from "../../libs/validation";
import aiService from "../../services/AI.service";
import catalogSyncService from "../../services/CatalogSync.service";
import ProductService from "../../services/Product.service";
import { ADMIN_PAGE_SIZE, adminErrorMessage, adminPagination } from "./shared";

const productService = new ProductService();

export const adminCatalogController = {
  getAllProducts: async (req: Request, res: Response) => {
    const { page } = parse(adminListSchema, req.query);
    const [{ products, total }, aiHealthRes] = await Promise.all([
      productService.getAllProducts(page, ADMIN_PAGE_SIZE),
      aiService.health().catch(() => ({ status: 503, data: {} })),
    ]);
    const aiSyncActive = aiHealthRes.status === 200 && Boolean(aiHealthRes.data?.graph_ready);
    res.render("products", {
      products,
      aiSyncActive,
      pagination: adminPagination(page, total, "/admin/product/all"),
    });
  },

  createNewProduct: async (req: Request, res: Response) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      if (!files.length) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_FILE);
      const input = parse(productCreateSchema, req.body);
      const saved = await productService.createNewProduct({
        ...input,
        productStatus: input.productStatus || ProductStatus.PROCESS,
        productImages: files.map(storedPath),
      });
      const statusMsg =
        saved.productStatus === ProductStatus.PROCESS
          ? "Saved & queued for Live Store and AI catalog sync!"
          : "Saved as PAUSE (Hidden Draft).";
      sendAdminAlert(res, statusMsg, "/admin/product/all");
    } catch (err) {
      void cleanupRequestUploads(req);
      sendAdminAlert(res, adminErrorMessage(err), "/admin/product/all");
    }
  },

  /** AJAX: status change and quick-edit modal share one validated update */
  updateChosenProduct: async (req: Request, res: Response) => {
    const input = parse(productUpdateSchema, req.body);
    const data = await productService.updateChosenProduct(String(req.params.id), input);
    res.status(HTTPCode.OK).json({
      data,
      catalogVersion: catalogSyncService.getCatalogVersion(),
    });
  },

  /** AJAX: replace product images (multipart "productImages", 1-5 files) */
  replaceProductImages: async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_FILE);
    const data = await productService.replaceProductImages(
      String(req.params.id),
      files.map(storedPath)
    );
    res.status(HTTPCode.OK).json({
      data,
      catalogVersion: catalogSyncService.getCatalogVersion(),
    });
  },
};
