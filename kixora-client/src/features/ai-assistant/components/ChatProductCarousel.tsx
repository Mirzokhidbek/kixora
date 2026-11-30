import { useState } from "react";
import { Box, Button, IconButton, Typography } from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useNavigate } from "react-router-dom";
import type { Product } from "../../../lib/types/product";
import { handleProductImageError, resolveProductImage } from "../../../lib/image";
import { firstAvailableColor, firstAvailableSize, hasVariants } from "../../../lib/stock";
import { useWishlist } from "../../../app/hooks/useWishlist";

interface ChatProductCarouselProps {
  products: Product[];
  preferredSize?: number;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => boolean | void;
}

/** Inline single-card product switcher inside the AI chat feed with Save, Add to Cart & View Details actions. */
export function ChatProductCarousel({ products, preferredSize, onAdd }: ChatProductCarouselProps) {
  const navigate = useNavigate();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [activeIndex, setActiveIndex] = useState(0);

  if (!products.length) return null;

  const safeIndex = activeIndex % products.length;
  const product = products[safeIndex];
  const isFav = isInWishlist(product._id);
  const rawImg = product.productImages?.[0];
  const imgUrl = resolveProductImage(rawImg);
  const isCutout = /\.png($|\?)/i.test(rawImg || "") || /\.png($|\?)/i.test(imgUrl);

  const formattedPrice = Number.isInteger(product.productPrice)
    ? `$${product.productPrice}`
    : `$${Number(product.productPrice).toFixed(2)}`;

  const handleNext = () => {
    if (products.length > 1) {
      setActiveIndex((prev) => (prev + 1) % products.length);
    } else {
      navigate(`/products/${product._id}`);
    }
  };

  const handleAddToCart = () => {
    if (!onAdd) return;
    const chosenColor = hasVariants(product) ? firstAvailableColor(product, preferredSize) : undefined;
    const chosenSize = firstAvailableSize(product, preferredSize || 42, chosenColor);
    onAdd(product, 1, chosenSize, chosenColor);
  };

  return (
    <Box
      sx={{
        mt: 1.25,
        width: "100%",
        bgcolor: "#FFFFFF",
        borderRadius: "20px",
        border: "1px solid rgba(20, 20, 19, 0.08)",
        boxShadow: "0 8px 24px rgba(20, 20, 19, 0.05)",
        p: 1.5,
      }}
    >
      {/* Top Preview Frame */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          p: 1,
          borderRadius: "14px",
          bgcolor: "#FAF9F6",
          border: "1px solid rgba(20, 20, 19, 0.05)",
        }}
      >
        <Box
          onClick={() => navigate(`/products/${product._id}`)}
          sx={{
            width: 108,
            height: 82,
            borderRadius: "12px",
            bgcolor: "#F1EFEA",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            flexShrink: 0,
            cursor: "pointer",
          }}
        >
          <Box
            component="img"
            src={imgUrl}
            alt={product.productName}
            onError={handleProductImageError}
            sx={{
              width: "100%",
              height: "100%",
              objectFit: isCutout ? "contain" : "cover",
              p: isCutout ? 0.6 : 0,
            }}
          />
        </Box>

        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            onClick={() => navigate(`/products/${product._id}`)}
            variant="subtitle2"
            sx={{
              fontFamily: '"Outfit", sans-serif',
              fontWeight: 700,
              fontSize: "0.88rem",
              color: "#141413",
              lineHeight: 1.25,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              cursor: "pointer",
              mb: 0.45,
            }}
          >
            {product.productName}
          </Typography>
          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              fontSize: "0.92rem",
              color: "#141413",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formattedPrice}
          </Typography>
        </Box>

        <IconButton
          size="small"
          onClick={handleNext}
          aria-label={products.length > 1 ? "Next recommended shoe" : "Open product details"}
          sx={{
            width: 30,
            height: 30,
            bgcolor: "#FFFFFF",
            color: "#141413",
            border: "1px solid rgba(20, 20, 19, 0.12)",
            boxShadow: "0 2px 6px rgba(20, 20, 19, 0.05)",
            flexShrink: 0,
            "&:hover": { bgcolor: "#141413", color: "#FFFFFF", borderColor: "#141413" },
          }}
        >
          <ChevronRightIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>

      {/* Carousel Pagination Dots */}
      {products.length > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 0.75, mt: 1.15 }}>
          {products.map((p, idx) => {
            const isActive = idx === safeIndex;
            return (
              <Box
                key={p._id || idx}
                component="button"
                type="button"
                aria-label={`View option ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                sx={{
                  p: 0,
                  border: "none",
                  cursor: "pointer",
                  width: isActive ? 7 : 6,
                  height: isActive ? 7 : 6,
                  borderRadius: "50%",
                  bgcolor: isActive ? "#F0522A" : "#D6D3CB",
                  transition: "all 0.2s ease",
                }}
              />
            );
          })}
        </Box>
      )}

      {/* Action Pill Row */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 1.25 }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={
            isFav ? (
              <FavoriteIcon sx={{ fontSize: "14px !important", color: "#F0522A" }} />
            ) : (
              <FavoriteBorderIcon sx={{ fontSize: "14px !important" }} />
            )
          }
          onClick={() => toggleWishlist(product)}
          sx={{
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            bgcolor: "#FFFFFF",
            color: "#141413",
            fontWeight: 600,
            fontSize: "0.72rem",
            textTransform: "none",
            px: 1.25,
            py: 0.45,
            minWidth: "auto",
            "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
          }}
        >
          {isFav ? "Saved" : "Save"}
        </Button>

        <Button
          size="small"
          variant="outlined"
          startIcon={<ShoppingCartOutlinedIcon sx={{ fontSize: "14px !important" }} />}
          onClick={handleAddToCart}
          disabled={!onAdd || (product.productLeftCount ?? 1) < 1}
          sx={{
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            bgcolor: "#FFFFFF",
            color: "#141413",
            fontWeight: 600,
            fontSize: "0.72rem",
            textTransform: "none",
            px: 1.35,
            py: 0.45,
            minWidth: "auto",
            "&:hover": { borderColor: "#141413", bgcolor: "#141413", color: "#FFFFFF" },
          }}
        >
          Add to Cart
        </Button>

        <Button
          size="small"
          variant="outlined"
          startIcon={<VisibilityOutlinedIcon sx={{ fontSize: "14px !important" }} />}
          onClick={() => navigate(`/products/${product._id}`)}
          sx={{
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            bgcolor: "#FFFFFF",
            color: "#141413",
            fontWeight: 600,
            fontSize: "0.72rem",
            textTransform: "none",
            px: 1.35,
            py: 0.45,
            minWidth: "auto",
            "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
          }}
        >
          View Details
        </Button>
      </Box>
    </Box>
  );
}
