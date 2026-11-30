import { Box, Typography, Card, CardContent, Chip, Button, Divider } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import { useSelector } from "react-redux";

import { retrieveFinishedOrders } from "./selector";
import type { Order } from "../../../lib/types/order";
import { pointsForTotal } from "../../../lib/loyalty";
import { OrderStatus } from "../../../lib/enums/common.enum";
import { orderNumber, orderStatusMeta, statusReachedAt } from "../../../lib/orderStatus";
import { PromoLine } from "./PromoLine";
import { ReturnAction } from "./ReturnAction";
import { OrderItemRows } from "./OrderItemRows";

/** Header colours per final status */
const HEADER_BG: Record<string, string> = {
  [OrderStatus.DELIVERED]: "#064e3b",
  [OrderStatus.CANCELLED]: "#3f3f46",
  [OrderStatus.RETURNED]: "#334155",
};

export function FinishedOrders() {
  const finishedOrders = useSelector(retrieveFinishedOrders);

  if (finishedOrders.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 8 }}>
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            bgcolor: "#ecfdf5",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            mb: 2,
          }}
        >
          <CheckCircleIcon sx={{ fontSize: 36, color: "#10b981" }} />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.8, fontSize: "1.1rem" }}>
          No Past Orders Yet
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Delivered, cancelled and returned orders will appear here.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3.5 }}>
      {finishedOrders.map((order: Order) => {
        const meta = orderStatusMeta(order.orderStatus);
        const delivered = order.orderStatus === OrderStatus.DELIVERED;
        const endedAt = statusReachedAt(order, order.orderStatus) || order.updatedAt;
        return (
        <Card
          key={order._id}
          sx={{
            borderRadius: "16px",
            border: "1px solid #e5e7eb",
            overflow: "hidden",
            boxShadow: "0 6px 20px rgba(0, 0, 0, 0.04)",
          }}
        >
          <Box
            sx={{
              bgcolor: HEADER_BG[order.orderStatus] || "#3f3f46",
              color: "#ffffff",
              px: 3.5,
              py: 2,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <VerifiedOutlinedIcon sx={{ color: delivered ? "#34d399" : "#a1a1aa", fontSize: 22 }} />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: "0.95rem" }}>
                  Order {orderNumber(order)}
                </Typography>
                <Typography variant="caption" sx={{ color: "#d4d4d8", display: "block" }}>
                  {meta.label} {new Date(endedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </Typography>
              </Box>
            </Box>
            <Chip
              label={meta.label.toUpperCase()}
              size="small"
              sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 800, fontSize: "0.72rem" }}
            />
          </Box>

          <CardContent sx={{ p: 3.5 }}>
            <OrderItemRows order={order} fallbackName="KIXORA Signature Footwear" />

            <Divider sx={{ my: 2 }} />

            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 2,
              }}
            >
              <Typography variant="body2" sx={{ color: "#64748b", fontWeight: 600, fontSize: "0.84rem" }}>
                {delivered
                  ? <>Delivered &bull; +{pointsForTotal(order.orderTotal)} loyalty points earned</>
                  : order.orderStatus === OrderStatus.RETURNED
                    ? "Returned · refund issued"
                    : "Cancelled · any payment is refunded"}
              </Typography>

              <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                <Box sx={{ textAlign: "right" }}>
                  <Typography variant="h6" sx={{ fontWeight: 900, color: "#111827" }}>
                    Total: ${order.orderTotal?.toFixed(2)}
                  </Typography>
                  {order.couponCode && <PromoLine order={order} />}
                </Box>
                <ReturnAction order={order} />
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<ReceiptLongIcon />}
                  sx={{
                    borderRadius: "8px",
                    borderColor: "#e5e7eb",
                    color: "#111827",
                    fontWeight: 700,
                    textTransform: "none",
                    "&:hover": { borderColor: "#111827", bgcolor: "#f9fafb" },
                  }}
                >
                  Download E-Invoice
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
        );
      })}
    </Box>
  );
}
