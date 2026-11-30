import { useNavigate } from "react-router-dom";
import { Box, Button, Chip, Divider, Skeleton, Typography } from "@mui/material";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import { OrderStatus } from "../../../lib/enums/common.enum";
import { orderStatusMeta } from "../../../lib/orderStatus";
import type { Order } from "../../../lib/types/order";
import { handleProductImageError, resolveProductImage } from "../../../lib/image";

interface RecentOrdersTabProps {
  orders: Order[];
  loading: boolean;
}

const ROUTE_TAB = { pending: "paused", active: "process", history: "finish" } as const;

const STATUS_META: Record<string, { label: string; routeTab: string; bg: string; color: string }> =
  Object.fromEntries(
    Object.values(OrderStatus).map((s) => {
      const m = orderStatusMeta(s);
      return [s, { label: m.label, routeTab: ROUTE_TAB[m.group], bg: m.bg, color: m.color }];
    })
  );

export function RecentOrdersTab({ orders, loading }: RecentOrdersTabProps) {
  const navigate = useNavigate();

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
            Dispatch &amp; Receipts
          </Typography>
          <Typography
            variant="h5"
            sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mt: 0.25 }}
          >
            Recent Orders ({orders.length})
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          endIcon={<ArrowForwardOutlinedIcon sx={{ fontSize: 15 }} />}
          onClick={() => navigate("/orders")}
          sx={{
            borderRadius: "9999px",
            borderColor: "rgba(20, 20, 19, 0.12)",
            color: "#141413",
            fontWeight: 700,
            px: 2,
          }}
        >
          Manage All Orders
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {[1, 2].map((key) => (
            <Skeleton key={key} variant="rounded" height={116} sx={{ borderRadius: "18px", bgcolor: "#ECEAE3" }} />
          ))}
        </Box>
      ) : orders.length === 0 ? (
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
            No orders placed yet
          </Typography>
          <Typography variant="body2" sx={{ color: "#6F6D66", maxWidth: 360, mx: "auto", mb: 2.5 }}>
            Once you complete checkout, your courier status, tracking summary, and receipts appear here.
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
            Shop Current Collection
          </Button>
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {orders.slice(0, 6).map((order) => {
            const meta = STATUS_META[order.orderStatus] || {
              label: order.orderStatus,
              routeTab: "paused",
              bg: "#F3F2EE",
              color: "#141413",
            };
            const productMap = new Map(
              (order.productData || []).map((p) => [p._id, p])
            );
            const createdLabel = new Date(order.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });

            return (
              <Box
                key={order._id}
                sx={{
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                  borderRadius: "18px",
                  p: 2.25,
                  bgcolor: "#FAF9F6",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1.5,
                    mb: 1.5,
                  }}
                >
                  <Box>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontFamily: '"Outfit", sans-serif',
                        fontWeight: 700,
                        color: "#141413",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      Order #{order._id.slice(-6).toUpperCase()}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#6F6D66" }}>
                      Placed {createdLabel}
                      {order.orderAddress ? ` · ${order.orderAddress}` : ""}
                    </Typography>
                  </Box>

                  <Chip
                    size="small"
                    label={meta.label}
                    sx={{
                      fontWeight: 700,
                      fontSize: "0.72rem",
                      bgcolor: meta.bg,
                      color: meta.color,
                      borderRadius: "9999px",
                      px: 0.6,
                    }}
                  />
                </Box>

                <Divider sx={{ mb: 1.5, borderColor: "rgba(20, 20, 19, 0.07)" }} />

                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
                  {(order.orderItems || []).map((item) => {
                    const product = item.productData || productMap.get(item.productId);
                    return (
                      <Box
                        key={item._id}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1.5,
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                          <Box
                            component="img"
                            src={resolveProductImage(product?.productImages?.[0], undefined, 480)}
                            alt={product?.productName || "Kixora Footwear"}
                            onError={(e) => handleProductImageError(e)}
                            sx={{
                              width: 48,
                              height: 48,
                              borderRadius: "12px",
                              objectFit: "contain",
                              bgcolor: "#ECEAE3",
                              p: 0.5,
                              flexShrink: 0,
                            }}
                          />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: "#141413" }}>
                              {product?.productName || "Footwear Item"}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#6F6D66" }}>
                              Qty {item.itemQuantity}
                              {item.itemSize ? ` · EU ${item.itemSize}` : ""}
                            </Typography>
                          </Box>
                        </Box>

                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                            color: "#141413",
                            flexShrink: 0,
                          }}
                        >
                          ${(Number(item.itemPrice) * Number(item.itemQuantity)).toFixed(2)}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>

                <Box
                  sx={{
                    mt: 2,
                    pt: 1.5,
                    borderTop: "1px solid rgba(20, 20, 19, 0.07)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 700, color: "#141413", fontVariantNumeric: "tabular-nums" }}
                  >
                    Total: ${Number(order.orderTotal).toFixed(2)}{" "}
                    <Typography component="span" variant="caption" sx={{ color: "#6F6D66", fontWeight: 500 }}>
                      ({order.orderDelivery === 0 ? "Free delivery" : `incl. $${Number(order.orderDelivery).toFixed(2)} delivery`})
                    </Typography>
                  </Typography>

                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => navigate(`/orders?tab=${meta.routeTab}`)}
                    sx={{
                      borderRadius: "9999px",
                      bgcolor: "#FFFFFF",
                      borderColor: "rgba(20, 20, 19, 0.14)",
                      color: "#141413",
                      fontWeight: 700,
                      fontSize: "0.76rem",
                      px: 2,
                    }}
                  >
                    Track Order
                  </Button>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
