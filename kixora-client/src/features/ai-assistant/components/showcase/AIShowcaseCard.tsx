import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Card, CardContent, CardMedia, Typography } from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckIcon from "@mui/icons-material/Check";
import { useNavigate } from "react-router-dom";
import { PriceTag } from "../../../../app/components/PriceTag";
import {
  handleProductImageError,
  productImageSrcSet,
  resolveProductImage,
} from "../../../../lib/image";
import { availableFor, firstAvailableColor } from "../../../../lib/stock";
import type { Product } from "../../../../lib/types/product";

const COLLECTION_LABELS: Record<string, string> = {
  SNEAKERS: "Sneakers",
  RUNNING: "Running",
  BOOTS: "Boots",
  CASUAL: "Casual",
  LIMITED_DROP: "Limited Drop",
};

interface AIShowcaseCardProps {
  product: Product;
  badge?: string;
  requestedSize?: number | null;
  onAdd?: (item: Product, quantity?: number, size?: number, color?: string) => void;
}

export function AIShowcaseCard({
  product,
  badge,
  requestedSize = null,
  onAdd,
}: AIShowcaseCardProps) {
  const navigate = useNavigate();
  const rawImg = product.productImages?.[0];
  const imageSrc = resolveProductImage(rawImg);
  const isCutout = /\.png($|\?)/i.test(rawImg || "") || /\.png($|\?)/i.test(imageSrc);

  const sizes = useMemo(() => {
    const raw =
      product.productSizes && product.productSizes.length > 0
        ? product.productSizes
        : product.productSizeStock?.map((s) => s.size) || [40, 41, 42, 43];
    return [...new Set(raw)].sort((a, b) => a - b);
  }, [product.productSizes, product.productSizeStock]);

  const initialSize = useMemo(() => {
    if (
      requestedSize !== null &&
      sizes.includes(requestedSize) &&
      availableFor(product, requestedSize) > 0
    ) {
      return requestedSize;
    }
    const firstInStock = sizes.find((s) => availableFor(product, s) > 0);
    return firstInStock ?? sizes[0] ?? 42;
  }, [product, requestedSize, sizes]);

  const [selectedSize, setSelectedSize] = useState<number>(initialSize);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedSize(initialSize);
  }, [initialSize, product._id]);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const displayName = (product.productName || "Kixora Footwear").trim().replace(/\.+$/, "");

  const collectionLabel =
    COLLECTION_LABELS[String(product.productCollection || "").toUpperCase()] ||
    product.productCollection ||
    "Sneakers";

  const topLeftPill = badge || collectionLabel;

  const namedColors = (product.productColors || []).filter(
    (c) => typeof c === "string" && c.trim() && !c.trim().startsWith("#")
  );
  const metadataLine =
    namedColors.length > 0
      ? `${collectionLabel} · ${namedColors.slice(0, 2).join(", ")}`
      : collectionLabel;

  const handleAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const chosenColor = firstAvailableColor(product, selectedSize);
    const hasStock = availableFor(product, selectedSize, chosenColor) > 0;
    onAdd?.(product, 1, selectedSize, chosenColor);
    if (hasStock) {
      setJustAdded(true);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setJustAdded(false), 1400);
    }
  };

  return (
    <Card
      elevation={0}
      onClick={() => navigate(`/products/${product._id}`)}
      sx={{
        bgcolor: "#FFFFFF",
        borderRadius: "20px",
        border: "1px solid rgba(20, 20, 19, 0.08)",
        boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
        p: 1.4,
        cursor: "pointer",
        transition: "all 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow: "0 16px 34px rgba(20, 20, 19, 0.08)",
          borderColor: "rgba(20, 20, 19, 0.16)",
        },
      }}
    >
      {/* Warm Stone Media Stage */}
      <Box
        sx={{
          position: "relative",
          bgcolor: "#ECEAE3",
          borderRadius: "14px",
          aspectRatio: "4 / 3",
          width: "100%",
          overflow: "hidden",
        }}
      >
        {topLeftPill && (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              left: 10,
              zIndex: 2,
              px: 1.2,
              py: 0.4,
              borderRadius: "9999px",
              bgcolor: badge ? "#141413" : "rgba(255, 255, 255, 0.92)",
              color: badge ? "#FFFFFF" : "#141413",
              border: badge ? "none" : "1px solid rgba(20, 20, 19, 0.08)",
              backdropFilter: "blur(6px)",
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                fontSize: "0.66rem",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                display: "block",
                lineHeight: 1.2,
              }}
            >
              {topLeftPill}
            </Typography>
          </Box>
        )}

        <CardMedia
          component="img"
          image={imageSrc}
          srcSet={productImageSrcSet(product.productImages?.[0])}
          sizes="(max-width: 600px) 90vw, 320px"
          alt={displayName}
          loading="lazy"
          decoding="async"
          onError={handleProductImageError}
          sx={{
            width: "100%",
            height: "100%",
            objectFit: isCutout ? "contain" : "cover",
            p: isCutout ? 1.4 : 0,
            transition: "transform 0.4s ease",
            "&:hover": {
              transform: "scale(1.04)",
            },
          }}
        />
      </Box>

      {/* Card Content */}
      <CardContent
        sx={{
          px: 0.7,
          pt: 1.7,
          pb: "6px !important",
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Typography
            variant="caption"
            sx={{
              color: "#6F6D66",
              fontWeight: 600,
              letterSpacing: "0.03em",
              fontSize: "0.73rem",
              display: "block",
              mb: 0.35,
            }}
          >
            {metadataLine}
          </Typography>

          <Typography
            variant="subtitle1"
            sx={{
              fontFamily: '"Outfit", sans-serif',
              fontWeight: 700,
              color: "#141413",
              fontSize: "1rem",
              lineHeight: 1.28,
              mb: 1.1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {displayName}
          </Typography>

          {sizes.length > 0 && (
            <Box sx={{ mb: 1.6 }}>
              <Typography
                variant="caption"
                sx={{
                  color: "#6F6D66",
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  display: "block",
                  mb: 0.55,
                }}
              >
                Select EU size
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.55 }}>
                {sizes.slice(0, 6).map((sz) => {
                  const inStock = availableFor(product, sz) > 0;
                  const isSelected = selectedSize === sz;
                  const isRequested = requestedSize !== null && requestedSize === sz;
                  return (
                    <Box
                      key={sz}
                      component="button"
                      type="button"
                      disabled={!inStock}
                      aria-label={`Select EU size ${sz}`}
                      aria-pressed={isSelected}
                      onClick={(e: React.MouseEvent) => {
                        e.stopPropagation();
                        if (inStock) setSelectedSize(sz);
                      }}
                      sx={{
                        px: 1,
                        py: 0.3,
                        minWidth: 32,
                        borderRadius: "8px",
                        fontSize: "0.72rem",
                        fontWeight: isSelected ? 700 : 600,
                        fontFamily: "inherit",
                        cursor: inStock ? "pointer" : "not-allowed",
                        opacity: inStock ? 1 : 0.38,
                        textDecoration: inStock ? "none" : "line-through",
                        border: isSelected
                          ? "1.5px solid #141413"
                          : isRequested
                          ? "1.5px solid #F0522A"
                          : "1px solid rgba(20, 20, 19, 0.12)",
                        bgcolor: isSelected ? "#141413" : "#FFFFFF",
                        color: isSelected ? "#FFFFFF" : "#141413",
                        transition: "all 0.15s ease",
                        "&:hover": inStock
                          ? {
                              borderColor: "#141413",
                              bgcolor: isSelected ? "#141413" : "#FAF9F6",
                            }
                          : undefined,
                      }}
                    >
                      {isRequested && !isSelected ? `EU ${sz}` : sz}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </Box>

        <Box>
          <PriceTag price={product.productPrice} compareAtPrice={product.productCompareAtPrice} sx={{ mb: 1.4 }} />

          <Button
            fullWidth
            variant="contained"
            onClick={handleAddClick}
            startIcon={
              justAdded ? (
                <CheckIcon sx={{ fontSize: 16 }} />
              ) : (
                <AddShoppingCartIcon sx={{ fontSize: 16 }} />
              )
            }
            endIcon={!justAdded ? <ArrowForwardIcon sx={{ fontSize: 14 }} /> : undefined}
            sx={{
              bgcolor: justAdded ? "#059669" : "#141413",
              color: "#FFFFFF",
              borderRadius: "9999px",
              py: 1,
              fontSize: "0.82rem",
              fontWeight: 700,
              textTransform: "none",
              boxShadow: "none",
              transition: "background-color 0.2s ease",
              "&:hover": {
                bgcolor: justAdded ? "#047857" : "#F0522A",
              },
            }}
          >
            {justAdded ? `Added EU ${selectedSize}` : `Add to bag (EU ${selectedSize})`}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export default AIShowcaseCard;
