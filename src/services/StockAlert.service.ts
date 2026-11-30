import { Types } from "mongoose";
import StockAlertModel from "../models/StockAlert.model";
import ProductModel from "../models/Product.model";
import { StockAlertStatus } from "../libs/enums/account.enum";
import { ProductStatus } from "../libs/enums/product.enum";
import { Product } from "../libs/types/product";
import { availableStock } from "../libs/productVariants";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { env, shapeIntoMongooseObjectId } from "../libs/config";
import { logger } from "../libs/logger";
import { notificationService } from "./Notification.service";

type Selection = { size?: number | null; color?: string | null };

/**
 * "Email me when it's back in stock". A member subscribes to a sold-out product (or one
 * size / color of it). Whenever the product's stock goes up (admin edit, cancelled order),
 * notifyIfAvailable() emails everyone whose selection can now be bought, once.
 */
class StockAlertService {
  private readonly alertModel = StockAlertModel;
  private readonly productModel = ProductModel;

  public async subscribe(memberId: string, productId: string, selection: Selection) {
    const product = await this.productModel
      .findOne({ _id: shapeIntoMongooseObjectId(productId), productStatus: ProductStatus.PROCESS })
      .lean<Product>()
      .exec();
    if (!product) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const size = selection.size ?? null;
    const color = selection.color?.trim() || null;
    if (availableStock(product, size, color) > 0) {
      throw new Errors(HTTPCode.BAD_REQUEST, "This is in stock right now — you can order it.");
    }
    const filter = {
      memberId: shapeIntoMongooseObjectId(memberId),
      productId: product._id,
      size,
      color,
      status: StockAlertStatus.PENDING,
    };
    // Idempotent: subscribing twice keeps one waiting alert
    await this.alertModel.updateOne(filter, { $setOnInsert: filter }, { upsert: true }).exec();
    return { productId: String(product._id), size, color, status: StockAlertStatus.PENDING };
  }

  public async unsubscribe(memberId: string, productId: string, selection: Selection) {
    await this.alertModel
      .deleteOne({
        memberId: shapeIntoMongooseObjectId(memberId),
        productId: shapeIntoMongooseObjectId(productId),
        size: selection.size ?? null,
        color: selection.color?.trim() || null,
        status: StockAlertStatus.PENDING,
      })
      .exec();
  }

  /** The member's waiting alerts, optionally for one product */
  public async listMine(memberId: string, productId?: string) {
    const filter: Record<string, unknown> = { memberId: shapeIntoMongooseObjectId(memberId), status: StockAlertStatus.PENDING };
    if (productId) filter.productId = shapeIntoMongooseObjectId(productId);
    return this.alertModel
      .find(filter, { productId: 1, size: 1, color: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  /**
   * Emails waiting members whose size/color is buyable again. Each alert is claimed with an
   * atomic PENDING -> SENT update, so two stock changes at once never send it twice.
   * Never throws (called after stock changes).
   */
  public async notifyIfAvailable(productIds: (string | Types.ObjectId | unknown)[]): Promise<number> {
    let sent = 0;
    try {
      const ids = [...new Set(productIds.map(String))].map((id) => shapeIntoMongooseObjectId(id));
      if (!ids.length) return 0;
      const alerts = await this.alertModel
        .find({ productId: { $in: ids }, status: StockAlertStatus.PENDING })
        .lean<{ _id: Types.ObjectId; memberId: Types.ObjectId; productId: Types.ObjectId; size: number | null; color: string | null }[]>()
        .exec();
      if (!alerts.length) return 0;
      const products = await this.productModel
        .find({ _id: { $in: ids }, productStatus: ProductStatus.PROCESS })
        .lean<Product[]>()
        .exec();
      const byId = new Map(products.map((p) => [String(p._id), p]));

      for (const alert of alerts) {
        const product = byId.get(String(alert.productId));
        if (!product || availableStock(product, alert.size, alert.color) <= 0) continue;
        const claimed = await this.alertModel
          .updateOne({ _id: alert._id, status: StockAlertStatus.PENDING }, { $set: { status: StockAlertStatus.SENT, sentAt: new Date() } })
          .exec();
        if (claimed.modifiedCount !== 1) continue;
        const what = [alert.color, alert.size ? `EU ${alert.size}` : null].filter(Boolean).join(", ");
        await notificationService.emailMember(
          alert.memberId,
          `Back in stock: ${product.productName}`,
          `Good news! ${product.productName}${what ? ` (${what})` : ""} is back in stock.\nStock is limited, so grab yours soon:\n${env.appUrl}/products/${product._id}`
        );
        sent++;
      }
    } catch (err) {
      logger.warn("Stock alert check failed", { err });
    }
    return sent;
  }
}

export const stockAlertService = new StockAlertService();
export default StockAlertService;
