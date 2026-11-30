import { useNavigate } from "react-router-dom";
import { Box, Button, Chip, Grid, IconButton, Typography } from "@mui/material";
import FavoriteIcon from "@mui/icons-material/Favorite";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import type { Product } from "../../../lib/types/product";
import { handleProductImageError, resolveProductImage } from "../../../lib/image";
import { availableFor, firstAvailableSize } from "../../../lib/stock";

interface WishlistTabProps {
  wishlist: Product[];
  preferredSize?: number | null;
  onToggleWishlist: (product: Product) => void;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => void;
}

export function WishlistTab({
  wishlist,
  preferredSize,
  onToggleWishlist,
  onAdd,
}: WishlistTabProps) {
  const navigate = useNavigate();

  const pickOrderSize = (product: Product): number => {
    if (preferredSize && availableFor(product, preferredSize) > 0) {
      return preferredSize;
    }
    return firstAvailableSize(product);
  };

  return (
    <Box
      sx={{
        bgcolor: "#FFFFFF",
        border: "1px solid rgba(20, 20, 19, 0.07)",
        borderRadius: "22px",
        p: { xs: 2.5, sm: 3.5 },
        boxShadow: "0 2px 12px rgba(20, 20, 19, 0.025)",
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 2,
          flexWrap: "wrap",
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="overline"
            sx={{ color: "#6F6D66", fontWeight: 700, letterSpacing: "0.1em", fontSize: "0.7rem" }}
          >
            Curated Pairs
          </Typography>
          <Typography
            variant="h5"
            sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}
          >
            Saved Wishlist ({wishlist.length})
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          endIcon={<ArrowForwardOutlinedIcon sx={{ fontSize: 15 }} />}
          onClick={() => navigate("/products")}
          sx={{
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            color: "#141413",
            fontWeight: 700,
            px: 2,
          }}
        >
          Explore Drops
        </Button>
      </Box>

      {wishlist.length === 0 ? (
        <Box
          sx={{
            py: 6,
            px: 2,
            textAlign: "center",
            bgcolor: "#F3F2EE",
            borderRadius: "18px",
            border: "1px dashed rgba(20, 20, 19, 0.16)",
          }}
        >
          <Typography variant="subtitle1" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mb: 0.75 }}>
            Your wishlist is currently empty
          </Typography>
          <Typography variant="body2" sx={{ color: "#6F6D66", maxWidth: 360, mx: "auto", mb: 2.5 }}>
            Save luxury sneakers, runners, and boots here to keep track of drops in your EU size.
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate("/products")}
            sx={{
              borderRadius: "9999px",
              px: 3,
              bgcolor: "#141413",
              color: "#FFFFFF",
              fontWeight: 700,
              boxShadow: "none",
              "&:hover": { bgcolor: "#F0522A", boxShadow: "none" },
            }}
          >
            Browse Footwear
          </Button>
        </Box>
      ) : (
        <Grid container spacing={2.2}>
          {wishlist.map((product) => {
            const pickedSize = pickOrderSize(product);
            const inStock = product.productLeftCount > 0;
            const rawPath = product.productImages?.[0];
            const image = resolveProductImage(rawPath, undefined, 480);
            const isCutout = /\.png($|\?)/i.test(rawPath || "") || /\.png($|\?)/i.test(image);

            return (
              <Grid size={{ xs: 12, sm: 6 }} key={product._id}>
                <Box
                  onClick={() => navigate(`/products/${product._id}`)}
                  sx={{
                    border: "1px solid rgba(20, 20, 19, 0.08)",
                    borderRadius: "20px",
                    p: 1.4,
                    bgcolor: "#FFFFFF",
                    display: "flex",
                    flexDirection: "column",
                    height: "100%",
                    cursor: "pointer",
                    opacity: inStock ? 1 : 0.66,
                    transition: "all 0.22s ease",
                    "&:hover": {
                      transform: "translateY(-3px)",
                      boxShadow: "0 14px 30px rgba(20, 20, 19, 0.07)",
                      borderColor: "rgba(20, 20, 19, 0.16)",
                    },
                  }}
                >
                  {/* Nested Warm Stone Image Well */}
                  <Box
                    className={!inStock ? "kx-hatched-overlay" : undefined}
                    sx={{
                      position: "relative",
                      aspectRatio: "5 / 4",
                      bgcolor: "#ECEAE3",
                      borderRadius: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    <Chip
                      size="small"
                      label={inStock ? `In Stock · EU ${pickedSize}` : "Sold Out"}
                      sx={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        zIndex: 2,
                        height: 22,
                        fontSize: "0.68rem",
                        fontWeight: 700,
                        bgcolor: inStock ? "rgba(255,255,255,0.9)" : "#FEE2E2",
                        color: inStock ? "#141413" : "#991B1B",
                      }}
                    />

                    <Box
                      component="img"
                      src={image}
                      alt={product.productName}
                      onError={(e) => handleProductImageError(e)}
                      sx={{
                        width: isCutout ? "88%" : "100%",
                        height: isCutout ? "88%" : "100%",
                        objectFit: isCutout ? "contain" : "cover",
                        p: isCutout ? 1 : 0,
                        filter: isCutout ? "drop-shadow(0 12px 18px rgba(20,20,19,0.16))" : "none",
                      }}
                    />

                    <IconButton
                      size="small"
                      aria-label={`Remove ${product.productName} from wishlist`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlist(product);
                      }}
                      sx={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        zIndex: 2,
                        width: 32,
                        height: 32,
                        bgcolor: "rgba(255,255,255,0.9)",
                        border: "1px solid rgba(20,20,19,0.08)",
                        "&:hover": { bgcolor: "#FFFFFF" },
                      }}
                    >
                      <FavoriteIcon sx={{ fontSize: 16, color: "#F0522A" }} />
                    </IconButton>
                  </Box>

                  <Box sx={{ px: 0.6, pt: 1.5, pb: 0.4, display: "flex", flexDirection: "column", flexGrow: 1 }}>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        fontFamily: '"Outfit", sans-serif',
                        fontWeight: 700,
                        color: "#141413",
                        fontSize: "0.96rem",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {product.productName}
                    </Typography>

                    <Typography variant="caption" sx={{ color: "#6F6D66", fontWeight: 500, mb: 1.5 }}>
                      {String(product.productCollection || "Sneakers").replace("_", " ")} · Size EU {pickedSize}
                    </Typography>

                    <Box
                      sx={{
                        mt: "auto",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 1,
                      }}
                    >
                      <Typography
                        variant="subtitle1"
                        sx={{
                          fontWeight: 700,
                          fontVariantNumeric: "tabular-nums",
                          color: "#141413",
                          fontSize: "0.95rem",
                        }}
                      >
                        ${Number(product.productPrice).toFixed(2)}
                      </Typography>

                      <Button
                        size="small"
                        aria-label={onAdd && inStock ? "Add to Bag" : "View"}
                        disabled={onAdd ? !inStock : false}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onAdd && inStock) {
                            onAdd(product, 1, pickedSize);
                          } else {
                            navigate(`/products/${product._id}`);
                          }
                        }}
                        sx={{
                          width: onAdd && inStock ? 36 : "auto",
                          height: 36,
                          minWidth: 36,
                          px: onAdd && inStock ? 0 : 2,
                          borderRadius: "9999px",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          bgcolor: onAdd && inStock ? "#141413" : "#F3F2EE",
                          color: onAdd && inStock ? "#FFFFFF" : "#141413",
                          boxShadow: "none",
                          "&:hover": {
                            bgcolor: onAdd && inStock ? "#F0522A" : "#ECEAE3",
                            boxShadow: "none",
                          },
                        }}
                      >
                        {onAdd && inStock ? <AddIcon sx={{ fontSize: 18 }} /> : "View"}
                      </Button>
                    </Box>
                  </Box>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Box>
  );
}
