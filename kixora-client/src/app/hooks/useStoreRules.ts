import { useState, useEffect } from "react";
import { httpClient } from "../../lib/api/httpClient";
import { FREE_DELIVERY_THRESHOLD, DELIVERY_FEE } from "../../lib/pricing";

export interface StoreRules {
  storeName: string;
  currency: string;
  freeDeliveryThreshold: number;
  deliveryFee: number;
  pointsPerDollar: number;
  returnDays: number;
  euSizes: number[];
  collections: string[];
  orderStatuses: string[];
  cancellableByMemberStatuses: string[];
  catalogVersion?: number;
}

export const DEFAULT_STORE_RULES: StoreRules = {
  storeName: "Kixora Premium Footwear",
  currency: "USD",
  freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD, // 100
  deliveryFee: DELIVERY_FEE,                     // 5
  pointsPerDollar: 10,
  returnDays: 30,
  euSizes: [38, 39, 40, 41, 42, 43, 44, 45],
  collections: ["SNEAKERS", "RUNNING", "BOOTS", "CASUAL", "LIMITED_DROP"],
  orderStatuses: ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"],
  cancellableByMemberStatuses: ["PENDING_PAYMENT"],
};

// Module-level cached promise so GET /store/rules is fetched only once across the application lifecycle
let storeRulesPromise: Promise<StoreRules> | null = null;
let cachedStoreRules: StoreRules = DEFAULT_STORE_RULES;

/**
 * Fetches authoritative store rules from Express GET /store/rules once.
 */
export async function fetchStoreRules(forceRefresh = false): Promise<StoreRules> {
  if (storeRulesPromise && !forceRefresh) return storeRulesPromise;

  storeRulesPromise = httpClient
    .get<StoreRules>("/store/rules")
    .then((res) => {
      cachedStoreRules = { ...DEFAULT_STORE_RULES, ...res.data };
      return cachedStoreRules;
    })
    .catch((err) => {
      console.warn("Could not fetch remote store rules, using defaults:", err);
      return cachedStoreRules || DEFAULT_STORE_RULES;
    });

  return storeRulesPromise;
}

/**
 * Synchronous snapshot of the currently cached store rules.
 */
export function getCachedStoreRules(): StoreRules {
  return cachedStoreRules;
}

/**
 * React hook exposing authoritative store rules, delivery thresholds, and return policies.
 */
export function useStoreRules() {
  const [rules, setRules] = useState<StoreRules>(cachedStoreRules);
  const [loading, setLoading] = useState<boolean>(!storeRulesPromise);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchStoreRules()
      .then((data) => {
        if (mounted) {
          setRules(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err);
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return {
    rules,
    loading,
    error,
    freeDeliveryThreshold: rules.freeDeliveryThreshold,
    deliveryFee: rules.deliveryFee,
    returnDays: rules.returnDays,
    calculateDelivery: (subtotal: number) =>
      subtotal > 0 && subtotal < rules.freeDeliveryThreshold ? rules.deliveryFee : 0,
  };
}

export default useStoreRules;
