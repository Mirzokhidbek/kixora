import { useEffect, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import { accountService } from "../../../services/AccountService";
import { useGlobals } from "../../../hooks/useGlobals";
import { sweetErrorAlert } from "../../../../lib/sweetAlert";
import type { StockAlert } from "../../../../lib/types/account";

interface BackInStockButtonProps {
  productId: string;
  size: number;
  /** variant color; undefined for products without color variants */
  color?: string;
}

const sameSelection = (a: StockAlert, size: number, color?: string) =>
  a.size === size && (a.color ?? "").toLowerCase() === (color ?? "").toLowerCase();

/** Shown for a sold-out size/color: emails the signed-in customer once it is back in stock */
export function BackInStockButton({ productId, size, color }: BackInStockButtonProps) {
  const { authMember } = useGlobals();
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authMember) return;
    let active = true;
    accountService
      .getStockAlerts(productId)
      .then((list) => active && setAlerts(list))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [authMember, productId]);

  const subscribed = alerts.some((a) => sameSelection(a, size, color));

  const toggle = async () => {
    if (!authMember) {
      sweetErrorAlert("Please sign in to get an email when this size is back.");
      return;
    }
    setBusy(true);
    try {
      if (subscribed) {
        await accountService.unsubscribeStockAlert(productId, size, color);
        setAlerts((list) => list.filter((a) => !sameSelection(a, size, color)));
      } else {
        await accountService.subscribeStockAlert(productId, size, color);
        setAlerts((list) => [...list, { _id: `${size}:${color ?? ""}`, productId, size, color: color ?? null }]);
      }
    } catch (err: any) {
      sweetErrorAlert(err?.response?.data?.message || "Could not update the alert.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ p: 2, borderRadius: 3, bgcolor: "#f9fafb", border: "1px dashed #d1d5db" }}>
      <Typography variant="body2" sx={{ fontWeight: 700, color: "#111827", mb: 1 }}>
        EU {size}
        {color ? ` in ${color}` : ""} is sold out.
      </Typography>
      <Button
        fullWidth
        variant={subscribed ? "outlined" : "contained"}
        onClick={toggle}
        disabled={busy}
        startIcon={subscribed ? <CheckCircleOutlineIcon /> : <NotificationsActiveOutlinedIcon />}
        sx={{
          borderRadius: 9999,
          textTransform: "none",
          fontWeight: 800,
          boxShadow: "none",
          ...(subscribed ? { color: "#166534", borderColor: "#86efac" } : { bgcolor: "#111827", "&:hover": { bgcolor: "#000" } }),
        }}
      >
        {subscribed ? "We'll email you when it's back · Undo" : "Email me when it's back"}
      </Button>
    </Box>
  );
}
