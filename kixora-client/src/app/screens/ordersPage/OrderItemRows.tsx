import { Avatar, Box, Stack, Typography } from "@mui/material";
import { getImageUrl } from "../../../lib/config";
import type { Order, OrderItem } from "../../../lib/types/order";

interface OrderItemRowsProps {
  order: Order;
  avatarSize?: number;
  showUnitPrice?: boolean;
  fallbackName?: string;
}

/** Shared list of ordered line items across Pending, Active, and History tabs. */
export function OrderItemRows({
  order,
  avatarSize = 52,
  showUnitPrice = false,
  fallbackName = "KIXORA Footwear Model",
}: OrderItemRowsProps) {
  return (
    <Stack spacing={1.5} sx={{ mb: 2.5 }}>
      {order.orderItems?.map((item: OrderItem, idx: number) => {
        const product = order.productData?.find((p) => p._id === item.productId);
        return (
          <Box
            key={item._id || idx}
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              bgcolor: "#f9fafb",
              p: 1.8,
              borderRadius: "12px",
              border: "1px solid #f3f4f6",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Avatar
                src={getImageUrl(product?.productImages?.[0], 480)}
                variant="rounded"
                sx={{
                  width: avatarSize,
                  height: avatarSize,
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                  bgcolor: "#ffffff",
                  "& img": { objectFit: "contain", p: 0.4 },
                }}
              />
              <div>
                <Typography variant="body2" sx={{ fontWeight: 800, color: "#111827" }}>
                  {product?.productName || fallbackName}
                </Typography>
                <Typography variant="caption" sx={{ color: "#6b7280", fontWeight: 600 }}>
                  Qty: {item.itemQuantity}x
                  {item.itemSize ? <> &bull; EU {item.itemSize}</> : null}
                  {item.itemColor ? <> &bull; {item.itemColor}</> : null}
                  {showUnitPrice ? <> &bull; Unit Price: ${item.itemPrice?.toFixed(2)}</> : null}
                </Typography>
              </div>
            </Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 900, color: "#111827" }}>
              ${((item.itemPrice || 0) * (item.itemQuantity || 1)).toFixed(2)}
            </Typography>
          </Box>
        );
      })}
    </Stack>
  );
}
