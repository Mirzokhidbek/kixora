import { Box, Typography, type SxProps } from "@mui/material";
import { discountPercent } from "../../lib/stock";

interface PriceTagProps {
  price: number;
  /** "Old price": shown struck through with a -% badge when higher than price */
  compareAtPrice?: number | null;
  size?: "small" | "medium";
  sx?: SxProps;
}

/** Product price with an optional sale ("old price") display */
export function PriceTag({ price, compareAtPrice, size = "medium", sx }: PriceTagProps) {
  const discount = discountPercent(price, compareAtPrice);
  const main = size === "small" ? "0.95rem" : "1.1rem";
  return (
    <Box sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.8, flexWrap: "wrap", ...sx }}>
      <Typography component="span" sx={{ fontWeight: 700, fontSize: main, color: discount ? "#F0522A" : "#141413", fontVariantNumeric: "tabular-nums" }}>
        ${Number(price).toFixed(2)}
      </Typography>
      {discount > 0 && (
        <>
          <Typography component="span" sx={{ fontSize: "0.78rem", color: "#96938A", textDecoration: "line-through", fontWeight: 600 }}>
            ${Number(compareAtPrice).toFixed(2)}
          </Typography>
          <Box component="span" sx={{ px: 0.7, py: 0.1, borderRadius: "9999px", bgcolor: "rgba(240, 82, 42, 0.12)", color: "#DC411A", fontWeight: 700, fontSize: "0.68rem" }}>
            -{discount}%
          </Box>
        </>
      )}
    </Box>
  );
}
