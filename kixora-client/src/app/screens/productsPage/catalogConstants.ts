import { ProductCollection } from "../../../lib/enums/common.enum";

export const CATALOG_PAGE_LIMIT = 9;
export const FACETS_SNAPSHOT_LIMIT = 50;

export const COLLECTION_COPY: Record<string, { title: string; subtitle: string }> = {
  ALL: {
    title: "All Footwear",
    subtitle:
      "Performance runners, sculpted street sneakers, and tailored boots filtered by collection, size, price, and stock.",
  },
  SNEAKERS: {
    title: "Sneakers",
    subtitle:
      "Minimalist low-tops and heritage court silhouettes built from full-grain leather and responsive foam.",
  },
  RUNNING: {
    title: "Running",
    subtitle:
      "Carbon-plated race trainers and featherlight knit runners engineered for daily mileage and grip.",
  },
  BOOTS: {
    title: "Boots",
    subtitle:
      "Weather-sealed alpine leather and suede Chelsea silhouettes designed for city winters and rough terrain.",
  },
  CASUAL: {
    title: "Casual",
    subtitle:
      "Breathable slip-ons, loafers, and tailored studio trainers crafted for effortless all-day movement.",
  },
  LIMITED_DROP: {
    title: "Limited Drops",
    subtitle:
      "Small-batch collector editions with metallic hardware, numbered runs, and flagship cushioning.",
  },
};

export const SORT_OPTION_LABELS: Record<string, string> = {
  createdAt: "Newest Drops",
  productViews: "Most Popular",
  productPrice: "Price: Low to High",
  ratingAvg: "Top Rated",
};

export function parseCatalogUrlFilters(search: string): {
  collection?: ProductCollection;
  query: string;
} {
  const params = new URLSearchParams(search);
  const rawCol = params.get("collection")?.toUpperCase();
  const validCol = Object.values(ProductCollection).includes(rawCol as ProductCollection)
    ? (rawCol as ProductCollection)
    : undefined;
  return {
    collection: validCol,
    query: params.get("search") || "",
  };
}
