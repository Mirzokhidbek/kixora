import { Box, Button, Card, CardContent, CardMedia, Chip, Rating, Typography } from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import StarIcon from "@mui/icons-material/Star";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useNavigate } from "react-router-dom";
import {
  handleProductImageError,
  productImageSrcSet,
  resolveProductImage,
} from "../../../../lib/image";
import { firstAvailableColor, firstAvailableSize, hasVariants } from "../../../../lib/stock";
import type { Product } from "../../../../lib/types/product";

interface ComparisonCardProps {
  product: Product;
  isLowestPrice: boolean;
  isHighestRating: boolean;
  onAdd?: (item: Product, quantity?: number, size?: number, color?: string) => void;
}

export function ComparisonCard({
  product,
  isLowestPrice,
  isHighestRating,
  onAdd,
}: ComparisonCardProps) {
  const navigate = useNavigate();
  const chosenColor = hasVariants(product) ? firstAvailableColor(product) : undefined;
  const defaultSize = firstAvailableSize(product, 42, chosenColor);
  const rawImg = product.productImages?.[0];
  const imgUrl = resolveProductImage(rawImg);
  const isCutout = /\.png($|\?)/i.test(rawImg || "") || /\.png($|\?)/i.test(imgUrl);

  return (
    <Card
      elevation={0}
      sx={{
        bgcolor: "#FFFFFF",
        borderRadius: "24px",
        border: "1px solid rgba(20, 20, 19, 0.08)",
        boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
        p: 1.8,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        transition: "transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease",
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: "0 16px 36px rgba(20, 20, 19, 0.08)",
          borderColor: "rgba(20, 20, 19, 0.16)",
        },
      }}
    >
      {/* Nested Warm Stone Showcase Frame */}
      <Box
        onClick={() => navigate(`/products/${product._id}`)}
        sx={{
          position: "relative",
          bgcolor: "#ECEAE3",
          borderRadius: "16px",
          aspectRatio: "4 / 3",
          width: "100%",
          overflow: "hidden",
          cursor: "pointer",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            top: 12,
            left: 12,
            zIndex: 2,
            display: "flex",
            flexWrap: "wrap",
            gap: 0.7,
          }}
        >
          <Chip
            label={product.productCollection}
            size="small"
            sx={{
              bgcolor: "#141413",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: "0.66rem",
              letterSpacing: "0.06em",
              height: 24,
            }}
          />
          {isLowestPrice && (
            <Chip
              label="Best Value"
              size="small"
              sx={{
                bgcolor: "#059669",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.66rem",
                height: 24,
              }}
            />
          )}
          {isHighestRating && (
            <Chip
              label="Top Rated"
              size="small"
              sx={{
                bgcolor: "#F0522A",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.66rem",
                height: 24,
              }}
            />
          )}
        </Box>

        <CardMedia
          component="img"
          image={imgUrl}
          srcSet={productImageSrcSet(rawImg)}
          sizes="(max-width: 900px) 90vw, 420px"
          alt={product.productName}
          loading="lazy"
          decoding="async"
          onError={handleProductImageError}
          sx={{
            width: "100%",
            height: "100%",
            objectFit: isCutout ? "contain" : "cover",
            p: isCutout ? 1.8 : 0,
            transition: "transform 0.35s ease",
            "&:hover": { transform: "scale(1.03)" },
          }}
        />
      </Box>

      {/* Card Details */}
      <CardContent
        sx={{
          px: 0.6,
          pt: 2,
          pb: "4px !important",
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Typography
          variant="h6"
          onClick={() => navigate(`/products/${product._id}`)}
          sx={{
            fontFamily: '"Outfit", sans-serif',
            fontWeight: 700,
            color: "#141413",
            fontSize: "1.12rem",
            cursor: "pointer",
            lineHeight: 1.3,
            mb: 0.8,
            "&:hover": { color: "#F0522A" },
          }}
        >
          {product.productName}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, mb: 0.75 }}>
          <Typography
            variant="h5"
            sx={{
              fontFamily: '"Outfit", sans-serif',
              fontWeight: 700,
              color: "#141413",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            ${product.productPrice.toFixed(2)}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 2.2 }}>
          <Rating
            value={product.ratingAvg || 4.5}
            precision={0.1}
            size="small"
            readOnly
            emptyIcon={<StarIcon style={{ opacity: 0.3 }} fontSize="inherit" />}
          />
          <Typography variant="caption" sx={{ color: "#6F6D66", fontWeight: 600 }}>
            {product.ratingAvg ? product.ratingAvg.toFixed(1) : "4.5"} ({product.reviewCount || 0})
          </Typography>
        </Box>

        <Box sx={{ mt: "auto", display: "flex", flexDirection: "column", gap: 0.9 }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddShoppingCartIcon sx={{ fontSize: 16 }} />}
            onClick={() => onAdd?.(product, 1, defaultSize, chosenColor)}
            sx={{
              bgcolor: "#141413",
              color: "#FFFFFF",
              fontWeight: 700,
              borderRadius: "9999px",
              py: 1.05,
              textTransform: "none",
              boxShadow: "none",
              "&:hover": { bgcolor: "#F0522A", boxShadow: "none" },
            }}
          >
            Add to Bag (EU {defaultSize})
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<VisibilityIcon sx={{ fontSize: 16 }} />}
            onClick={() => navigate(`/products/${product._id}`)}
            sx={{
              bgcolor: "#FFFFFF",
              borderColor: "rgba(20, 20, 19, 0.12)",
              color: "#141413",
              fontWeight: 600,
              borderRadius: "9999px",
              py: 0.85,
              textTransform: "none",
              "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
            }}
          >
            View Details
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export default ComparisonCard;
