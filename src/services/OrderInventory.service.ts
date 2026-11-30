import Errors, { HTTPCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { ProductStatus } from "../libs/enums/product.enum";
import { logger } from "../libs/logger";
import { findVariant } from "../libs/productVariants";
import { Product } from "../libs/types/product";
import ProductModel from "../models/Product.model";
import { stockAlertService } from "./StockAlert.service";

export type StockMode = "variant" | "size" | "total";

export type OrderLineInput = {
  productId: string;
  itemQuantity: number;
  itemSize?: number;
  itemColor?: string;
};

export type StockLine = {
  productId: string | unknown;
  itemQuantity: number;
  itemSize?: number;
  itemColor?: string;
};

export type ResolvedOrderLine = OrderLineInput & {
  itemSku?: string;
  mode: StockMode;
};

export const stockModeOf = (p: Product): StockMode =>
  p.productVariants?.length ? "variant" : p.productSizeStock?.length ? "size" : "total";

/**
 * Validates product options against DB products, resolves canonical color/SKU
 * (handling omitted single-color variants), and re-merges identical resolved lines
 * so stock reservation and orderitems never contain split duplicates.
 */
export function resolveAndMergeOrderLines(
  rawLines: OrderLineInput[],
  productById: Map<string, Product>
): ResolvedOrderLine[] {
  const merged = new Map<string, ResolvedOrderLine>();

  for (const raw of rawLines) {
    const product = productById.get(raw.productId);
    if (!product) throw new Errors(HTTPCode.BAD_REQUEST, Message.OUT_OF_STOCK);

    const mode = stockModeOf(product);
    let resolvedColor: string | undefined;
    let itemSku: string | undefined;

    if (mode === "variant") {
      const variant = findVariant(product.productVariants!, raw.itemSize, raw.itemColor);
      if (!variant) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_VARIANT);
      resolvedColor = variant.color;
      itemSku = variant.sku;
    } else {
      const sizes = product.productSizes || [];
      if (raw.itemSize !== undefined && sizes.length && !sizes.includes(raw.itemSize)) {
        throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_SIZE);
      }
      if (product.productSizeStock?.length && raw.itemSize === undefined) {
        throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_SIZE);
      }
    }

    const key = `${raw.productId}:${raw.itemSize ?? ""}:${(resolvedColor ?? "").toLowerCase()}`;
    const prev = merged.get(key);
    merged.set(key, {
      productId: raw.productId,
      itemSize: raw.itemSize,
      ...(resolvedColor !== undefined ? { itemColor: resolvedColor } : {}),
      ...(itemSku !== undefined ? { itemSku } : {}),
      mode,
      itemQuantity: (prev?.itemQuantity || 0) + raw.itemQuantity,
    });
  }

  return [...merged.values()];
}

/**
 * Atomically decrements stock for one resolved order line.
 * Conditional `$elemMatch` / `$gte` guarantees inventory never goes negative.
 */
export async function reserveOrderStock(line: ResolvedOrderLine): Promise<boolean> {
  const _id = shapeIntoMongooseObjectId(line.productId);
  if (line.mode === "variant") {
    const res = await ProductModel.updateOne(
      {
        _id,
        productStatus: ProductStatus.PROCESS,
        productVariants: {
          $elemMatch: { color: line.itemColor, size: line.itemSize, stock: { $gte: line.itemQuantity } },
        },
      },
      {
        $inc: {
          "productVariants.$.stock": -line.itemQuantity,
          "productSizeStock.$[s].count": -line.itemQuantity,
          productLeftCount: -line.itemQuantity,
        },
      },
      { arrayFilters: [{ "s.size": line.itemSize }] }
    ).exec();
    return res.modifiedCount === 1;
  }

  if (line.mode === "size") {
    const res = await ProductModel.updateOne(
      {
        _id,
        productStatus: ProductStatus.PROCESS,
        productSizeStock: { $elemMatch: { size: line.itemSize, count: { $gte: line.itemQuantity } } },
      },
      { $inc: { "productSizeStock.$.count": -line.itemQuantity, productLeftCount: -line.itemQuantity } }
    ).exec();
    return res.modifiedCount === 1;
  }

  const res = await ProductModel.updateOne(
    { _id, productStatus: ProductStatus.PROCESS, productLeftCount: { $gte: line.itemQuantity } },
    { $inc: { productLeftCount: -line.itemQuantity } }
  ).exec();
  return res.modifiedCount === 1;
}

/** Restores stock to the exact variant, size bucket, or total counter after cancel/rollback/return */
export async function restoreOrderStock(lines: StockLine[]): Promise<void> {
  if (!lines.length) return;
  await Promise.all(
    lines.map(async (l) => {
      try {
        if (l.itemSize !== undefined) {
          const variantMatch =
            l.itemColor !== undefined ? { color: l.itemColor, size: l.itemSize } : { size: l.itemSize };
          const res = await ProductModel.updateOne(
            { _id: l.productId, productVariants: { $elemMatch: variantMatch } },
            {
              $inc: {
                "productVariants.$.stock": l.itemQuantity,
                "productSizeStock.$[s].count": l.itemQuantity,
                productLeftCount: l.itemQuantity,
              },
            },
            { arrayFilters: [{ "s.size": l.itemSize }] }
          ).exec();
          if (res.modifiedCount === 1) return;

          const sizeRes = await ProductModel.updateOne(
            { _id: l.productId, "productSizeStock.size": l.itemSize },
            { $inc: { "productSizeStock.$.count": l.itemQuantity, productLeftCount: l.itemQuantity } }
          ).exec();
          if (sizeRes.modifiedCount === 1) return;
        }
        await ProductModel.updateOne({ _id: l.productId }, { $inc: { productLeftCount: l.itemQuantity } }).exec();
      } catch (err) {
        logger.error("Failed to restore stock", { productId: String(l.productId), err });
      }
    })
  );
  void stockAlertService.notifyIfAvailable(lines.map((l) => l.productId));
}
