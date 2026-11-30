import { useDispatch, useSelector } from "react-redux";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Container,
  Grid,
  Typography,
} from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CloseIcon from "@mui/icons-material/Close";
import type { AppDispatch, RootState } from "../../../../app/store";
import type { Product } from "../../../../lib/types/product";
import { clearActiveShowcase } from "../../slice/aiAssistantSlice";
import { AIComparisonView } from "../comparison/AIComparisonView";
import { AIShowcaseCard } from "./AIShowcaseCard";
import { AIShowcaseSkeleton } from "./AIShowcaseSkeleton";

const COLLECTION_LABELS: Record<string, string> = {
  SNEAKERS: "Sneakers",
  RUNNING: "Running",
  BOOTS: "Boots",
  CASUAL: "Casual",
  LIMITED_DROP: "Limited Drop",
};

function formatFilterChip(key: string, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const raw = String(value).trim();
  if (!raw) return null;

  switch (key) {
    case "color":
      return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    case "size":
      return `EU ${raw}`;
    case "max_price":
      return `Under $${raw}`;
    case "min_price":
      return `From $${raw}`;
    case "collection":
      return COLLECTION_LABELS[raw.toUpperCase()] || raw;
    case "query":
      return `"${raw}"`;
    default:
      return `${key}: ${raw}`;
  }
}

interface AIShowcaseProps {
  onAdd?: (item: Product, quantity?: number, size?: number, color?: string) => void;
}

export function AIShowcase({ onAdd }: AIShowcaseProps) {
  const dispatch = useDispatch<AppDispatch>();

  const { isOpen, activeShowcase, activeComparison, isShowcaseLoading } = useSelector(
    (state: RootState) => state.aiAssistant
  );

  if (activeComparison) {
    return <AIComparisonView onAdd={onAdd} />;
  }

  if (!activeShowcase && !isShowcaseLoading) {
    return null;
  }

  if (isShowcaseLoading) {
    return <AIShowcaseSkeleton />;
  }

  const { title, products, filters, budgetExceeded, aiBadges } = activeShowcase!;
  const requestedSize =
    filters?.size !== undefined && filters?.size !== null && !Number.isNaN(Number(filters.size))
      ? Number(filters.size)
      : null;

  const formattedFilters = filters
    ? Object.entries(filters)
        .map(([k, v]) => ({ key: k, label: formatFilterChip(k, v) }))
        .filter((item): item is { key: string; label: string } => Boolean(item.label))
    : [];

  const handleClear = () => {
    dispatch(clearActiveShowcase());
  };

  return (
    <Box
      id="ai-showcase-section"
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
            mb: 3.5,
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.2, flexWrap: "wrap" }}>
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
                }}
              >
                <AutoAwesomeIcon sx={{ color: "#F0522A", fontSize: 15 }} />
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
                  AI RECOMMENDATIONS
                </Typography>
              </Box>

              <Chip
                size="small"
                label={`${products.length} ${products.length === 1 ? "model" : "models"} found`}
                sx={{
                  height: 24,
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  bgcolor: "#FFFFFF",
                  color: "#6F6D66",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                }}
              />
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
          </Box>

          <Button
            variant="outlined"
            size="small"
            onClick={handleClear}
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
              flexShrink: 0,
              "&:hover": {
                bgcolor: "#141413",
                color: "#FFFFFF",
                borderColor: "#141413",
              },
            }}
          >
            View all products
          </Button>
        </Box>

        {/* Active AI Filter Chips */}
        {formattedFilters.length > 0 && (
          <Box sx={{ display: "flex", gap: 0.9, flexWrap: "wrap", mb: 3 }}>
            {formattedFilters.map((item) => (
              <Chip
                key={item.key}
                label={item.label}
                size="small"
                sx={{
                  bgcolor: "#FFFFFF",
                  border: "1px solid rgba(20, 20, 19, 0.1)",
                  color: "#141413",
                  fontWeight: 600,
                  fontSize: "0.76rem",
                  borderRadius: "9999px",
                  px: 0.5,
                }}
              />
            ))}
          </Box>
        )}

        {/* Over-budget Transparency Banner */}
        {budgetExceeded && (
          <Alert
            severity="info"
            sx={{
              mb: 3,
              borderRadius: "16px",
              border: "1px solid rgba(240, 82, 42, 0.22)",
              bgcolor: "#FFFFFF",
              color: "#141413",
              fontWeight: 500,
              "& .MuiAlert-icon": { color: "#F0522A" },
            }}
          >
            Footwear matching your exact budget is currently out of stock. Below are the closest curated alternatives from our catalog.
          </Alert>
        )}

        {/* Empty State or Grid */}
        {products.length === 0 ? (
          <Card
            elevation={0}
            sx={{
              p: 5,
              textAlign: "center",
              borderRadius: "22px",
              border: "1px dashed rgba(20, 20, 19, 0.16)",
              bgcolor: "#FFFFFF",
            }}
          >
            <Typography
              variant="h6"
              sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, mb: 1, color: "#141413" }}
            >
              No matching footwear found
            </Typography>
            <Typography variant="body2" sx={{ color: "#6F6D66", mb: 3 }}>
              Try searching for a different color or size, or browse our complete catalog.
            </Typography>
            <Button
              variant="contained"
              onClick={handleClear}
              sx={{
                bgcolor: "#141413",
                color: "#FFFFFF",
                borderRadius: "9999px",
                px: 3,
                py: 1,
                fontWeight: 700,
                textTransform: "none",
                "&:hover": { bgcolor: "#F0522A" },
              }}
            >
              Browse catalog
            </Button>
          </Card>
        ) : (
          <Grid container spacing={2.5}>
            {products.map((product) => (
              <Grid
                key={product._id}
                size={
                  isOpen
                    ? { xs: 12, sm: 6, md: 6, lg: 4 }
                    : { xs: 12, sm: 6, md: 3 }
                }
              >
                <AIShowcaseCard
                  product={product}
                  badge={aiBadges?.[product._id]}
                  requestedSize={requestedSize}
                  onAdd={onAdd}
                />
              </Grid>
            ))}
          </Grid>
        )}
      </Container>
    </Box>
  );
}

export default AIShowcase;
