import type { NavigateFunction } from "react-router-dom";
import type { AppDispatch } from "../../../app/store";
import ProductService from "../../../app/services/ProductService";
import type { Product } from "../../../lib/types/product";
import { sweetTopSmallSuccessAlert } from "../../../lib/sweetAlert";
import { mapAIProductToProduct, type AIProductDTO } from "../types";
import {
  clearPendingConfirmation,
  setActiveComparison,
  setActiveShowcase,
  setPendingConfirmation,
} from "../slice/aiAssistantSlice";

export interface DispatchUIActionContext {
  actionType: string;
  payload: any;
  threadId: string;
  dispatch: AppDispatch;
  pathname: string;
  navigate: NavigateFunction;
  scrollToAiShowcase: () => void;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => boolean | void;
  onDeleteAll?: () => void;
  openBasketDrawer?: () => void;
  openAuthModal?: () => void;
  triggerOrdersRefresh?: () => void;
}

/** Applies structured UI instructions emitted by the AI assistant onto the Redux & router state. */
export function dispatchAIUIAction({
  actionType,
  payload,
  threadId,
  dispatch,
  pathname,
  navigate,
  scrollToAiShowcase,
  onAdd,
  onDeleteAll,
  openBasketDrawer,
  openAuthModal,
  triggerOrdersRefresh,
}: DispatchUIActionContext) {
  switch (actionType) {
    case "SHOW_PRODUCTS": {
      if (payload && Array.isArray(payload.products)) {
        const mappedProducts: Product[] = payload.products.map((p: AIProductDTO) => mapAIProductToProduct(p));
        const aiBadges: Record<string, string> = {};
        payload.products.forEach((p: AIProductDTO) => {
          const id = p._id || p.id;
          if (id && p.aiBadge) aiBadges[id] = p.aiBadge;
        });

        dispatch(
          setActiveShowcase({
            title: payload.title || "Recommended Footwear",
            products: mappedProducts,
            filters: payload.filters || {},
            budgetExceeded: Boolean(payload.budgetExceeded),
            aiBadges,
          })
        );

        if (pathname !== "/") navigate("/");
        scrollToAiShowcase();
      }
      break;
    }

    case "COMPARE_PRODUCTS": {
      if (payload && Array.isArray(payload.products)) {
        const mappedProducts: Product[] = payload.products.map((p: AIProductDTO) => mapAIProductToProduct(p));
        dispatch(
          setActiveComparison({
            title: payload.title || "Side-by-Side Product Comparison",
            products: mappedProducts,
          })
        );
        if (pathname !== "/") navigate("/");
        scrollToAiShowcase();
      }
      break;
    }

    case "OPEN_PRODUCT_DETAIL": {
      const prodId = payload?.product?._id || payload?.product?.id || payload?.productId;
      if (prodId) navigate(`/products/${prodId}`);
      break;
    }

    case "ADD_TO_CART": {
      if (payload?.product && onAdd) {
        const mapped = mapAIProductToProduct(payload.product);
        const size = payload.size || mapped.productSizes?.[0] || 42;
        const quantity = Number(payload.quantity) || 1;
        // Load live catalog entry so color variants & real stock limits are respected.
        void new ProductService()
          .getProductsBatch([mapped._id])
          .then((list) => list.find((p) => p._id === mapped._id) || mapped)
          .catch(() => mapped)
          .then((product) => {
            const added = onAdd(product, quantity, size);
            if (added === undefined) {
              sweetTopSmallSuccessAlert(`${mapped.productName} (EU ${size}) added to your shopping bag!`);
            }
          });
      }
      break;
    }

    case "OPEN_CART": {
      openBasketDrawer?.();
      break;
    }

    case "OPEN_ORDERS": {
      triggerOrdersRefresh?.();
      navigate("/orders");
      break;
    }

    case "SHOW_CONFIRM_MODAL": {
      if (payload) {
        dispatch(setPendingConfirmation({ payload, threadId }));
      }
      break;
    }

    case "ORDER_UPDATED": {
      dispatch(clearPendingConfirmation());
      const isCancelled = payload?.status === "CANCELLED" || payload?.action === "CANCEL_ORDER";
      if (!isCancelled) {
        onDeleteAll?.();
      }
      triggerOrdersRefresh?.();
      navigate("/orders");
      break;
    }

    case "OPEN_AUTH_MODAL": {
      openAuthModal?.();
      break;
    }

    case "SHOW_POLICY_CARD":
    case "NONE":
    default:
      break;
  }
}
