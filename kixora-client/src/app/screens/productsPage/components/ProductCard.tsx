import React, { useState, useRef, useEffect } from "react";
import {
  Card,
  CardMedia,
  CardContent,
  Typography,
  Box,
  IconButton,
  Button,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { useNavigate } from "react-router-dom";
import type { Product } from "../../../../lib/types/product";
import {
  resolveProductImage,
  handleProductImageError,
  productImageSrcSet,
} from "../../../../lib/image";
import { discountPercent, firstAvailableSize } from "../../../../lib/stock";
import { PriceTag } from "../../../components/PriceTag";

const COLLECTION_LABEL: Record<string, string> = {
  SNEAKERS: "Sneakers",
  RUNNING: "Running",
  BOOTS: "Boots",
  CASUAL: "Casual",
  LIMITED_DROP: "Limited Drop",
};

interface ProductCardProps {
  product: Product;
  isFav: boolean;
  selectedSize: number | null;
  onToggleWishlist: (e: React.MouseEvent, product: Product) => void;
  onAdd?: (item: any, quantity?: number, size?: number, color?: string) => void;
}

export function ProductCard({
  product,
  isFav,
  selectedSize,
  onToggleWishlist,
  onAdd,
}: ProductCardProps) {
  const navigate = useNavigate();
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const rawPath = product.productImages?.[0];
  const image = resolveProductImage(rawPath);
  const isTransparentCutout = /\.png($|\?)/i.test(rawPath || "") || /\.png($|\?)/i.test(image);
  const isOutOfStock = (product.productLeftCount ?? 0) <= 0;
  const isLowStock = !isOutOfStock && (product.productLeftCount ?? 0) <= 5;
  const discount = discountPercent(product.productPrice, product.productCompareAtPrice);

  const collectionText =
    COLLECTION_LABEL[String(product.productCollection || "").toUpperCase()] || "Sneakers";
  const colorList = (product.productColors || []).filter(
    (c) => typeof c === "string" && c.trim() && !c.trim().startsWith("#")
  );
  const sizes = (product.productSizes || []).slice().sort((a, b) => a - b);
  const sizeSpan =
    sizes.length > 1
      ? `EU ${sizes[0]}–${sizes[sizes.length - 1]}`
      : sizes.length === 1
      ? `EU ${sizes[0]}`
      : "EU 38–45";

  const metaLine = [
    collectionText,
    colorList.slice(0, 2).join("/"),
    sizeSpan,
  ]
    .filter(Boolean)
    .join(", ");

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    onAdd?.(
      product,
      1,
      selectedSize ?? firstAvailableSize(product)
    );
    setJustAdded(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <Card
      onClick={() => navigate(`/products/${product._id}`)}
      sx={{
        bgcolor: "#FFFFFF",
        borderRadius: "20px",
        border: "1px solid rgba(20, 20, 19, 0.07)",
        boxShadow: "0 2px 10px rgba(20, 20, 19, 0.025)",
        p: 1.4,
        cursor: "pointer",
        transition: "all 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        position: "relative",
        opacity: isOutOfStock ? 0.66 : 1,
        "&:hover": {
          transform: isOutOfStock ? "none" : "translateY(-4px)",
          boxShadow: isOutOfStock
            ? "0 2px 10px rgba(20, 20, 19, 0.03)"
            : "0 16px 34px rgba(20, 20, 19, 0.08)",
          borderColor: "rgba(20, 20, 19, 0.16)",
          "& .kx-card-media": {
            transform: isOutOfStock ? "none" : "scale(1.05)",
          },
        },
      }}
    >
      {/* Nested Warm-Stone Product Frame */}
      <Box
        className={isOutOfStock ? "kx-hatched-overlay" : undefined}
        sx={{
          position: "relative",
          bgcolor: "#ECEAE3",
          borderRadius: "14px",
          aspectRatio: "5 / 4",
          width: "100%",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Top-Left Subtle Badge (Discount or Rating) */}
        {discount > 0 ? (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              left: 10,
              zIndex: 2,
              px: 1.1,
              py: 0.3,
              borderRadius: "9999px",
              bgcolor: "#F0522A",
              color: "#FFFFFF",
              fontSize: "0.68rem",
              fontWeight: 700,
              lineHeight: 1.2,
            }}
          >
            -{discount}%
          </Box>
        ) : product.reviewCount ? (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              left: 10,
              zIndex: 2,
              px: 1,
              py: 0.3,
              borderRadius: "9999px",
              bgcolor: "rgba(255, 255, 255, 0.88)",
              backdropFilter: "blur(6px)",
              display: "inline-flex",
              alignItems: "center",
              gap: 0.3,
              border: "1px solid rgba(20,20,19,0.06)",
            }}
          >
            <StarRoundedIcon sx={{ fontSize: 13, color: "#F59E0B" }} />
            <Typography component="span" sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#141413", lineHeight: 1 }}>
              {(product.ratingAvg || 0).toFixed(1)}
            </Typography>
          </Box>
        ) : null}

        {/* Wishlist Heart */}
        <IconButton
          size="small"
          aria-label={
            isFav
              ? `Remove ${product.productName} from wishlist`
              : `Add ${product.productName} to wishlist`
          }
          onClick={(e) => onToggleWishlist(e, product)}
          sx={{
            position: "absolute",
            top: 10,
            right: 10,
            zIndex: 2,
            width: 32,
            height: 32,
            bgcolor: "rgba(255, 255, 255, 0.88)",
            backdropFilter: "blur(6px)",
            border: "1px solid rgba(20, 20, 19, 0.08)",
            "&:hover": { bgcolor: "#FFFFFF" },
          }}
        >
          {isFav ? (
            <FavoriteIcon sx={{ color: "#F0522A", fontSize: 16 }} />
          ) : (
            <FavoriteBorderIcon sx={{ color: "#6F6D66", fontSize: 16 }} />
          )}
        </IconButton>

        <CardMedia
          className="kx-card-media"
          component="img"
          image={image}
          srcSet={productImageSrcSet(rawPath)}
          sizes="(max-width: 600px) 50vw, 320px"
          alt={`${product.productName} luxury footwear`}
          loading="lazy"
          decoding="async"
          onError={handleProductImageError}
          sx={{
            width: isTransparentCutout ? "88%" : "100%",
            height: isTransparentCutout ? "88%" : "100%",
            objectFit: isTransparentCutout ? "contain" : "cover",
            objectPosition: "center",
            p: isTransparentCutout ? 1 : 0,
            filter: isOutOfStock
              ? "grayscale(0.75) opacity(0.72)"
              : isTransparentCutout
              ? "drop-shadow(0 12px 18px rgba(20, 20, 19, 0.16))"
              : "none",
            transition: "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      </Box>

      {/* Card Body */}
      <CardContent
        sx={{
          px: 0.8,
          pt: 1.6,
          pb: "6px !important",
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Typography
            variant="subtitle1"
            sx={{
              fontFamily: '"Outfit", sans-serif',
              fontWeight: 700,
              color: "#141413",
              fontSize: "0.98rem",
              lineHeight: 1.3,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {product.productName}
          </Typography>

          <Typography
            variant="caption"
            sx={{
              color: "#6F6D66",
              fontWeight: 500,
              fontSize: "0.77rem",
              display: "block",
              mt: 0.3,
              mb: 1.6,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {metaLine}
          </Typography>
        </Box>

        {/* Bottom Price, Stock & Circular Quick-Add */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, minWidth: 0, flexWrap: "wrap" }}>
            <PriceTag
              price={product.productPrice}
              compareAtPrice={product.productCompareAtPrice}
              size="small"
            />
            <Typography
              variant="caption"
              sx={{
                fontWeight: 600,
                fontSize: "0.73rem",
                color: isOutOfStock ? "#96938A" : isLowStock ? "#D97706" : "#6F6D66",
                whiteSpace: "nowrap",
              }}
            >
              {isOutOfStock ? "Out of stock" : isLowStock ? `Only ${product.productLeftCount} left` : "In stock"}
            </Typography>
          </Box>

          <Button
            aria-label="Add"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            sx={{
              width: 36,
              height: 36,
              minWidth: 36,
              p: 0,
              borderRadius: "50%",
              flexShrink: 0,
              bgcolor: isOutOfStock
                ? "transparent"
                : justAdded
                ? "#15803D"
                : "#141413",
              color: "#FFFFFF",
              border: isOutOfStock ? "1.5px solid #D5D2CA" : "none",
              boxShadow: "none",
              transition: "all 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
              "&:hover": {
                bgcolor: isOutOfStock
                  ? "transparent"
                  : justAdded
                  ? "#15803D"
                  : "#F0522A",
                transform: isOutOfStock ? "none" : "scale(1.06)",
                boxShadow: isOutOfStock ? "none" : "0 6px 14px rgba(240, 82, 42, 0.28)",
              },
              "&.Mui-disabled": {
                bgcolor: "transparent",
                border: "1.5px solid #D5D2CA",
                color: "transparent",
              },
            }}
          >
            {!isOutOfStock && (
              justAdded ? <CheckIcon sx={{ fontSize: 17 }} /> : <AddIcon sx={{ fontSize: 18 }} />
            )}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export default ProductCard;
