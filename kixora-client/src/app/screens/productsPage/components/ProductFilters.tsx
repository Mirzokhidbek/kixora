import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  Button,
  Switch,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { ProductCollection } from "../../../../lib/enums/common.enum";

export interface PriceTier {
  id: string;
  label: string;
  min?: number;
  max?: number;
}

export const PRICE_TIERS: PriceTier[] = [
  { id: "under-120", label: "Under $120", max: 119.99 },
  { id: "120-160", label: "$120 to $160", min: 120, max: 160 },
  { id: "160-200", label: "$160 to $200", min: 160.01, max: 200 },
  { id: "over-200", label: "Over $200", min: 200.01 },
];

interface CategoryOption {
  label: string;
  value: ProductCollection | undefined;
}

export const CATEGORIES: CategoryOption[] = [
  { label: "All Footwear", value: undefined },
  { label: "Sneakers", value: ProductCollection.SNEAKERS },
  { label: "Running", value: ProductCollection.RUNNING },
  { label: "Boots", value: ProductCollection.BOOTS },
  { label: "Casual", value: ProductCollection.CASUAL },
  { label: "Limited Drops", value: ProductCollection.LIMITED_DROP },
];

const SIZE_LIST = [38, 39, 40, 41, 42, 43, 44, 45];

const COLOR_SWATCHES: Record<string, string> = {
  Black: "#141413",
  White: "#FAF9F6",
  Grey: "#9CA3AF",
  Red: "#DC2626",
  Navy: "#1E3A8A",
  Sand: "#D6C5A9",
  Olive: "#556B2F",
};

export interface CatalogFacets {
  total: number;
  inStockCount: number;
  byCollection: Record<string, number>;
  byColor: Record<string, number>;
  byPriceTier: Record<string, number>;
}

interface ProductFiltersProps {
  searchText: string;
  onSearchTextChange: (val: string) => void;
  onSearchSubmit: () => void;
  selectedCollection: ProductCollection | undefined;
  onSelectCollection: (col?: ProductCollection) => void;
  selectedSize: number | null;
  onSelectSize: (size: number) => void;
  selectedColor: string | undefined;
  onSelectColor: (color?: string) => void;
  selectedPriceTier: string | undefined;
  onSelectPriceTier: (tierId?: string) => void;
  inStockOnly: boolean;
  onToggleInStock: (checked: boolean) => void;
  facets: CatalogFacets;
  onResetFilters: () => void;
}

