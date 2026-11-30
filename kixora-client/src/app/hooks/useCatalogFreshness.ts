import { useEffect, useRef } from "react";
import { productService } from "../services/ProductService";

const FOCUS_THROTTLE_MS = 15_000;

/**
 * Watches lightweight `GET /product/version` on mount and tab focus (throttled)
 * and invokes `onVersionChanged` whenever admin catalog edits change the version.
 */
export function useCatalogFreshness(onVersionChanged: () => void) {
  const lastVersionRef = useRef<number | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    productService.getCatalogVersion().then((v) => {
      if (active && v !== null) lastVersionRef.current = v;
    });

    const handleFocusRefresh = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastCheckAtRef.current < FOCUS_THROTTLE_MS) return;
      lastCheckAtRef.current = now;
      productService.getCatalogVersion().then((latestVersion) => {
        if (!active || latestVersion === null) return;
        if (lastVersionRef.current !== null && latestVersion !== lastVersionRef.current) {
          lastVersionRef.current = latestVersion;
          onVersionChanged();
        } else if (lastVersionRef.current === null) {
          lastVersionRef.current = latestVersion;
        }
      });
    };

    window.addEventListener("focus", handleFocusRefresh);
    document.addEventListener("visibilitychange", handleFocusRefresh);
    return () => {
      active = false;
      window.removeEventListener("focus", handleFocusRefresh);
      document.removeEventListener("visibilitychange", handleFocusRefresh);
    };
  }, [onVersionChanged]);
}
