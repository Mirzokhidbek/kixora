/**
 * ============================================================================
 * useBasket.ts - Shopping Basket & Footwear Variant State Hook
 * ============================================================================
 */

import { useState, useEffect, useCallback, useRef } from "react";
import type { CartItem } from "../../lib/types/cart";
import type { Product } from "../../lib/types/product";
import { readJsonStorage, writeJsonStorage } from "../../lib/storage";
import { sweetErrorAlert, sweetTopSuccessAlert } from "../../lib/sweetAlert";
import ProductService from "../services/ProductService";
import { availableFor, colorsOf, firstAvailableColor, firstAvailableSize, hasVariants } from "../../lib/stock";

const productService = new ProductService();
const FOCUS_SYNC_THROTTLE_MS = 15_000;

/**
 * Re-checks bag items against the catalog: removes products that are no longer
 * sold or are out of stock, applies current prices and caps quantities.
 */
export async function reconcileCart(
  items: CartItem[],
  fetchBatch: (ids: string[]) => Promise<Product[]> = (ids) => productService.getProductsBatch(ids)
): Promise<{ items: CartItem[]; notes: string[] }> {
  if (!items.length) return { items, notes: [] };
  const ids = [...new Set(items.map((i) => i._id))];
  const products = await fetchBatch(ids);
  const byId = new Map(products.map((p) => [p._id, p]));
  const notes: string[] = [];
  const next: CartItem[] = [];

  for (const item of items) {
    const product = byId.get(item._id);
    if (!product || (product.productStatus && product.productStatus !== "PROCESS")) {
      notes.push(`"${item.name}" is no longer available and was removed.`);
      continue;
    }
    const available = availableFor(product, item.size, hasVariants(product) ? item.color : undefined);
    if (available < 1) {
      notes.push(`"${item.name}"${item.size ? ` (EU ${item.size}${item.color ? `, ${item.color}` : ""})` : ""} is sold out and was removed.`);
      continue;
    }
    const updated: CartItem = {
      ...item,
      name: product.productName,
      image: product.productImages?.[0] || item.image,
      maxQuantity: available,
    };
    if (product.productPrice !== item.price) {
      notes.push(`"${item.name}" price changed from $${item.price.toFixed(2)} to $${product.productPrice.toFixed(2)}.`);
      updated.price = product.productPrice;
    }
    if (item.quantity > available) {
      notes.push(`Only ${available} of "${item.name}"${item.size ? ` (EU ${item.size})` : ""} left; quantity reduced.`);
      updated.quantity = available;
    }
    next.push(updated);
  }
  return { items: next, notes };
}

export function useBasket() {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readJsonStorage<CartItem[]>("cart_items", []));
  const lastSyncRef = useRef<number>(0);
  const itemsRef = useRef<CartItem[]>(cartItems);
  itemsRef.current = cartItems;

  useEffect(() => {
    writeJsonStorage("cart_items", cartItems);
  }, [cartItems]);

  /** Brings the bag in line with live catalog; returns updated items + notes cleanly */
  const syncCart = useCallback(async (force = false): Promise<{ items: CartItem[]; notes: string[] }> => {
    const now = Date.now();
    const current = itemsRef.current;
    if (!force && now - lastSyncRef.current < FOCUS_SYNC_THROTTLE_MS) {
      return { items: current, notes: [] };
    }
    if (!current.length) {
      lastSyncRef.current = now;
      return { items: current, notes: [] };
    }
    lastSyncRef.current = now;
    try {
      const { items, notes } = await reconcileCart(current);
      if (notes.length || items.some((it, idx) => it.maxQuantity !== current[idx]?.maxQuantity)) {
        setCartItems(items);
      }
      return { items, notes };
    } catch {
      return { items: current, notes: [] };
    }
  }, []);

  useEffect(() => {
    syncCart(true).then(({ notes }) => {
      if (notes.length) sweetErrorAlert(`Your bag was updated:\n${notes.join("\n")}`);
    });

    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      syncCart(false).then(({ notes }) => {
        if (notes.length) sweetErrorAlert(`Your bag was updated:\n${notes.join("\n")}`);
      });
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [syncCart]);

  const onAdd = (
    product: Product,
    quantity: number = 1,
    size?: number,
    color?: string
  ): boolean => {
    const known = color && color !== "Standard" && (!hasVariants(product) || colorsOf(product).includes(color));
    const chosenColor = (known ? color : undefined) || firstAvailableColor(product, size) || "Standard";
    const chosenSize = size ?? firstAvailableSize(product, 42, hasVariants(product) ? chosenColor : undefined);
    const cartItemId = `${product._id}_${chosenSize}_${chosenColor}`;

    const exist = cartItems.find(
      (item: CartItem) =>
        (item.cartItemId || item._id) === cartItemId ||
        (!item.cartItemId && item._id === product._id && item.size === chosenSize)
    );

    const available = availableFor(product, chosenSize, hasVariants(product) ? chosenColor : undefined);
    if (available < 1 || (exist && exist.quantity >= available)) {
      sweetErrorAlert(available < 1 ? "This size is sold out in this color." : `Only ${available} left in this size.`);
      return false;
    }

    if (exist) {
      setCartItems(
        cartItems.map((item: CartItem) =>
          (item.cartItemId || item._id) === (exist.cartItemId || exist._id)
            ? { ...exist, quantity: Math.min(available, exist.quantity + quantity), maxQuantity: available }
            : item
        )
      );
    } else {
      const newItem: CartItem = {
        _id: product._id,
        cartItemId,
        quantity: Math.min(available, quantity),
        name: product.productName,
        price: product.productPrice,
        image: product.productImages?.[0] || "",
        size: chosenSize,
        color: chosenColor,
        maxQuantity: available,
      };
      setCartItems([...cartItems, newItem]);
    }

    sweetTopSuccessAlert(
      `Added ${product.productName} (EU ${chosenSize}${hasVariants(product) ? `, ${chosenColor}` : ""}) to your bag!`
    );
    return true;
  };

  const onRemove = (input: CartItem) => {
    const targetKey = input.cartItemId || input._id;
    const exist = cartItems.find((item) => (item.cartItemId || item._id) === targetKey);
    if (!exist) return;
    if (exist.quantity === 1) {
      setCartItems(cartItems.filter((item) => (item.cartItemId || item._id) !== targetKey));
    } else {
      setCartItems(
        cartItems.map((item) =>
          (item.cartItemId || item._id) === targetKey ? { ...exist, quantity: exist.quantity - 1 } : item
        )
      );
    }
  };

  const onDelete = (input: CartItem) => {
    const targetKey = input.cartItemId || input._id;
    setCartItems(cartItems.filter((item) => (item.cartItemId || item._id) !== targetKey));
  };

  const onDeleteAll = () => {
    setCartItems([]);
    localStorage.removeItem("cart_items");
  };

  return {
    cartItems,
    onAdd,
    onRemove,
    onDelete,
    onDeleteAll,
    syncCart,
  };
}
