import { serverApi } from "./serverApi";
import {
  getImageUrl,
  resolveProductImage,
  handleProductImageError,
  PRODUCT_PLACEHOLDER_IMAGE,
} from "./image";

// Older versions kept the JWT in localStorage (readable by any injected script); remove it.
if (typeof window !== "undefined") {
  localStorage.removeItem("access_token");
}

export {
  serverApi,
  getImageUrl,
  resolveProductImage,
  handleProductImageError,
  PRODUCT_PLACEHOLDER_IMAGE,
};
export default serverApi;
