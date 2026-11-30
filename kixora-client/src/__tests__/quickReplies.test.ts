import { describe, expect, it } from "vitest";
import { buildContextualQuickReplies } from "../features/ai-assistant/components/quickReplies";

describe("buildContextualQuickReplies", () => {
  it("returns empty array when no products are shown", () => {
    expect(buildContextualQuickReplies({ productsCount: 0 })).toEqual([]);
  });

  it("tailors single-product replies without suggesting Compare and honors requestedSize", () => {
    const withSize = buildContextualQuickReplies({
      productsCount: 1,
      activeFilters: { color: "Black", size: 42 },
      primaryProductName: "Nike Dunk Low.",
      requestedSize: 42,
    });
    expect(withSize).toEqual([
      "Add EU 42 to bag",
      "Show similar styles",
      "Shipping & return policy",
    ]);
    expect(withSize).not.toContain("Compare the first two");
    expect(withSize.length).toBeLessThanOrEqual(3);

    const withoutSize = buildContextualQuickReplies({
      productsCount: 1,
      activeFilters: { color: "Black" },
      primaryProductName: "Nike Dunk Low.",
    });
    expect(withoutSize).toEqual([
      "Tell me more about Nike Dunk Low",
      "Show similar styles",
      "Shipping & return policy",
    ]);
  });

  it("includes Compare and Under $150 for multi-product results without prior price cap", () => {
    const chips = buildContextualQuickReplies({
      productsCount: 3,
      activeFilters: { collection: "RUNNING" },
    });
    expect(chips).toEqual([
      "Compare the first two",
      "Shipping & return policy",
      "Under $150",
    ]);
  });

  it("never suggests Under $150 when activeFilters.max_price is already <= 150", () => {
    const exact150 = buildContextualQuickReplies({
      productsCount: 2,
      activeFilters: { max_price: 150 },
    });
    expect(exact150).toEqual([
      "Compare the first two",
      "Shipping & return policy",
      "Sort by rating",
    ]);
    expect(exact150.some((c) => c.includes("150"))).toBe(false);

    const under120 = buildContextualQuickReplies({
      productsCount: 4,
      activeFilters: { max_price: 120, size: 42 },
    });
    expect(under120).toEqual([
      "Compare the first two",
      "Shipping & return policy",
      "Sort by rating",
    ]);
    expect(under120.some((c) => c.includes("150"))).toBe(false);
  });
});
