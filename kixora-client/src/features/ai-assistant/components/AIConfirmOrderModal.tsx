import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { useAIAgentBridge } from "../hooks/useAIAgentBridge";

export function AIConfirmOrderModal() {
  const { pendingConfirmation, submitConfirmation } = useAIAgentBridge();

  if (!pendingConfirmation) {
    return null;
  }

  const { payload, isSubmitting } = pendingConfirmation;
  const isCreate = payload.actionType === "CREATE_ORDER";

  const handleApprove = () => {
    submitConfirmation(true);
  };

  const handleReject = () => {
    submitConfirmation(false);
  };

  return (
    <Dialog
      open={Boolean(pendingConfirmation)}
      onClose={
        isSubmitting
          ? undefined
          : (_event, reason) => {
              if (reason === "backdropClick" || reason === "escapeKeyDown") {
                handleReject();
              }
            }
      }
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "24px",
            p: { xs: 1, sm: 1.5 },
            bgcolor: "#FAF8F5",
            border: "1px solid rgba(20, 20, 19, 0.08)",
            boxShadow: "0 24px 60px rgba(20, 20, 19, 0.22)",
          },
        },
      }}
    >
      <DialogTitle sx={{ pb: 1, display: "flex", alignItems: "center", gap: 1.25 }}>
        {isCreate ? (
          <CheckCircleIcon sx={{ color: "#059669", fontSize: 24 }} />
        ) : (
          <WarningAmberOutlinedIcon sx={{ color: "#dc2626", fontSize: 24 }} />
        )}
        <Typography
          variant="h6"
          component="span"
          sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413" }}
        >
          {isCreate ? "Confirm Your Order" : "Confirm Order Cancellation"}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ py: 1.5 }}>
        <Typography variant="body2" sx={{ color: "#4B4842", mb: 2.25, lineHeight: 1.55 }}>
          {payload.summaryText}
        </Typography>

        {isCreate && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.8 }}>
            {payload.items && payload.items.length > 0 && (
              <TableContainer
                component={Paper}
                elevation={0}
                sx={{
                  bgcolor: "#FFFFFF",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                  borderRadius: "16px",
                }}
              >
                <Table size="small">
                  <TableHead sx={{ bgcolor: "#FAF9F6" }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, fontSize: "0.75rem", color: "#6F6D66" }}>Product</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700, fontSize: "0.75rem", color: "#6F6D66" }}>EU Size</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700, fontSize: "0.75rem", color: "#6F6D66" }}>Qty</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {payload.items.map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ fontSize: "0.82rem", fontWeight: 600, color: "#141413" }}>
                          {item.productName || item.productId}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: "0.82rem", color: "#4B4842" }}>
                          {item.itemSize || "Standard"}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#141413" }}>
                          {item.itemQuantity}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {payload.shipping && (
              <Box
                sx={{
                  p: 2,
                  borderRadius: "16px",
                  bgcolor: "#FFFFFF",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.9 }}>
                  <LocalShippingOutlinedIcon sx={{ fontSize: 17, color: "#F0522A" }} />
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "#141413",
                    }}
                  >
                    Shipping Details:
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ color: "#141413", fontWeight: 600 }}>
                  Recipient: {payload.shipping.recipient}
                </Typography>
                <Typography variant="body2" sx={{ color: "#4B4842" }}>
                  Phone: {payload.shipping.phone}
                </Typography>
                <Typography variant="body2" sx={{ color: "#4B4842" }}>
                  Address: {payload.shipping.address}
                </Typography>
                {payload.shipping.note && (
                  <Typography variant="caption" sx={{ color: "#6F6D66", display: "block", mt: 0.5 }}>
                    Note: {payload.shipping.note}
                  </Typography>
                )}
              </Box>
            )}

            <Box
              sx={{
                p: 2,
                bgcolor: "#FFFFFF",
                borderRadius: "16px",
                border: "1px solid rgba(20, 20, 19, 0.08)",
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.8 }}>
                <Typography variant="body2" sx={{ color: "#6F6D66" }}>Subtotal:</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: "#141413" }}>
                  ${Number(payload.subtotal || 0).toFixed(2)}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="body2" sx={{ color: "#6F6D66" }}>Delivery:</Typography>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: payload.deliveryFee === 0 ? "#059669" : "#141413" }}
                >
                  {payload.deliveryFee === 0 ? "FREE ($0.00)" : `$${Number(payload.deliveryFee || 0).toFixed(2)}`}
                </Typography>
              </Box>
              <Divider sx={{ my: 1, borderColor: "rgba(20, 20, 19, 0.08)" }} />
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#141413" }}>Total:</Typography>
                <Typography
                  variant="subtitle1"
                  sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", fontSize: "1.2rem" }}
                >
                  ${Number(payload.total || 0).toFixed(2)}
                </Typography>
              </Box>
            </Box>
          </Box>
        )}

        {!isCreate && (
          <Alert
            severity="warning"
            sx={{
              borderRadius: "16px",
              border: "1px solid rgba(217, 119, 6, 0.25)",
              bgcolor: "#FFFFFF",
            }}
          >
            Are you sure you want to cancel this order? Once cancelled, the order cannot be restored.
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
        <Button
          variant="outlined"
          onClick={handleReject}
          disabled={isSubmitting}
          sx={{
            borderColor: "rgba(20, 20, 19, 0.14)",
            bgcolor: "#FFFFFF",
            color: "#141413",
            borderRadius: "9999px",
            px: 3,
            fontWeight: 700,
            textTransform: "none",
            "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleApprove}
          disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={16} sx={{ color: "#ffffff" }} /> : null}
          sx={{
            bgcolor: isCreate ? "#141413" : "#dc2626",
            color: "#FFFFFF",
            borderRadius: "9999px",
            px: 3.5,
            fontWeight: 700,
            textTransform: "none",
            boxShadow: "none",
            "&:hover": { bgcolor: isCreate ? "#F0522A" : "#b91c1c" },
          }}
        >
          {isSubmitting ? "Processing..." : (isCreate ? "Confirm Order" : "Confirm Cancellation")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default AIConfirmOrderModal;
