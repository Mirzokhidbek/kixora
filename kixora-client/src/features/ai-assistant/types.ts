import type { Product } from "../../lib/types/product";
import { ProductCollection, ProductStatus } from "../../lib/enums/common.enum";
import { PRODUCT_PLACEHOLDER_IMAGE } from "../../lib/image";

export type UIActionType =
  | "SHOW_PRODUCTS"
  | "OPEN_PRODUCT_DETAIL"
  | "COMPARE_PRODUCTS"
  | "ADD_TO_CART"
  | "OPEN_CART"
  | "OPEN_ORDERS"
  | "SHOW_CONFIRM_MODAL"
  | "SHOW_POLICY_CARD"
  | "OPEN_AUTH_MODAL"
  | "ORDER_UPDATED"
  | "NONE";

export interface AIProductDTO {
  _id?: string;
  id?: string;
  productName: string;
  productPrice: number;
  productCollection: string;
  productColors?: string[];
  productSizes?: number[];
  productSizeStock?: { size: number; count: number }[];
  productLeftCount?: number;
  productImages?: string[];
  image_url?: string | null;
  productImage?: string | null;
  productDesc?: string;
  productMaterial?: string;
  productMidsole?: string;
  productOutsole?: string;
  productWeight?: string;
  ratingAvg?: number;
  reviewCount?: number;
  aiBadge?: string;
}

export interface CartSnapshotItem {
  productId: string;
  quantity: number;
  size?: number;
  /** Variant color chosen in the bag ("Standard" = none) */
  color?: string;
  name?: string;
  price?: number;
}

export interface ConfirmActionPayload {
  actionType: "CREATE_ORDER" | "CANCEL_ORDER";
  summaryText: string;
  items?: Array<{
    productId: string;
    itemQuantity: number;
    itemSize?: number;
    productName?: string;
    itemPrice?: number;
  }>;
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
  shipping?: {
    recipient: string;
    phone: string;
    address: string;
    note?: string;
  };
  orderId?: string;
  idempotencyKey: string;
}

export interface SourceRef {
  source_file: string;
  doc_title: string;
  category: string;
  similarity: number;
}

export interface AIStreamStatus {
  stage: string;
  label: string;
}

export interface AIStreamHandlers {
  onStatus?: (status: AIStreamStatus) => void;
  onToken?: (delta: string) => void;
  onUIAction?: (payload: { ui_action: string; ui_payload?: any; thread_id?: string }) => void;
  onDone?: (response: AIChatResponse) => void;
  onError?: (error: string) => void;
}

export interface AIChatResponse {
  chat_message: string;
  ui_action: UIActionType;
  ui_payload?: any;
  sources?: SourceRef[];
  thread_id: string;
  requires_confirmation?: boolean;
}

export interface AIConfirmRequest {
  threadId: string;
  approved: boolean;
  idempotencyKey: string;
}

export type AllowedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

export interface AIImageAttachment {
  imageBase64: string;
  imageMimeType: AllowedImageMimeType;
  previewUrl: string;
}

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imagePreviewUrl?: string;
  products?: Product[];
  sources?: SourceRef[];
  uiAction?: UIActionType;
  timestamp: number;
}

export interface AIShowcaseState {
  title: string;
  products: Product[];
  filters: Record<string, unknown>;
  budgetExceeded: boolean;
  aiBadges: Record<string, string>;
}

export interface AIComparisonState {
  title: string;
  products: Product[];
}

export interface AIPendingConfirmation {
  payload: ConfirmActionPayload;
  threadId: string;
  isSubmitting: boolean;
}

const SESSION_STORAGE_KEY = "kixora_ai_session_id";

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "server_session";
  let sessionId = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!sessionId) {
    sessionId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId);
  }
  return sessionId;
}

export function resetSessionId(): string {
  if (typeof window === "undefined") return "server_session";
  const newSession =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  sessionStorage.setItem(SESSION_STORAGE_KEY, newSession);
  return newSession;
}

/**
 * Maps an AIProductDTO from the LangGraph assistant into Kixora's internal Product model.
 * Guarantees _id, collection enum, and required fields match perfectly.
 */
export function mapAIProductToProduct(dto: AIProductDTO): Product {
  const resolvedId = dto._id || dto.id || `ai_prod_${Date.now()}`;

  let validCollection: ProductCollection = ProductCollection.SNEAKERS;
  const colUpper = String(dto.productCollection || "").toUpperCase();
  if (Object.values(ProductCollection).includes(colUpper as ProductCollection)) {
    validCollection = colUpper as ProductCollection;
  }

  const cleanImages: string[] = Array.isArray(dto.productImages)
    ? dto.productImages
      .filter((img): img is string => typeof img === "string")
      .map((img) => {
        const trimmed = img.trim();
        if (!trimmed) return "";
        return trimmed.startsWith("http://") ||
          trimmed.startsWith("https://") ||
          trimmed.startsWith("data:") ||
          trimmed.startsWith("blob:")
          ? trimmed
          : trimmed.replace(/\\/g, "/");
      })
      .filter(Boolean)
    : [];

  const fallbackCandidate = [dto.image_url, dto.productImage]
    .find((val): val is string => typeof val === "string" && val.trim().length > 0)
    ?.trim();

  if (cleanImages.length === 0 && fallbackCandidate) {
    cleanImages.push(
      fallbackCandidate.startsWith("http://") ||
        fallbackCandidate.startsWith("https://") ||
        fallbackCandidate.startsWith("data:") ||
        fallbackCandidate.startsWith("blob:")
        ? fallbackCandidate
        : fallbackCandidate.replace(/\\/g, "/")
    );
  }

  return {
    _id: resolvedId,
    productStatus: ProductStatus.PROCESS,
    productCollection: validCollection,
    productName: dto.productName || "Kixora Footwear",
    productPrice: Number(dto.productPrice) || 0,
    productLeftCount: Number(dto.productLeftCount) || 1,
    productSizes: Array.isArray(dto.productSizes) ? dto.productSizes : [40, 41, 42, 43],
    productColors: Array.isArray(dto.productColors) && dto.productColors.length > 0 ? dto.productColors : ["#111827"],
    productSizeStock: dto.productSizeStock || [],
    productImages: cleanImages.length > 0 ? cleanImages : [PRODUCT_PLACEHOLDER_IMAGE],
    productDesc: dto.productDesc || "",
    productMaterial: dto.productMaterial || "",
    productMidsole: dto.productMidsole || "",
    productOutsole: dto.productOutsole || "",
    productWeight: dto.productWeight || "",
    productViews: 0,
    ratingAvg: dto.ratingAvg || 0,
    reviewCount: dto.reviewCount || 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
