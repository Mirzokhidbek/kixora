import { Box, Button, Chip, FormControl, MenuItem, Select, Typography } from "@mui/material";
import TuneIcon from "@mui/icons-material/Tune";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import type { ProductInquiry } from "../../../lib/types/product";
import { PRICE_TIERS } from "./components/ProductFilters";
import { SORT_OPTION_LABELS } from "./catalogConstants";

interface CatalogToolbarProps {
  totalProducts: number;
  activeFilterCount: number;
  productsSearch: ProductInquiry;
  activeCollectionLabel: string;
  selectedSize: number | null;
  selectedColor?: string;
  selectedPriceTier?: string;
  inStockOnly: boolean;
  onOpenMobileFilters: () => void;
  onOrderChange: (order: string) => void;
  onClearCollection: () => void;
  onClearSearch: () => void;
  onToggleSize: (size: number) => void;
  onClearColor: () => void;
  onClearPriceTier: () => void;
  onClearInStock: () => void;
}

/** Result count, sort selector, mobile filter button, and quick-remove filter pills. */
export function CatalogToolbar({
  totalProducts,
  activeFilterCount,
  productsSearch,
  activeCollectionLabel,
  selectedSize,
  selectedColor,
  selectedPriceTier,
  inStockOnly,
  onOpenMobileFilters,
  onOrderChange,
  onClearCollection,
  onClearSearch,
  onToggleSize,
  onClearColor,
  onClearPriceTier,
  onClearInStock,
}: CatalogToolbarProps) {
  return (
    <>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2.5,
          flexWrap: "wrap",
          gap: 1.5,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Button
            variant="outlined"
            startIcon={<TuneIcon sx={{ fontSize: 17 }} />}
            onClick={onOpenMobileFilters}
            sx={{
              display: { xs: "inline-flex", md: "none" },
              bgcolor: "#FFFFFF",
              borderColor: "rgba(20, 20, 19, 0.12)",
              color: "#141413",
              borderRadius: "9999px",
              px: 2,
              py: 0.7,
              fontSize: "0.82rem",
              fontWeight: 700,
            }}
          >
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </Button>

          <Typography variant="body2" sx={{ color: "#6F6D66", fontWeight: 600, fontSize: "0.86rem" }}>
            <strong style={{ color: "#141413", fontWeight: 700 }}>{totalProducts}</strong> products
          </Typography>
        </Box>

        <FormControl size="small">
          <Select
            value={productsSearch.order || "createdAt"}
            onChange={(e) => onOrderChange(e.target.value)}
            IconComponent={KeyboardArrowDownIcon}
            renderValue={(val) => (
              <Box component="span" sx={{ display: "inline-flex", gap: 0.8, alignItems: "center" }}>
                <Box component="span" sx={{ color: "#6F6D66", fontWeight: 500 }}>
                  Sort by
                </Box>
                <Box component="span" sx={{ color: "#141413", fontWeight: 700 }}>
                  {SORT_OPTION_LABELS[String(val)] || "Featured"}
                </Box>
              </Box>
            )}
            sx={{
              bgcolor: "#FFFFFF",
              borderRadius: "9999px",
              fontSize: "0.83rem",
              px: 0.8,
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: "rgba(20, 20, 19, 0.09)",
              },
              "&:hover .MuiOutlinedInput-notchedOutline": {
                borderColor: "rgba(20, 20, 19, 0.25)",
              },
              "& .MuiSelect-select": {
                py: 0.9,
                pl: 1.5,
                pr: "34px !important",
              },
            }}
          >
            <MenuItem value="createdAt">Newest Drops</MenuItem>
            <MenuItem value="productViews">Most Popular</MenuItem>
            <MenuItem value="productPrice">Price: Low to High</MenuItem>
            <MenuItem value="ratingAvg">Top Rated</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {activeFilterCount > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8, mb: 2.5 }}>
          {productsSearch.productCollection && (
            <Chip
              size="small"
              label={activeCollectionLabel}
              onDelete={onClearCollection}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
          {productsSearch.search && (
            <Chip
              size="small"
              label={`Search: "${productsSearch.search}"`}
              onDelete={onClearSearch}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
          {selectedSize && (
            <Chip
              size="small"
              label={`EU ${selectedSize}`}
              onDelete={() => onToggleSize(selectedSize)}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
          {selectedColor && (
            <Chip
              size="small"
              label={selectedColor}
              onDelete={onClearColor}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
          {selectedPriceTier && (
            <Chip
              size="small"
              label={PRICE_TIERS.find((t) => t.id === selectedPriceTier)?.label || "Price"}
              onDelete={onClearPriceTier}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
          {inStockOnly && (
            <Chip
              size="small"
              label="In stock only"
              onDelete={onClearInStock}
              sx={{ bgcolor: "#FFFFFF", border: "1px solid rgba(20,20,19,0.1)", fontWeight: 600 }}
            />
          )}
        </Box>
      )}
    </>
  );
}
