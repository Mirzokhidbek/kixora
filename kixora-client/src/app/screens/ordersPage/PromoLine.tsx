import { Typography } from "@mui/material";
import type { Order } from "../../../lib/types/order";

/** "Promo SUMMER25 -$12.00" (or "· free delivery") under an order total */
export function PromoLine({ order }: { order: Pick<Order, "couponCode" | "orderDiscount"> }) {
  return (
    <Typography variant="caption" sx={{ display: "block", color: "#15803d", fontWeight: 700 }}>
      Promo {order.couponCode}
      {order.orderDiscount ? ` -$${order.orderDiscount.toFixed(2)}` : " · free delivery"}
    </Typography>
  );
}
