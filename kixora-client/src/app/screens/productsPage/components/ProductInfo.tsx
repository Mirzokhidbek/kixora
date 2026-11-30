import { useState } from "react";
import {
  Box,
  Typography,
  Divider,
  Button,
  IconButton,
  Rating,
} from "@mui/material";
import RemoveIcon from "@mui/icons-material/Remove";
import AddIcon from "@mui/icons-material/Add";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import { useNavigate } from "react-router-dom";
import type { Product } from "../../../../lib/types/product";
import { STORE_INFO } from "../../../../lib/storeInfo";
import { availableFor, colorsOf, discountPercent, firstAvailableColor, hasVariants, sizesFor, skuFor } from "../../../../lib/stock";
import { ProductSize } from "../../../../lib/enums/common.enum";
import { BackInStockButton } from "./BackInStockButton";

interface ProductInfoProps {
  product: Product;
  ratingAvg: number;
  reviewCount: number;
  isFav: boolean;
  onToggleWishlist: () => void;
  onSelectReviewsTab: () => void;
  onAdd?: (item: Product, quantity?: number, size?: number, color?: string) => void;
}

export function ProductInfo({
  product,
  ratingAvg,
  reviewCount,
  isFav,
  onToggleWishlist,
  onSelectReviewsTab,
  onAdd,
}: ProductInfoProps) {
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState<number>(1);
  // null = not chosen yet (the first size in stock is shown); a sold-out size can be chosen to get notified
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);

  // Variant products: the chosen color decides which sizes exist and which are in stock
  const variants = hasVariants(product);
  const colorList = colorsOf(product);
  const effectiveColor =
    selectedColor && colorList.some((c) => c === selectedColor) ? selectedColor : firstAvailableColor(product);
  const stockColor = variants ? effectiveColor : undefined;
  const colorInStock = (color: string) => sizesFor(product, color).some((s) => availableFor(product, s, color) > 0);

  const defaultSizes = [
    ProductSize.SIZE_38,
    ProductSize.SIZE_39,
    ProductSize.SIZE_40,
    ProductSize.SIZE_41,
    ProductSize.SIZE_42,
    ProductSize.SIZE_43,
    ProductSize.SIZE_44,
    ProductSize.SIZE_45,
  ] as string[];
  const sizeList: string[] = variants
    ? sizesFor(product, stockColor).map(String)
    : product.productSizes?.length
      ? product.productSizes.map(String)
      : defaultSizes;
  const inStock = (size: string) => availableFor(product, Number(size), stockColor) > 0;
  const effectiveSize =
    selectedSize && sizeList.includes(selectedSize) ? selectedSize : sizeList.find(inStock) ?? sizeList[0];
  const maxQuantity = availableFor(product, Number(effectiveSize), stockColor);
  const sku = skuFor(product, Number(effectiveSize), stockColor);
  const discount = discountPercent(product.productPrice, product.productCompareAtPrice);

  const handleAddToCart = () => {
    if (onAdd) {
      onAdd(product, Math.min(quantity, maxQuantity), Number(effectiveSize), stockColor || "Standard");
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2.8,
        bgcolor: "#FFFFFF",
        borderRadius: "24px",
        border: "1px solid rgba(20, 20, 19, 0.07)",
        p: { xs: 2.8, md: 3.5 },
        boxShadow: "0 4px 20px rgba(20, 20, 19, 0.03)",
      }}
    >
      {/* Header Title & Badge */}
      <Box>
        <Box
          sx={{
            display: "inline-block",
            px: 1.5,
            py: 0.4,
            borderRadius: 9999,
            bgcolor: "#f3f4f6",
            border: "1px solid #e5e7eb",
            mb: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "#111827",
              fontWeight: 800,
              letterSpacing: "0.1em",
              fontSize: "0.72rem",
              textTransform: "uppercase",
            }}
          >
            {product.productCollection || "SNEAKERS"}
          </Typography>
        </Box>

        <Typography
          variant="h3"
          sx={{
            fontWeight: 900,
            color: "#000000",
            fontSize: { xs: "1.8rem", md: "2.2rem" },
            lineHeight: 1.15,
            letterSpacing: "-0.03em",
            mb: 1,
          }}
        >
          {product.productName}
        </Typography>

        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, cursor: "pointer" }}
          onClick={onSelectReviewsTab}
        >
          <Rating value={ratingAvg} precision={0.1} size="small" readOnly />
          <Typography variant="body2" sx={{ color: "#6b7280", fontWeight: 700, fontSize: "0.85rem" }}>
            {reviewCount
              ? `${ratingAvg.toFixed(1)} (${reviewCount} review${reviewCount === 1 ? "" : "s"})`
              : "No reviews yet"}{" "}
            &bull; {product.productLeftCount > 0 ? "In Stock" : "Out of Stock"}
            {maxQuantity > 0 && maxQuantity <= 3 ? <> &bull; Only {maxQuantity} left</> : null}
            {product.productLikes ? <> &bull; ♥ {product.productLikes}</> : null}
          </Typography>
        </Box>
      </Box>

      {/* Price */}
      <Box>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1.5, flexWrap: "wrap" }}>
          <Typography variant="h4" sx={{ fontWeight: 900, color: discount ? "#dc2626" : "#000000" }}>
            ${product.productPrice.toFixed(2)}
          </Typography>
          {discount > 0 && (
            <>
              <Typography sx={{ color: "#9ca3af", textDecoration: "line-through", fontWeight: 700, fontSize: "1.15rem" }}>
                ${Number(product.productCompareAtPrice).toFixed(2)}
              </Typography>
              <Box sx={{ px: 1, py: 0.2, borderRadius: 1.5, bgcolor: "#fee2e2", color: "#b91c1c", fontWeight: 900, fontSize: "0.8rem" }}>
                -{discount}%
              </Box>
            </>
          )}
        </Box>
        <Typography variant="caption" sx={{ color: "#6b7280" }}>
          Free delivery on orders over ${STORE_INFO.freeDeliveryFrom}.
        </Typography>
      </Box>

      <Divider />

      {/* Color Selector (variant products) */}
      {variants && colorList.length > 0 && (
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#111827", mb: 1.5 }}>
            Color: <Box component="span" sx={{ fontWeight: 600, color: "#4b5563" }}>{effectiveColor}</Box>
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {colorList.map((color) => {
              const isSelected = color === effectiveColor;
              const soldOut = !colorInStock(color);
              const swatch = typeof CSS !== "undefined" && CSS.supports("color", color.toLowerCase()) ? color.toLowerCase() : "#d1d5db";
              return (
                <Button
                  key={color}
                  onClick={() => {
                    setSelectedColor(color);
                    setSelectedSize(null);
                    setQuantity(1);
                  }}
                  aria-pressed={isSelected}
                  title={soldOut ? `${color} — sold out` : color}
                  sx={{
                    textTransform: "none",
                    gap: 1,
                    px: 1.6,
                    py: 0.8,
                    borderRadius: 9999,
                    border: isSelected ? "2px solid #000000" : "1px solid #e5e7eb",
                    color: "#111827",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    opacity: soldOut ? 0.55 : 1,
                    bgcolor: "#ffffff",
                    "&:hover": { bgcolor: "#f9fafb" },
                  }}
                >
                  <Box
                    component="span"
                    sx={{ width: 16, height: 16, borderRadius: "50%", bgcolor: swatch, border: "1px solid rgba(0,0,0,0.15)" }}
                  />
                  <span style={soldOut ? { textDecoration: "line-through" } : undefined}>{color}</span>
                </Button>
              );
            })}
          </Box>
        </Box>
      )}

      {/* Size Selector (EU 38-45) */}
      <Box>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#111827" }}>
            Select Size (EU)
            {sku && (
              <Box component="span" sx={{ ml: 1, fontWeight: 600, color: "#9ca3af", fontSize: "0.72rem", fontFamily: "monospace" }}>
                SKU {sku}
              </Box>
            )}
          </Typography>
          <Typography
            variant="caption"
            onClick={() => navigate("/help")}
            sx={{ color: "#6b7280", textDecoration: "underline", cursor: "pointer", fontWeight: 600 }}
          >
            Size Guide
          </Typography>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 1 }}>
          {sizeList.map((size) => {
            const isSelected = effectiveSize === size;
            const soldOut = !inStock(size);
            return (
              <Button
                key={size}
                title={soldOut ? "Sold out — choose it to get notified when it's back" : undefined}
                onClick={() => {
                  setSelectedSize(size);
                  setQuantity(1);
                }}
                sx={{
                  py: 1.2,
                  borderRadius: 2.5,
                  border: isSelected ? "2px solid #000000" : "1px solid #e5e7eb",
                  bgcolor: isSelected ? "#000000" : "#ffffff",
                  color: isSelected ? "#ffffff" : "#111827",
                  fontWeight: 800,
                  fontSize: "0.88rem",
                  "&:hover": {
                    bgcolor: isSelected ? "#000000" : "#f3f4f6",
                  },
                }}
              >
                <span style={soldOut ? { textDecoration: "line-through", opacity: 0.45 } : undefined}>
                  EU {size}
                </span>
              </Button>
            );
          })}
        </Box>
      </Box>

      {maxQuantity < 1 && effectiveSize && (
        <BackInStockButton productId={product._id} size={Number(effectiveSize)} color={stockColor} />
      )}

      {/* Quantity Stepper & Add to Cart */}
      <Box sx={{ display: "flex", gap: 2, alignItems: "center", pt: 1 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            border: "1px solid #e5e7eb",
            borderRadius: 9999,
            p: 0.5,
            bgcolor: "#f9fafb",
          }}
        >
          <IconButton
            size="small"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            sx={{ color: "#374151" }}
          >
            <RemoveIcon fontSize="small" />
          </IconButton>
          <Typography sx={{ px: 2, fontWeight: 800, fontSize: "0.95rem" }}>
            {quantity}
          </Typography>
          <IconButton
            size="small"
            onClick={() => setQuantity((q) => Math.min(Math.max(1, maxQuantity), q + 1))}
            sx={{ color: "#374151" }}
          >
            <AddIcon fontSize="small" />
          </IconButton>
        </Box>

        <Button
          fullWidth
          variant="contained"
          size="large"
          onClick={handleAddToCart}
          disabled={maxQuantity < 1}
          startIcon={<ShoppingBagOutlinedIcon />}
          sx={{
            py: 1.6,
            borderRadius: 9999,
            fontWeight: 800,
            fontSize: "0.95rem",
            bgcolor: "#000000",
            color: "#ffffff",
            textTransform: "none",
            boxShadow: "none",
            "&:hover": {
              bgcolor: "#262626",
              boxShadow: "0 6px 20px rgba(0,0,0,0.15)",
            },
          }}
        >
          {maxQuantity < 1 ? "Sold Out" : <>Add to Bag &bull; ${(product.productPrice * quantity).toFixed(2)}</>}
        </Button>

        <IconButton
          onClick={onToggleWishlist}
          sx={{
            border: "1px solid #e5e7eb",
            borderRadius: 9999,
            p: 1.5,
            "&:hover": { bgcolor: "#f3f4f6" },
          }}
        >
          {isFav ? (
            <FavoriteIcon sx={{ color: "#ef4444" }} />
          ) : (
            <FavoriteBorderIcon sx={{ color: "#6b7280" }} />
          )}
        </IconButton>
      </Box>

      {/* Product Perks */}
      <Box
        sx={{
          bgcolor: "#f9fafb",
          borderRadius: 3.5,
          p: 2.5,
          border: "1px solid #e5e7eb",
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <LocalShippingOutlinedIcon sx={{ fontSize: 20, color: "#000000" }} />
          <Typography variant="caption" sx={{ fontWeight: 700, color: "#374151" }}>
            Free delivery on orders over ${STORE_INFO.freeDeliveryFrom}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <VerifiedOutlinedIcon sx={{ fontSize: 20, color: "#000000" }} />
          <Typography variant="caption" sx={{ fontWeight: 700, color: "#374151" }}>
            {STORE_INFO.paymentNote}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <AutorenewOutlinedIcon sx={{ fontSize: 20, color: "#000000" }} />
          <Typography variant="caption" sx={{ fontWeight: 700, color: "#374151" }}>
            {STORE_INFO.returnDays}-day returns on unworn pairs
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default ProductInfo;
