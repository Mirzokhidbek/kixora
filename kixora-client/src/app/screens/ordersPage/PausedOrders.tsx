import { Box, Typography, Card, CardContent, Button, Chip, Divider } from "@mui/material";
import PauseCircleFilledIcon from "@mui/icons-material/PauseCircleFilled";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import PaymentIcon from "@mui/icons-material/Payment";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import PaymentService, { type PaymentConfig } from "../../services/PaymentService";
import { sweetErrorAlert, sweetTopSmallSuccessAlert } from "../../../lib/sweetAlert";

import { retrievePausedOrders } from "./selector";
import type { Order } from "../../../lib/types/order";
import { OrderStatus } from "../../../lib/enums/common.enum";
import OrderService from "../../services/OrderService";
import { useGlobals } from "../../hooks/useGlobals";
import { OrderItemRows } from "./OrderItemRows";

export function PausedOrders() {
  const pausedOrders = useSelector(retrievePausedOrders);
  const { setOrderBuilder } = useGlobals();
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    new PaymentService().getConfig().then(setPaymentConfig).catch(() => setPaymentConfig(null));
  }, []);

  /** Customers may only cancel an unpaid order; paying goes through PaymentService */
  const handleCancelOrder = async (orderId: string) => {
    if (cancellingId || payingId) return;
    setCancellingId(orderId);
    try {
      await new OrderService().updateOrder({ orderId, orderStatus: OrderStatus.CANCELLED });
      setOrderBuilder(new Date());
    } catch (err: any) {
      sweetErrorAlert(err?.response?.data?.message || "Could not cancel the order.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleTestPay = async (orderId: string) => {
    setPayingId(orderId);
    try {
      await new PaymentService().payWithTestProvider(orderId);
      sweetTopSmallSuccessAlert("Test payment confirmed!");
      setOrderBuilder(new Date());
    } catch (err: any) {
      sweetErrorAlert(err?.response?.data?.message || "Payment failed.");
    } finally {
      setPayingId(null);
    }
  };

  const canTestPay = paymentConfig?.methods.includes("TEST") ?? false;

  if (pausedOrders.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 8 }}>
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            bgcolor: "#fef3c7",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            mb: 2,
          }}
        >
          <PauseCircleFilledIcon sx={{ fontSize: 36, color: "#d97706" }} />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.8, fontSize: "1.1rem" }}>
          No Pending Payment Orders
        </Typography>
        <Typography variant="body2" color="text.secondary">
          You have no unpaid or paused footwear orders.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3.5 }}>
      {pausedOrders.map((order: Order) => (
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
              bgcolor: "#111827",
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
              <PauseCircleFilledIcon sx={{ color: "#f59e0b", fontSize: 22 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: "0.95rem" }}>
                Order #{order._id?.slice(-6)?.toUpperCase()} &bull; Awaiting Payment
              </Typography>
            </Box>
            <Chip
              label="PENDING PAYMENT"
              size="small"
              sx={{ bgcolor: "#f59e0b", color: "#000000", fontWeight: 800, fontSize: "0.72rem" }}
            />
          </Box>

          <CardContent sx={{ p: 3.5 }}>
            <OrderItemRows order={order} showUnitPrice />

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
              <Button
                color="error"
                startIcon={<DeleteOutlinedIcon />}
                disabled={cancellingId === order._id || payingId === order._id}
                onClick={() => handleCancelOrder(order._id)}
                sx={{ fontWeight: 700, textTransform: "none" }}
              >
                {cancellingId === order._id ? "Cancelling..." : "Cancel Order"}
              </Button>

              {!canTestPay ? (
                <Chip
                  label="Awaiting payment confirmation from the store"
                  sx={{ fontWeight: 700, bgcolor: "#fef3c7", color: "#92400e" }}
                />
              ) : (
              <Button
                variant="contained"
                startIcon={<PaymentIcon />}
                disabled={payingId === order._id}
                onClick={() => handleTestPay(order._id)}
                sx={{
                  bgcolor: "#111827",
                  color: "#ffffff",
                  borderRadius: "10px",
                  fontWeight: 800,
                  fontSize: "0.88rem",
                  px: 3,
                  py: 1,
                  textTransform: "none",
                  boxShadow: "none",
                  "&:hover": { bgcolor: "#000000", boxShadow: "none" },
                }}
              >
                Test Pay (${order.orderTotal?.toFixed(2)})
              </Button>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
