export interface QuickRepliesInput {
  productsCount: number;
  activeFilters?: Record<string, unknown> | null;
  primaryProductName?: string;
  requestedSize?: number | null;
}

/**
 * Generates up to 3 high-value, non-redundant contextual quick-reply chips
 * tailored to the current AI showcase count and active search filters.
 */
export function buildContextualQuickReplies({
  productsCount,
  activeFilters,
  primaryProductName,
  requestedSize,
}: QuickRepliesInput): string[] {
  if (!productsCount || productsCount <= 0) {
    return [];
  }

  const filters = activeFilters ?? {};
  const rawMaxPrice = filters.max_price;
  const parsedMaxPrice =
    rawMaxPrice !== undefined && rawMaxPrice !== null && rawMaxPrice !== ""
      ? Number(rawMaxPrice)
      : NaN;
  const hasSub150Filter = !Number.isNaN(parsedMaxPrice) && parsedMaxPrice <= 150;

  const rawSize = requestedSize ?? filters.size;
  const resolvedSize =
    rawSize !== undefined && rawSize !== null && rawSize !== "" && !Number.isNaN(Number(rawSize))
      ? Number(rawSize)
      : null;

  if (productsCount === 1) {
    const cleanName = (primaryProductName || "").trim().replace(/\.+$/, "");
    const firstAction =
      resolvedSize !== null
        ? `Add EU ${resolvedSize} to bag`
        : cleanName
        ? `Tell me more about ${cleanName}`
        : "Tell me more about this pair";

    return [firstAction, "Show similar styles", "Shipping & return policy"].slice(0, 3);
  }

  const multiChips: string[] = [
    "Compare the first two",
    "Shipping & return policy",
    hasSub150Filter ? "Sort by rating" : "Under $150",
  ];

  return multiChips.slice(0, 3);
}
