import { Types } from "mongoose";
import {
  ProductCollection,
  ProductSize,
  ProductStatus,
  ProductVolume,
} from "../enums/product.enum";

import type { ProductVariant } from "../productVariants";

export interface Product {
  _id: Types.ObjectId;
  productStatus: ProductStatus;
  productCollection: ProductCollection;
  productName: string;
  productPrice: number;
  productCompareAtPrice?: number | null;
  productVariants?: ProductVariant[];
  productLeftCount: number;
  productSizeStock?: { size: number; count: number }[];
  productSizes: number[];
  productColors: string[];
  productSize?: ProductSize | string;
  productVolume?: ProductVolume;
  productDesc?: string;
  productMaterial?: string;
  productMidsole?: string;
  productOutsole?: string;
  productWeight?: string;
  productImages: string[];
  productViews: number;
  productLikes: number;
  ratingAvg: number;
  reviewCount: number;
  /** Present on single-product responses for signed-in members */
  meLiked?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductInput {
  productStatus?: ProductStatus;
  productCollection: ProductCollection;
  productName: string;
  productPrice: number;
  productLeftCount: number;
  productSizes?: number[];
  productColors?: string[];
  productSize?: ProductSize | string;
  productVolume?: ProductVolume;
  productDesc?: string;
  productImages?: string[];
  productViews?: number;
}

export interface ProductUpdateInput {
  _id?: Types.ObjectId | string;
  productStatus?: ProductStatus;
  productCollection?: ProductCollection;
  productName?: string;
  productPrice?: number;
  productLeftCount?: number;
  productSizes?: number[];
  productColors?: string[];
  productSize?: ProductSize | string;
  productDesc?: string;
  productImages?: string[];
}

export interface ProductInquiry {
  order?: string;
  page: number;
  limit: number;
  productCollection?: ProductCollection;
  search?: string;
  size?: number;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ProductDashboardMetrics {
  totalProducts: number;
  activeProducts: number;
  lowStockCount: number;
  categoryBreakdown: Record<string, number>;
}

export interface AISearchResponse {
  query: string;
  intent: {
    collection: ProductCollection | null;
    color: string | null;
    keywords: string[];
    recommendation: string;
  };
  products: Product[];
}

