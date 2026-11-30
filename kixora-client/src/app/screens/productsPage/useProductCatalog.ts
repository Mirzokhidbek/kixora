import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import { productService } from "../../services/ProductService";
import { useCatalogFreshness } from "../../hooks/useCatalogFreshness";
import { ProductCollection } from "../../../lib/enums/common.enum";
import type { Product, ProductInquiry } from "../../../lib/types/product";
import { CATEGORIES, PRICE_TIERS, type CatalogFacets } from "./components/ProductFilters";
import { setProducts } from "./slice";
import { retrieveProducts } from "./selector";
import {
  CATALOG_PAGE_LIMIT,
  COLLECTION_COPY,
  FACETS_SNAPSHOT_LIMIT,
  parseCatalogUrlFilters,
} from "./catalogConstants";

const actionDispatch = (dispatch: Dispatch) => ({
  setProducts: (data: Product[]) => dispatch(setProducts(data)),
});

/** Manages catalog queries, client/server stock filtering, facets, and freshness syncing. */
export function useProductCatalog() {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { setProducts } = useMemo(() => actionDispatch(dispatch), [dispatch]);
  const products = useSelector(retrieveProducts);

  const initialUrl = useMemo(() => parseCatalogUrlFilters(location.search), [location.search]);

  const [productsSearch, setProductsSearch] = useState<ProductInquiry>(() => ({
    page: 1,
    limit: CATALOG_PAGE_LIMIT,
    order: "createdAt",
    productCollection: initialUrl.collection,
    search: initialUrl.query,
    size: undefined,
    color: undefined,
    minPrice: undefined,
    maxPrice: undefined,
  }));

  const [searchText, setSearchText] = useState(initialUrl.query);
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [selectedPriceTier, setSelectedPriceTier] = useState<string | undefined>(undefined);
  const [inStockOnly, setInStockOnlyState] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [totalProducts, setTotalProducts] = useState(0);
  const [catalogSnapshot, setCatalogSnapshot] = useState<Product[]>([]);
  const fetchSeqRef = useRef(0);

  const loadFacets = useCallback(() => {
    productService
      .getProducts({ page: 1, limit: FACETS_SNAPSHOT_LIMIT, order: "productViews" })
      .then((list) => setCatalogSnapshot(list))
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(() => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);

    if (inStockOnly) {
      // Page through matching products within backend max limit (50) so in-stock pagination is exact.
      const fetchInStockPool = async () => {
        const first = await productService.getProductsPage({
          ...productsSearch,
          page: 1,
          limit: FACETS_SNAPSHOT_LIMIT,
        });
        const all: Product[] = [...first.products];
        const totalPages = Math.min(5, Math.ceil(first.total / FACETS_SNAPSHOT_LIMIT));
        for (let p = 2; p <= totalPages; p++) {
          const next = await productService.getProductsPage({
            ...productsSearch,
            page: p,
            limit: FACETS_SNAPSHOT_LIMIT,
          });
          all.push(...next.products);
        }
        return all.filter((p) => (p.productLeftCount ?? 0) > 0);
      };

      fetchInStockPool()
        .then((inStockPool) => {
          if (seq !== fetchSeqRef.current) return;
          const start = (productsSearch.page - 1) * CATALOG_PAGE_LIMIT;
          setProducts(inStockPool.slice(start, start + CATALOG_PAGE_LIMIT));
          setTotalProducts(inStockPool.length);
        })
        .catch((err) => console.log("Products fetch error:", err))
        .finally(() => {
          if (seq === fetchSeqRef.current) setLoading(false);
        });
      return;
    }

    productService
      .getProductsPage(productsSearch)
      .then(({ products: list, total }) => {
        if (seq !== fetchSeqRef.current) return;
        setProducts(list);
        setTotalProducts(total);
      })
      .catch((err) => console.log("Products fetch error:", err))
      .finally(() => {
        if (seq === fetchSeqRef.current) setLoading(false);
      });
  }, [productsSearch, inStockOnly, setProducts]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadFacets();
  }, [loadFacets]);

  const refreshCatalog = useCallback(() => {
    loadProducts();
    loadFacets();
  }, [loadProducts, loadFacets]);

  useCatalogFreshness(refreshCatalog);

  const facets: CatalogFacets = useMemo(() => {
    const source = catalogSnapshot.length ? catalogSnapshot : products;
    const byCollection: Record<string, number> = {};
    const byColor: Record<string, number> = {};
    const byPriceTier: Record<string, number> = {};
    let inStockCount = 0;

    for (const item of source) {
      const col = item.productCollection;
      if (col) byCollection[col] = (byCollection[col] || 0) + 1;
      if ((item.productLeftCount ?? 0) > 0) inStockCount += 1;

      for (const c of item.productColors || []) {
        const clean = c.trim();
        if (clean && !clean.startsWith("#")) {
          const normalized = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
          byColor[normalized] = (byColor[normalized] || 0) + 1;
        }
      }

      for (const tier of PRICE_TIERS) {
        const minOk = tier.min === undefined || item.productPrice >= tier.min;
        const maxOk = tier.max === undefined || item.productPrice <= tier.max;
        if (minOk && maxOk) {
          byPriceTier[tier.id] = (byPriceTier[tier.id] || 0) + 1;
        }
      }
    }

    return {
      total: source.length || totalProducts,
      inStockCount,
      byCollection,
      byColor,
      byPriceTier,
    };
  }, [catalogSnapshot, products, totalProducts]);

  const spotlightProduct = useMemo(() => {
    const pool = catalogSnapshot.length ? catalogSnapshot : products;
    if (!pool.length) return null;
    if (productsSearch.productCollection) {
      const match = pool.find((p) => p.productCollection === productsSearch.productCollection);
      if (match) return match;
    }
    return pool[0];
  }, [catalogSnapshot, products, productsSearch.productCollection]);

  const pageCount = Math.max(1, Math.ceil(totalProducts / CATALOG_PAGE_LIMIT));

  const searchProductHandler = () => {
    setProductsSearch((prev) => ({ ...prev, page: 1, search: searchText }));
  };

  const clearSearchQuery = () => {
    setSearchText("");
    setProductsSearch((prev) => ({ ...prev, page: 1, search: "" }));
  };

  const collectionHandler = (collection?: ProductCollection) => {
    setProductsSearch((prev) => ({ ...prev, page: 1, productCollection: collection }));
  };

  const sizeHandler = (size: number) => {
    const newSize = selectedSize === size ? null : size;
    setSelectedSize(newSize);
    setProductsSearch((prev) => ({ ...prev, page: 1, size: newSize || undefined }));
  };

  const colorHandler = (color?: string) => {
    setSelectedColor(color);
    setProductsSearch((prev) => ({ ...prev, page: 1, color }));
  };

  const priceTierHandler = (tierId?: string) => {
    setSelectedPriceTier(tierId);
    const tier = PRICE_TIERS.find((t) => t.id === tierId);
    setProductsSearch((prev) => ({ ...prev, page: 1, minPrice: tier?.min, maxPrice: tier?.max }));
  };

  const setInStockOnly = (checked: boolean) => {
    setInStockOnlyState(checked);
    setProductsSearch((prev) => ({ ...prev, page: 1 }));
  };

  const orderHandler = (order: string) => {
    setProductsSearch((prev) => ({ ...prev, page: 1, order }));
  };

  const paginationHandler = (_: React.ChangeEvent<unknown>, value: number) => {
    setProductsSearch((prev) => ({ ...prev, page: value }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetFilters = () => {
    setSearchText("");
    setSelectedSize(null);
    setSelectedColor(undefined);
    setSelectedPriceTier(undefined);
    setInStockOnlyState(false);
    setProductsSearch({
      page: 1,
      limit: CATALOG_PAGE_LIMIT,
      order: "createdAt",
      productCollection: undefined,
      search: "",
      size: undefined,
      color: undefined,
      minPrice: undefined,
      maxPrice: undefined,
    });
    if (location.search) navigate("/products", { replace: true });
  };

  const activeCollectionKey = productsSearch.productCollection || "ALL";
  const heroCopy = COLLECTION_COPY[activeCollectionKey] || COLLECTION_COPY.ALL;
  const activeCollectionLabel =
    CATEGORIES.find((c) => c.value === productsSearch.productCollection)?.label || "All Footwear";

  const activeFilterCount =
    (productsSearch.productCollection ? 1 : 0) +
    (productsSearch.search ? 1 : 0) +
    (selectedSize ? 1 : 0) +
    (selectedColor ? 1 : 0) +
    (selectedPriceTier ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  return {
    products,
    productsSearch,
    searchText,
    setSearchText,
    selectedSize,
    selectedColor,
    selectedPriceTier,
    inStockOnly,
    loading,
    totalProducts,
    facets,
    spotlightProduct,
    pageCount,
    heroCopy,
    activeCollectionLabel,
    activeFilterCount,
    searchProductHandler,
    clearSearchQuery,
    collectionHandler,
    sizeHandler,
    colorHandler,
    priceTierHandler,
    setInStockOnly,
    orderHandler,
    paginationHandler,
    resetFilters,
  };
}
