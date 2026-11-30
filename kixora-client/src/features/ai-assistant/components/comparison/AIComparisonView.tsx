import { useDispatch, useSelector } from "react-redux";
import { Box, Button, Container, Grid, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import type { AppDispatch, RootState } from "../../../../app/store";
import type { Product } from "../../../../lib/types/product";
import { clearActiveComparison } from "../../slice/aiAssistantSlice";
import { ComparisonCard } from "./ComparisonCard";
import { ComparisonTable } from "./ComparisonTable";

interface AIComparisonViewProps {
  onAdd?: (item: Product, quantity?: number, size?: number, color?: string) => void;
}

export function AIComparisonView({ onAdd }: AIComparisonViewProps) {
  const dispatch = useDispatch<AppDispatch>();

  const { isOpen, activeComparison } = useSelector((state: RootState) => state.aiAssistant);

  if (!activeComparison || !activeComparison.products || activeComparison.products.length === 0) {
    return null;
  }

  const { title, products } = activeComparison;

  const handleClose = () => {
    dispatch(clearActiveComparison());
  };

  const prices = products.map((p) => p.productPrice).filter((p) => typeof p === "number" && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;

  const ratings = products.map((p) => p.ratingAvg || 0);
  const maxRating = ratings.length > 0 ? Math.max(...ratings) : 0;

  return (
    <Box
      id="ai-comparison-section"
      sx={{
        py: { xs: 4.5, md: 6.5 },
        pr: isOpen ? { md: "426px", lg: "440px" } : 0,
        transition: "padding-right 0.25s ease",
        scrollMarginTop: { xs: "72px", md: "88px" },
        bgcolor: "#F3F2EE",
        borderBottom: "1px solid rgba(20, 20, 19, 0.08)",
      }}
    >
      <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3 } }}>
        {/* Editorial Header */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", sm: "flex-end" },
            mb: 4,
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Box>
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                px: 1.4,
                py: 0.4,
                borderRadius: "9999px",
                bgcolor: "#FFFFFF",
                border: "1px solid rgba(20, 20, 19, 0.08)",
                mb: 1.2,
              }}
            >
              <CompareArrowsIcon sx={{ color: "#F0522A", fontSize: 16 }} />
              <Typography
                variant="caption"
                sx={{
                  color: "#141413",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  fontSize: "0.7rem",
                }}
              >
                AI PRODUCT COMPARISON
              </Typography>
            </Box>

            <Typography
              variant="h3"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 600,
                color: "#141413",
                fontSize: { xs: "1.85rem", md: "2.45rem" },
                letterSpacing: "-0.03em",
                lineHeight: 1.08,
              }}
            >
              {title}
            </Typography>

            <Typography variant="body2" sx={{ color: "#6F6D66", mt: 0.6, fontWeight: 500 }}>
              Side-by-side comparison of {products.length} footwear models
            </Typography>
          </Box>

          <Button
            variant="outlined"
            size="small"
            onClick={handleClose}
            endIcon={<CloseIcon sx={{ fontSize: "15px !important" }} />}
            sx={{
              bgcolor: "#FFFFFF",
              borderColor: "rgba(20, 20, 19, 0.1)",
              color: "#141413",
              borderRadius: "9999px",
              px: 2.2,
              py: 0.75,
              fontWeight: 700,
              fontSize: "0.84rem",
              textTransform: "none",
              "&:hover": {
                bgcolor: "#141413",
                color: "#FFFFFF",
                borderColor: "#141413",
              },
            }}
          >
            Close Comparison
          </Button>
        </Box>

        {/* Product Cards Row */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          {products.map((product) => {
            const isLowestPrice = minPrice !== null && product.productPrice === minPrice && products.length > 1;
            const isHighestRating = maxRating > 0 && (product.ratingAvg || 0) === maxRating && products.length > 1;

            return (
              <Grid
                key={product._id}
                size={
                  isOpen
                    ? {
                        xs: 12,
                        sm: 6,
                        md: 12,
                        lg: products.length === 2 ? 6 : 4,
                      }
                    : {
                        xs: 12,
                        sm: products.length === 2 ? 6 : 4,
                        md: products.length === 2 ? 6 : 4,
                      }
                }
              >
                <ComparisonCard
                  product={product}
                  isLowestPrice={isLowestPrice}
                  isHighestRating={isHighestRating}
                  onAdd={onAdd}
                />
              </Grid>
            );
          })}
        </Grid>

        {/* Comparison Specs Matrix Table */}
        <ComparisonTable products={products} minPrice={minPrice} />
      </Container>
    </Box>
  );
}

export default AIComparisonView;