export function ProductFilters({
  searchText,
  onSearchTextChange,
  onSearchSubmit,
  selectedCollection,
  onSelectCollection,
  selectedSize,
  onSelectSize,
  selectedColor,
  onSelectColor,
  selectedPriceTier,
  onSelectPriceTier,
  inStockOnly,
  onToggleInStock,
  facets,
  onResetFilters,
}: ProductFiltersProps) {
  const maxPriceTierCount = Math.max(
    1,
    ...PRICE_TIERS.map((t) => facets.byPriceTier[t.id] || 0)
  );

  const availableColors = Object.keys(COLOR_SWATCHES).filter(
    (c) => (facets.byColor[c] || 0) > 0 || selectedColor === c
  );

  return (
    <Box
      sx={{
        p: 2.8,
        bgcolor: "#FFFFFF",
        borderRadius: "22px",
        border: "1px solid rgba(20, 20, 19, 0.07)",
        boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
        position: { md: "sticky" },
        top: { md: 96 },
      }}
    >
      {/* Header */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
        <Typography
          variant="h6"
          sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", fontSize: "1.15rem" }}
        >
          Filters
        </Typography>
      </Box>

      {/* Search Bar */}
      <TextField
        fullWidth
        size="small"
        placeholder="Search models..."
        value={searchText}
        onChange={(e) => onSearchTextChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSearchSubmit()}
        sx={{
          mb: 2.5,
          "& .MuiOutlinedInput-root": {
            borderRadius: "12px",
            bgcolor: "#F3F2EE",
            fontSize: "0.84rem",
            "& fieldset": { borderColor: "transparent" },
            "&:hover fieldset": { borderColor: "rgba(20,20,19,0.16)" },
            "&.Mui-focused fieldset": { borderColor: "#141413", borderWidth: "1.5px" },
          },
        }}
        slotProps={{
          htmlInput: {
            "aria-label": "Search footwear models",
          },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton size="small" onClick={onSearchSubmit} aria-label="Submit search">
                  <SearchIcon fontSize="small" sx={{ color: "#141413" }} />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      {/* Category Pills with Live Counts */}
      <Typography variant="caption" sx={{ fontWeight: 700, color: "#6F6D66", display: "block", mb: 1.1 }}>
        Collection
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8, mb: 2.6 }}>
        {CATEGORIES.map((cat) => {
          const isSelected = selectedCollection === cat.value;
          const count = cat.value
            ? facets.byCollection[cat.value] ?? 0
            : facets.total;
          return (
            <Box
              key={cat.label}
              component="button"
              type="button"
              onClick={() => onSelectCollection(cat.value)}
              sx={{
                py: 0.65,
                px: 1.35,
                borderRadius: "9999px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.6,
                fontFamily: "inherit",
                bgcolor: isSelected ? "#141413" : "#FFFFFF",
                color: isSelected ? "#FFFFFF" : "#141413",
                border: isSelected
                  ? "1px solid #141413"
                  : "1px solid rgba(20, 20, 19, 0.11)",
                fontWeight: 600,
                fontSize: "0.79rem",
                transition: "all 0.15s ease",
                "&:hover": {
                  bgcolor: isSelected ? "#141413" : "#F3F2EE",
                  borderColor: "#141413",
                },
              }}
            >
              <span>{cat.label}</span>
              <Box
                component="span"
                sx={{
                  fontSize: "0.72rem",
                  opacity: isSelected ? 0.72 : 0.45,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {count}
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* Color Filter Pills */}
      {availableColors.length > 0 && (
        <Box sx={{ mb: 2.6 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: "#6F6D66", display: "block", mb: 1.1 }}>
            Color
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8 }}>
            {availableColors.map((color) => {
              const isSelected = selectedColor === color;
              const count = facets.byColor[color] || 0;
              return (
                <Box
                  key={color}
                  component="button"
                  type="button"
                  onClick={() => onSelectColor(isSelected ? undefined : color)}
                  sx={{
                    py: 0.55,
                    px: 1.2,
                    borderRadius: "9999px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.65,
                    fontFamily: "inherit",
                    bgcolor: isSelected ? "#141413" : "#FFFFFF",
                    color: isSelected ? "#FFFFFF" : "#141413",
                    border: isSelected
                      ? "1px solid #141413"
                      : "1px solid rgba(20, 20, 19, 0.11)",
                    fontWeight: 600,
                    fontSize: "0.77rem",
                    transition: "all 0.15s ease",
                    "&:hover": {
                      bgcolor: isSelected ? "#141413" : "#F3F2EE",
                    },
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      bgcolor: COLOR_SWATCHES[color] || "#D1D5DB",
                      border: color === "White" ? "1px solid #D1D5DB" : "none",
                      flexShrink: 0,
                    }}
                  />
                  <span>{color}</span>
                  <Box component="span" sx={{ fontSize: "0.7rem", opacity: isSelected ? 0.72 : 0.45 }}>
                    {count}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* Size (EU) Pill Grid */}
      <Typography variant="caption" sx={{ fontWeight: 700, color: "#6F6D66", display: "block", mb: 1.1 }}>
        Shoe Size (EU)
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 0.8, mb: 2.6 }}>
        {SIZE_LIST.map((size) => {
          const isSelected = selectedSize === size;
          return (
            <Button
              key={size}
              onClick={() => onSelectSize(size)}
              sx={{
                minWidth: 0,
                py: 0.65,
                borderRadius: "10px",
                border: isSelected ? "1.5px solid #141413" : "1px solid rgba(20, 20, 19, 0.11)",
                bgcolor: isSelected ? "#141413" : "#FFFFFF",
                color: isSelected ? "#FFFFFF" : "#141413",
                fontWeight: 700,
                fontSize: "0.8rem",
                boxShadow: "none",
                "&:hover": {
                  bgcolor: isSelected ? "#141413" : "#F3F2EE",
                  boxShadow: "none",
                },
              }}
            >
              {size}
            </Button>
          );
        })}
      </Box>

      {/* Price Distribution Bar Filters (Hollis Style) */}
      <Typography variant="caption" sx={{ fontWeight: 700, color: "#6F6D66", display: "block", mb: 1.2 }}>
        Price
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.1, mb: 2.8 }}>
        {PRICE_TIERS.map((tier) => {
          const count = facets.byPriceTier[tier.id] || 0;
          const pct = Math.round((count / maxPriceTierCount) * 100);
          const isSelected = selectedPriceTier === tier.id;
          return (
            <Box
              key={tier.id}
              component="button"
              type="button"
              onClick={() => onSelectPriceTier(isSelected ? undefined : tier.id)}
              sx={{
                display: "grid",
                gridTemplateColumns: "78px 1fr 22px",
                alignItems: "center",
                gap: 1.2,
                background: "none",
                border: "none",
                p: 0,
                cursor: "pointer",
                textAlign: "left",
                fontFamily: "inherit",
              }}
            >
              <Typography
                component="span"
                sx={{
                  fontSize: "0.78rem",
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? "#141413" : "#3F3E3A",
                  whiteSpace: "nowrap",
                }}
              >
                {tier.label}
              </Typography>
              <Box
                className="kx-hatched-track"
                sx={{
                  height: 7,
                  borderRadius: "9999px",
                  bgcolor: "#F1EFE9",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <Box
                  sx={{
                    width: `${pct}%`,
                    height: "100%",
                    borderRadius: "9999px",
                    bgcolor: isSelected ? "#F0522A" : "#9E9B92",
                    transition: "width 0.3s ease, background-color 0.2s ease",
                  }}
                />
              </Box>
              <Typography
                component="span"
                sx={{
                  fontSize: "0.75rem",
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? "#141413" : "#96938A",
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {count}
              </Typography>
            </Box>
          );
        })}
      </Box>

      {/* Availability Toggle */}
      <Typography variant="caption" sx={{ fontWeight: 700, color: "#6F6D66", display: "block", mb: 0.8 }}>
        Availability
      </Typography>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          mb: 2.5,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.8 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, color: "#141413", fontSize: "0.84rem" }}>
            In stock
          </Typography>
          <Typography variant="caption" sx={{ color: "#96938A", fontWeight: 600 }}>
            {facets.inStockCount}
          </Typography>
        </Box>
        <Switch
          checked={inStockOnly}
          onChange={(e) => onToggleInStock(e.target.checked)}
          slotProps={{ input: { "aria-label": "Filter in stock only" } }}
          sx={{
            width: 44,
            height: 24,
            padding: 0,
            "& .MuiSwitch-switchBase": {
              padding: "2px",
              "&.Mui-checked": {
                transform: "translateX(20px)",
                color: "#FFFFFF",
                "& + .MuiSwitch-track": {
                  backgroundColor: "#141413",
                  opacity: 1,
                },
              },
            },
            "& .MuiSwitch-thumb": {
              width: 20,
              height: 20,
              boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
            },
            "& .MuiSwitch-track": {
              borderRadius: 9999,
              backgroundColor: "#DDDAD1",
              opacity: 1,
            },
          }}
        />
      </Box>

      <Button
        fullWidth
        variant="outlined"
        startIcon={<RestartAltIcon sx={{ fontSize: 16 }} />}
        onClick={onResetFilters}
        sx={{
          borderRadius: "9999px",
          borderColor: "rgba(20, 20, 19, 0.14)",
          color: "#6F6D66",
          fontWeight: 600,
          fontSize: "0.8rem",
          py: 0.85,
          textTransform: "none",
          "&:hover": {
            borderColor: "#141413",
            color: "#141413",
            bgcolor: "#F3F2EE",
          },
        }}
      >
        Reset Filters
      </Button>
    </Box>
  );
}

export default ProductFilters;
