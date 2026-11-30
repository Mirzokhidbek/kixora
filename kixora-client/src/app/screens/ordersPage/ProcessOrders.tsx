import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Chip,
  Stepper,
  Step,
  StepLabel,
  Divider,
  Link,
} from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useState } from "react";
import { useSelector } from "react-redux";

import { retrieveProcessOrders } from "./selector";
import type { Order } from "../../../lib/types/order";
import { OrderStatus } from "../../../lib/enums/common.enum";
import { orderNumber, orderStatusMeta, statusReachedAt } from "../../../lib/orderStatus";
import { sweetErrorAlert } from "../../../lib/sweetAlert";
import OrderService from "../../services/OrderService";
import { useGlobals } from "../../hooks/useGlobals";
import { PromoLine } from "./PromoLine";
import { OrderItemRows } from "./OrderItemRows";

/** The customer-facing journey of a paid order */
const TRACKING_STEPS: { status: OrderStatus; label: string; desc: string }[] = [
  { status: OrderStatus.PAID, label: "Paid", desc: "Payment confirmed" },
  { status: OrderStatus.PROCESSING, label: "Packing", desc: "Checked & packed" },
  { status: OrderStatus.SHIPPED, label: "On the way", desc: "With the courier" },
  { status: OrderStatus.DELIVERED, label: "Delivered", desc: "In your hands" },
];

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

/** Index of the last step the order has completed (-1 if none) */
const completedStep = (status: OrderStatus) => TRACKING_STEPS.findIndex((s) => s.status === status);

export function ProcessOrders() {
  const processOrders = useSelector(retrieveProcessOrders);
  const { setOrderBuilder } = useGlobals();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const confirmReceived = async (orderId: string) => {
    if (confirmingId) return;
    setConfirmingId(orderId);
    try {
      await new OrderService().updateOrder({ orderId, orderStatus: OrderStatus.DELIVERED });
      setOrderBuilder(new Date());
    } catch (err: any) {
      sweetErrorAlert(err?.response?.data?.message || "Could not confirm the delivery.");
    } finally {
      setConfirmingId(null);
    }
  };

  if (processOrders.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 8 }}>
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            bgcolor: "#f3f4f6",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            mb: 2,
          }}
        >
          <LocalShippingOutlinedIcon sx={{ fontSize: 36, color: "#9ca3af" }} />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.8, fontSize: "1.1rem" }}>
          No Orders In Progress
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Paid orders appear here while we pack and ship them.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3.5 }}>
      {processOrders.map((order: Order) => {
        const meta = orderStatusMeta(order.orderStatus);
        const done = completedStep(order.orderStatus);
        const shipment = order.shipment?.trackingNumber ? order.shipment : null;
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
            {/* Order Header */}
            <Box
              sx={{
                bgcolor: "#050505",
                color: "#ffffff",
                px: 3.5,
                py: 2.2,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1.5,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <LocalShippingOutlinedIcon sx={{ color: "#ffffff", fontSize: 22 }} />
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: "0.95rem" }}>
                    Order {orderNumber(order)}
                  </Typography>
                  <Typography variant="caption" sx={{ color: "#9ca3af", display: "block" }}>
                    Placed {formatDate(order.createdAt)}
                  </Typography>
                </Box>
              </Box>

              <Chip
                label={meta.label.toUpperCase()}
                size="small"
                sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 800, fontSize: "0.72rem", letterSpacing: "0.04em" }}
              />
            </Box>

            {/* Status timeline: real dates from the order's history */}
            <Box sx={{ px: { xs: 2, sm: 4 }, py: 3, bgcolor: "#fafafa", borderBottom: "1px solid #f3f4f6" }}>
              <Stepper activeStep={done + 1} alternativeLabel>
                {TRACKING_STEPS.map((step, i) => {
                  const at = statusReachedAt(order, step.status);
                  return (
                    <Step key={step.status} completed={i <= done}>
                      <StepLabel
                        sx={{
                          "& .MuiStepLabel-label": {
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            color: "#374151",
                            "&.Mui-active": { color: "#111827", fontWeight: 800 },
                          },
                          "& .MuiStepIcon-root": {
                            color: "#d1d5db",
                            fontSize: 20,
                            "&.Mui-active": { color: "#111827" },
                            "&.Mui-completed": { color: "#16a34a" },
                          },
                        }}
                      >
                        {step.label}
                        <Typography variant="caption" sx={{ display: "block", color: "#9ca3af", fontSize: "0.68rem" }}>
                          {i <= done && at ? formatDate(at) : step.desc}
                        </Typography>
                      </StepLabel>
                    </Step>
                  );
                })}
              </Stepper>
            </Box>

            <CardContent sx={{ p: 3.5 }}>
              {/* Courier tracking (once shipped) */}
              {shipment && (
                <Box
                  sx={{
                    mb: 2.5,
                    p: 2,
                    borderRadius: "12px",
                    border: "1px solid #c7d2fe",
                    bgcolor: "#eef2ff",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Typography variant="caption" sx={{ color: "#4338ca", fontWeight: 800, letterSpacing: "0.05em" }}>
                      {shipment.carrier.toUpperCase()} · TRACKING NUMBER
                    </Typography>
                    <Typography sx={{ fontFamily: "monospace", fontWeight: 800, fontSize: "1.05rem", color: "#1e1b4b" }}>
                      {shipment.trackingNumber}
                    </Typography>
                  </Box>
                  {shipment.trackingUrl && /^https?:\/\//i.test(shipment.trackingUrl) && (
                    <Link
                      href={shipment.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      underline="none"
                      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontWeight: 800, fontSize: "0.85rem", color: "#3730a3" }}
                    >
                      Track parcel <OpenInNewIcon sx={{ fontSize: 16 }} />
                    </Link>
                  )}
                </Box>
              )}

              {/* Order Items */}
              <OrderItemRows order={order} avatarSize={54} />

              <Divider sx={{ my: 2 }} />

              {/* Bottom Total & Actions */}
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 2,
                }}
              >
                <Box>
                  <Typography variant="caption" sx={{ color: "#6b7280", display: "block" }}>
                    Total Paid Amount
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 900, color: "#111827" }}>
                    ${order.orderTotal?.toFixed(2)}
                  </Typography>
                  {order.couponCode && <PromoLine order={order} />}
                </Box>

                {order.orderStatus === OrderStatus.SHIPPED ? (
                  <Button
                    variant="contained"
                    startIcon={<CheckCircleIcon />}
                    disabled={confirmingId === order._id}
                    onClick={() => confirmReceived(order._id)}
                    sx={{
                      bgcolor: "#111827",
                      color: "#ffffff",
                      borderRadius: "10px",
                      fontWeight: 800,
                      fontSize: "0.86rem",
                      px: 3,
                      py: 1,
                      textTransform: "none",
                      boxShadow: "none",
                      "&:hover": { bgcolor: "#000000", boxShadow: "none" },
                    }}
                  >
                    {confirmingId === order._id ? "Confirming..." : "I Received My Order"}
                  </Button>
                ) : (
                  <Typography variant="body2" sx={{ color: "#6b7280", fontWeight: 600 }}>
                    We will email you when it ships.
                  </Typography>
                )}
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
