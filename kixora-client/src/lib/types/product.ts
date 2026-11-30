import { ProductCollection, ProductSize, ProductStatus } from "../enums/common.enum";

/** One sellable color + EU size combination */
export interface ProductVariant {
  sku: string;
  color: string;
  size: number;
  stock: number;
}

export interface Product {
  _id: string;
  productStatus: ProductStatus;
  productCollection: ProductCollection;
  productName: string;
  productPrice: number;
  /** "Old price", shown struck through when higher than productPrice */
  productCompareAtPrice?: number | null;
  /** Color + size variants; when present, stock is counted per variant */
  productVariants?: ProductVariant[];
  productLeftCount: number;
  /** Optional stock per EU size (when set, sizes are sold separately) */
  productSizeStock?: { size: number; count: number }[];
  productSizes?: number[];
  productColors?: string[];
  productSize?: ProductSize;
  productVolume?: number;
  productDesc?: string;
  productMaterial?: string;
  productMidsole?: string;
  productOutsole?: string;
  productWeight?: string;
  productImages: string[];
  productViews: number;
  productLikes?: number;
  ratingAvg?: number;
  reviewCount?: number;
  /** Only on single-product responses for signed-in members */
  meLiked?: boolean;
  createdAt: string;
  updatedAt: string;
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
