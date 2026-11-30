import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Button,
  Avatar,
  Divider,
  Chip,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteIcon from "@mui/icons-material/Delete";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import type { CartItem } from "../../../lib/types/cart";
import { getImageUrl } from "../../../lib/config";
import { calculateCartTotals, FREE_DELIVERY_THRESHOLD } from "../../../lib/pricing";

interface BasketDrawerProps {
  open: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onAdd: (item: any, quantity?: number, size?: number, color?: string) => void;
  onRemove: (item: CartItem) => void;
  onDelete: (item: CartItem) => void;
  onDeleteAll: () => void;
  onCheckout: () => void;
}

export function BasketDrawer({
  open,
  onClose,
  cartItems,
  onAdd,
  onRemove,
  onDelete,
  onDeleteAll,
  onCheckout,
}: BasketDrawerProps) {
  // Same delivery rule as checkout and the server (src/lib/pricing.ts).
  // The old promo box gave a client-only discount the server never applied, so it was removed.
  const { subtotal, delivery: shippingFee, total: grandTotal } = calculateCartTotals(cartItems);
  const freeShippingThreshold = FREE_DELIVERY_THRESHOLD;
  const isFreeShipping = subtotal >= freeShippingThreshold;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100%", sm: 420 },
            bgcolor: "#F3F2EE",
            color: "#141413",
            display: "flex",
            flexDirection: "column",
            boxShadow: "-12px 0 36px rgba(20, 20, 19, 0.12)",
          },
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: 2.5,
          px: 3,
          bgcolor: "#FFFFFF",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid rgba(20, 20, 19, 0.08)",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
          <ShoppingBagOutlinedIcon sx={{ color: "#141413" }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: "1.1rem", fontFamily: '"Outfit", sans-serif' }}>
            Your Bag ({cartItems.length})
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: "#6F6D66", "&:hover": { color: "#141413", bgcolor: "#F3F2EE" } }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Free Shipping Progress Indicator */}
      {cartItems.length > 0 && (
        <Box sx={{ px: 3, py: 1.6, bgcolor: "#FFFFFF", borderBottom: "1px solid rgba(20, 20, 19, 0.07)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.7 }}>
            <LocalShippingOutlinedIcon sx={{ fontSize: 18, color: isFreeShipping ? "#15803D" : "#F0522A" }} />
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#141413" }}>
              {isFreeShipping
                ? "You've unlocked FREE Express Shipping!"
                : `Add $${(freeShippingThreshold - subtotal).toFixed(2)} more to qualify for Free Shipping`}
            </Typography>
          </Box>
          <Box
            className="kx-hatched-track"
            sx={{
              width: "100%",
              height: 6,
              bgcolor: "#ECEAE3",
              borderRadius: "9999px",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                width: `${Math.min(100, (subtotal / freeShippingThreshold) * 100)}%`,
                height: "100%",
                bgcolor: isFreeShipping ? "#15803D" : "#141413",
                borderRadius: "9999px",
                transition: "width 0.35s ease",
              }}
            />
          </Box>
        </Box>
      )}

      {/* Cart Items List */}
      <Box sx={{ flexGrow: 1, overflowY: "auto", p: 2.5 }}>
        {cartItems.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 10 }}>
            <Box
              sx={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                bgcolor: "#FFFFFF",
                border: "1px solid rgba(20, 20, 19, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                mx: "auto",
                mb: 2,
              }}
            >
              <ShoppingBagOutlinedIcon sx={{ fontSize: 32, color: "#6F6D66" }} />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: "#141413" }}>
              Your bag is empty
            </Typography>
            <Typography variant="body2" sx={{ color: "#6F6D66", maxWidth: 240, mx: "auto" }}>
              Discover our latest sneaker drops and add your favorite pairs.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {cartItems.map((item) => (
              <Box
                key={item.cartItemId || item._id}
                sx={{
                  display: "flex",
                  gap: 2,
                  bgcolor: "#FFFFFF",
                  p: 1.8,
                  borderRadius: "18px",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                  transition: "box-shadow 0.2s",
                  "&:hover": { boxShadow: "0 6px 16px rgba(20, 20, 19, 0.05)" },
                }}
              >
                <Avatar
                  src={getImageUrl(item.image, 480)}
                  variant="rounded"
                  sx={{
                    width: 74,
                    height: 74,
                    borderRadius: "12px",
                    bgcolor: "#ECEAE3",
                    border: "1px solid rgba(20, 20, 19, 0.06)",
                    "& img": { objectFit: "contain", p: 0.6 },
                  }}
                />

                <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  <Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#111827", lineHeight: 1.3 }}>
                        {item.name}
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() => onDelete(item)}
                        sx={{ color: "#9ca3af", p: 0.5, "&:hover": { color: "#ef4444" } }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                    <Box sx={{ display: "flex", gap: 0.8, alignItems: "center", mt: 0.5, flexWrap: "wrap" }}>
                      {item.size ? (
                        <Chip
                          label={`EU ${item.size}`}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.7rem",
                            fontWeight: 800,
                            bgcolor: "#111827",
                            color: "#ffffff",
                            borderRadius: "6px",
                          }}
                        />
                      ) : null}
                      {item.color && item.color !== "Standard" ? (
                        <Chip
                          label={item.color}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            bgcolor: "#f3f4f6",
                            color: "#374151",
                            borderRadius: "6px",
                          }}
                        />
                      ) : null}
                    </Box>
                  </Box>

                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mt: 1.5 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "0.95rem", color: "#111827" }}>
                      ${(item.price * item.quantity).toFixed(2)}
                    </Typography>

                    {/* Stepper */}
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        bgcolor: "#f9fafb",
                        border: "1px solid #e5e7eb",
                        borderRadius: 9999,
                        px: 0.5,
                      }}
                    >
                      <IconButton size="small" onClick={() => onRemove(item)} sx={{ color: "#374151", p: 0.4 }}>
                        <RemoveIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                      <Typography sx={{ px: 1.2, fontWeight: 700, fontSize: "0.85rem", color: "#111827" }}>
                        {item.quantity}
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() =>
                          onAdd(
                            {
                              _id: item._id,
                              productName: item.name,
                              productPrice: item.price,
                              productImages: [item.image],
                              productLeftCount: item.maxQuantity ?? 99,
                            } as any,
                            1,
                            item.size,
                            item.color
                          )
                        }
                        sx={{ color: "#374151", p: 0.4 }}
                      >
                        <AddIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </Box>
                  </Box>
                </Box>
              </Box>
            ))}

            <Button
              size="small"
              onClick={onDeleteAll}
              sx={{
                alignSelf: "flex-end",
                textTransform: "none",
                fontSize: "0.8rem",
                color: "#6b7280",
                "&:hover": { color: "#ef4444" },
              }}
            >
              Clear Bag
            </Button>
          </Box>
        )}
      </Box>

      {/* Footer & Checkout */}
      {cartItems.length > 0 && (
        <Box sx={{ p: 3, borderTop: "1px solid rgba(20, 20, 19, 0.08)", bgcolor: "#FFFFFF" }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
            <Typography variant="body2" sx={{ color: "#6F6D66" }}>
              Subtotal:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: "#141413" }}>
              ${subtotal.toFixed(2)}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
            <Typography variant="body2" sx={{ color: "#6F6D66" }}>
              Shipping:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: isFreeShipping ? "#15803D" : "#141413" }}>
              {isFreeShipping ? "FREE" : `$${shippingFee.toFixed(2)}`}
            </Typography>
          </Box>

          <Divider sx={{ my: 1.5 }} />

          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "#141413" }}>
              Total:
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#141413" }}>
              ${grandTotal.toFixed(2)}
            </Typography>
          </Box>

          <Button
            variant="contained"
            fullWidth
            size="large"
            endIcon={<ArrowForwardIcon />}
            onClick={onCheckout}
            sx={{
              py: 1.5,
              borderRadius: "9999px",
              fontWeight: 700,
              fontSize: "0.95rem",
              bgcolor: "#141413",
              color: "#FFFFFF",
              textTransform: "none",
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#292926",
                boxShadow: "0 6px 20px rgba(20, 20, 19, 0.16)",
              },
            }}
          >
            Proceed to Checkout
          </Button>
        </Box>
      )}
    </Drawer>
  );
}
