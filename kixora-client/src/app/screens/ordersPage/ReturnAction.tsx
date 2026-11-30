import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import AssignmentReturnOutlinedIcon from "@mui/icons-material/AssignmentReturnOutlined";
import type { Order } from "../../../lib/types/order";
import { OrderStatus } from "../../../lib/enums/common.enum";
import { RETURN_REASONS, RETURN_STATUS_META, type ReturnReason } from "../../../lib/types/account";
import { statusReachedAt } from "../../../lib/orderStatus";
import { accountService } from "../../services/AccountService";
import { useStoreRules } from "../../hooks/useStoreRules";
import { useGlobals } from "../../hooks/useGlobals";

const DAY = 24 * 60 * 60 * 1000;

/** Return request status, or a "Request return" button for delivered orders inside the return window */
export function ReturnAction({ order }: { order: Order }) {
  const { rules } = useStoreRules();
  const { setOrderBuilder } = useGlobals();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReturnReason>("WRONG_SIZE");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now()); // fixed for this render cycle (days left only needs day precision)

  if (order.returnRequest) {
    const meta = RETURN_STATUS_META[order.returnRequest.status];
    return (
      <Box sx={{ textAlign: "right" }}>
        <Chip label={meta.label} size="small" sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 800 }} />
        {order.returnRequest.adminNote && (
          <Typography variant="caption" sx={{ display: "block", color: "#6b7280", mt: 0.5, maxWidth: 280 }}>
            Store: {order.returnRequest.adminNote}
          </Typography>
        )}
      </Box>
    );
  }
  if (order.orderStatus !== OrderStatus.DELIVERED) return null;

  const delivered = new Date(statusReachedAt(order, OrderStatus.DELIVERED) || order.updatedAt).getTime();
  const daysLeft = Math.ceil((delivered + rules.returnDays * DAY - now) / DAY);
  if (daysLeft <= 0) {
    return (
      <Typography variant="caption" sx={{ color: "#9ca3af" }}>
        Return window closed
      </Typography>
    );
  }

  const submit = async () => {
    setSending(true);
    setError("");
    try {
      await accountService.requestReturn(order._id, reason, note.trim());
      setOpen(false);
      setOrderBuilder(new Date()); // reload orders: the request status appears
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not send the return request.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        startIcon={<AssignmentReturnOutlinedIcon />}
        onClick={() => setOpen(true)}
        sx={{ borderRadius: "8px", borderColor: "#e5e7eb", color: "#111827", fontWeight: 700, textTransform: "none" }}
      >
        Request return · {daysLeft} day{daysLeft === 1 ? "" : "s"} left
      </Button>

      <Dialog open={open} onClose={sending ? undefined : () => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 900 }}>Return this order</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: "#6b7280", mb: 2 }}>
            Unworn pairs in their original box can be returned within {rules.returnDays} days of delivery. We reply within
            1–2 business days with where to send them.
          </Typography>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField select fullWidth size="small" label="Reason" value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)} sx={{ mb: 2 }}>
            {RETURN_REASONS.map((r) => (
              <MenuItem key={r.value} value={r.value}>
                {r.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            multiline
            minRows={3}
            size="small"
            label="Details (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)} disabled={sending} sx={{ textTransform: "none", color: "#6b7280", fontWeight: 700 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={submit}
            disabled={sending}
            sx={{ bgcolor: "#111827", textTransform: "none", fontWeight: 800, borderRadius: "8px", boxShadow: "none" }}
          >
            {sending ? "Sending…" : "Send request"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
