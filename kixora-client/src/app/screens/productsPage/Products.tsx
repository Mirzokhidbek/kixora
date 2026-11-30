import { useState } from "react";
import {
  Container,
  Typography,
  Box,
  Grid,
  Button,
  Pagination,
  Skeleton,
  Drawer,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useLocation, useNavigate } from "react-router-dom";

import { useWishlist } from "../../hooks/useWishlist";
import type { Product } from "../../../lib/types/product";
import type { ProductCollection } from "../../../lib/enums/common.enum";
import { ProductFilters } from "./components/ProductFilters";
import { ProductCard } from "./components/ProductCard";
import { useProductCatalog } from "./useProductCatalog";
import { CatalogHero } from "./CatalogHero";
import { CatalogToolbar } from "./CatalogToolbar";

interface ProductsProps {
  onAdd?: (item: any, quantity?: number, size?: number, color?: string) => void;
}

export function Products({ onAdd }: ProductsProps) {
  const location = useLocation();
  return <ProductsCatalog key={location.search || "catalog"} onAdd={onAdd} />;
}

function ProductsCatalog({ onAdd }: ProductsProps) {
  const navigate = useNavigate();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const catalog = useProductCatalog();

  const handleToggleWishlist = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    toggleWishlist(product);
  };

  const filterPanel = (
    <ProductFilters
      searchText={catalog.searchText}
      onSearchTextChange={catalog.setSearchText}
      onSearchSubmit={catalog.searchProductHandler}
      selectedCollection={catalog.productsSearch.productCollection as ProductCollection | undefined}
      onSelectCollection={catalog.collectionHandler}
      selectedSize={catalog.selectedSize}
      onSelectSize={catalog.sizeHandler}
      selectedColor={catalog.selectedColor}
      onSelectColor={catalog.colorHandler}
      selectedPriceTier={catalog.selectedPriceTier}
      onSelectPriceTier={catalog.priceTierHandler}
      inStockOnly={catalog.inStockOnly}
      onToggleInStock={catalog.setInStockOnly}
      facets={catalog.facets}
      onResetFilters={catalog.resetFilters}
    />
  );

  return (
    <Box sx={{ pt: { xs: 3, md: 4.5 }, pb: 9, bgcolor: "#F3F2EE", minHeight: "88vh" }}>
      <Container maxWidth="lg">
        <CatalogHero
          title={catalog.heroCopy.title}
          subtitle={catalog.heroCopy.subtitle}
          activeCollectionLabel={catalog.activeCollectionLabel}
          spotlightProduct={catalog.spotlightProduct}
          onResetCollection={() => catalog.collectionHandler(undefined)}
          onOpenSpotlight={(productId) => navigate(`/products/${productId}`)}
        />

        <Grid container spacing={3.5}>
          <Grid size={{ xs: 12, md: 3.3 }} sx={{ display: { xs: "none", md: "block" } }}>
            {filterPanel}
          </Grid>

          <Grid size={{ xs: 12, md: 8.7 }}>
            <CatalogToolbar
              totalProducts={catalog.totalProducts}
              activeFilterCount={catalog.activeFilterCount}
              productsSearch={catalog.productsSearch}
              activeCollectionLabel={catalog.activeCollectionLabel}
              selectedSize={catalog.selectedSize}
              selectedColor={catalog.selectedColor}
              selectedPriceTier={catalog.selectedPriceTier}
              inStockOnly={catalog.inStockOnly}
              onOpenMobileFilters={() => setMobileFiltersOpen(true)}
              onOrderChange={catalog.orderHandler}
              onClearCollection={() => catalog.collectionHandler(undefined)}
              onClearSearch={catalog.clearSearchQuery}
              onToggleSize={catalog.sizeHandler}
              onClearColor={() => catalog.colorHandler(undefined)}
              onClearPriceTier={() => catalog.priceTierHandler(undefined)}
              onClearInStock={() => catalog.setInStockOnly(false)}
            />

            {catalog.loading && (
              <Grid container spacing={2.5}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <Grid key={n} size={{ xs: 12, sm: 6, md: 4 }}>
                    <Box
                      sx={{
                        p: 1.4,
                        bgcolor: "#FFFFFF",
                        borderRadius: "20px",
                        border: "1px solid rgba(20,20,19,0.07)",
                      }}
                    >
                      <Skeleton variant="rounded" height={175} sx={{ borderRadius: "14px", mb: 1.5, bgcolor: "#ECEAE3" }} />
                      <Skeleton variant="text" width="75%" height={24} sx={{ mb: 0.4 }} />
                      <Skeleton variant="text" width="55%" height={18} sx={{ mb: 1.6 }} />
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <Skeleton variant="text" width="42%" height={26} />
                        <Skeleton variant="circular" width={36} height={36} />
                      </Box>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}

            {!catalog.loading && catalog.products.length === 0 && (
              <Box
                sx={{
                  py: 9,
                  px: 3,
                  textAlign: "center",
                  bgcolor: "#FFFFFF",
                  borderRadius: "22px",
                  border: "1px dashed rgba(20, 20, 19, 0.16)",
                }}
              >
                <Typography variant="h6" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mb: 1 }}>
                  No footwear matches those filters
                </Typography>
                <Typography variant="body2" sx={{ color: "#6F6D66", mb: 3 }}>
                  Try adjusting your size, color, or price range, or reset filters to browse the full collection.
                </Typography>
                <Button
                  variant="contained"
                  onClick={catalog.resetFilters}
                  sx={{
                    bgcolor: "#141413",
                    color: "#FFFFFF",
                    borderRadius: "9999px",
                    fontWeight: 700,
                    px: 3,
                  }}
                >
                  Reset All Filters
                </Button>
              </Box>
            )}

            {!catalog.loading && catalog.products.length > 0 && (
              <Grid container spacing={2.5}>
                {catalog.products.map((product) => (
                  <Grid key={product._id} size={{ xs: 12, sm: 6, md: 4 }}>
                    <ProductCard
                      product={product}
                      isFav={isInWishlist(product._id)}
                      selectedSize={catalog.selectedSize}
                      onToggleWishlist={handleToggleWishlist}
                      onAdd={onAdd}
                    />
                  </Grid>
                ))}
              </Grid>
            )}

            {catalog.pageCount > 1 && (
              <Box sx={{ display: "flex", justifyContent: "center", mt: 5 }}>
                <Pagination
                  count={catalog.pageCount}
                  page={catalog.productsSearch.page}
                  onChange={catalog.paginationHandler}
                  sx={{
                    "& .MuiPaginationItem-root": {
                      fontWeight: 700,
                      borderRadius: "9999px",
                      bgcolor: "#FFFFFF",
                      border: "1px solid rgba(20,20,19,0.08)",
                      "&.Mui-selected": {
                        bgcolor: "#141413",
                        color: "#FFFFFF",
                        borderColor: "#141413",
                        "&:hover": { bgcolor: "#292926" },
                      },
                    },
                  }}
                />
              </Box>
            )}
          </Grid>
        </Grid>
      </Container>

      <Drawer
        anchor="left"
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: "min(340px, 88vw)",
              bgcolor: "#F3F2EE",
              p: 2,
            },
          },
        }}
      >
        <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1 }}>
          <IconButton onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
            <CloseIcon />
          </IconButton>
        </Box>
        {filterPanel}
      </Drawer>
    </Box>
  );
}

export default Products;
