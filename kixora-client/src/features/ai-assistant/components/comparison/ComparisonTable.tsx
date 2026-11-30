import {
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import type { Product } from "../../../../lib/types/product";

interface ComparisonTableProps {
  products: Product[];
  minPrice: number | null;
}

export function ComparisonTable({ products, minPrice }: ComparisonTableProps) {
  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: "24px",
        border: "1px solid rgba(20, 20, 19, 0.08)",
        boxShadow: "0 4px 20px rgba(20, 20, 19, 0.03)",
        overflow: "hidden",
        bgcolor: "#FFFFFF",
      }}
    >
      <Box
        sx={{
          px: 3,
          py: 2,
          bgcolor: "#FAF9F6",
          borderBottom: "1px solid rgba(20, 20, 19, 0.08)",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Box
          component="span"
          sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A", flexShrink: 0 }}
        />
        <Typography
          variant="subtitle2"
          sx={{
            fontFamily: '"Outfit", sans-serif',
            fontWeight: 700,
            color: "#141413",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            fontSize: "0.78rem",
          }}
        >
          Detailed Specifications Breakdown
        </Typography>
      </Box>

      <TableContainer>
        <Table
          sx={{
            minWidth: 600,
            "& .MuiTableCell-root": {
              borderBottomColor: "rgba(20, 20, 19, 0.06)",
            },
            "& .MuiTableBody-root .MuiTableRow-root:hover": {
              bgcolor: "#FAF9F6",
            },
          }}
        >
          <TableHead>
            <TableRow sx={{ bgcolor: "#FAF9F6" }}>
              <TableCell sx={{ fontWeight: 700, color: "#6F6D66", width: "25%", fontSize: "0.84rem" }}>
                Feature / Spec
              </TableCell>
              {products.map((p) => (
                <TableCell
                  key={p._id}
                  sx={{
                    fontFamily: '"Outfit", sans-serif',
                    fontWeight: 700,
                    color: "#141413",
                    fontSize: "0.94rem",
                  }}
                >
                  {p.productName}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Price (USD)</TableCell>
              {products.map((p) => {
                const isLowest = minPrice !== null && p.productPrice === minPrice && products.length > 1;
                return (
                  <TableCell
                    key={p._id}
                    sx={{
                      fontWeight: 700,
                      color: isLowest ? "#059669" : "#141413",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    ${p.productPrice.toFixed(2)} {isLowest && "(Lowest)"}
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Customer Rating</TableCell>
              {products.map((p) => (
                <TableCell key={p._id} sx={{ color: "#141413", fontWeight: 600 }}>
                  {p.ratingAvg ? p.ratingAvg.toFixed(1) : "4.5"} / 5.0 ({p.reviewCount || 0} reviews)
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Upper Material</TableCell>
              {products.map((p) => (
                <TableCell key={p._id} sx={{ color: "#4B4842" }}>
                  {p.productMaterial || "Engineered Mesh & Synthetic Overlays"}
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Midsole Cushioning</TableCell>
              {products.map((p) => (
                <TableCell key={p._id} sx={{ color: "#4B4842" }}>
                  {p.productMidsole || "Dual-Density Responsive Foam"}
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Outsole Traction</TableCell>
              {products.map((p) => (
                <TableCell key={p._id} sx={{ color: "#4B4842" }}>
                  {p.productOutsole || "High-Abrasion Durable Rubber"}
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Shoe Weight</TableCell>
              {products.map((p) => (
                <TableCell key={p._id} sx={{ color: "#4B4842" }}>
                  {p.productWeight || "Approx. 280-310g"}
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Available EU Sizes</TableCell>
              {products.map((p) => (
                <TableCell key={p._id}>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.55 }}>
                    {(p.productSizes || [40, 41, 42, 43]).map((s) => (
                      <Chip
                        key={s}
                        label={s}
                        size="small"
                        variant="outlined"
                        sx={{
                          height: 24,
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          bgcolor: "#FAF9F6",
                          borderColor: "rgba(20, 20, 19, 0.12)",
                          color: "#141413",
                        }}
                      />
                    ))}
                  </Box>
                </TableCell>
              ))}
            </TableRow>

            <TableRow>
              <TableCell sx={{ fontWeight: 600, color: "#6F6D66" }}>Inventory Status</TableCell>
              {products.map((p) => (
                <TableCell key={p._id}>
                  <Chip
                    label={p.productLeftCount > 0 ? `In Stock (${p.productLeftCount} left)` : "Out of Stock"}
                    size="small"
                    sx={{
                      bgcolor: p.productLeftCount > 0 ? "#ecfdf5" : "#fef2f2",
                      color: p.productLeftCount > 0 ? "#065f46" : "#991b1b",
                      fontWeight: 700,
                      fontSize: "0.75rem",
                      borderRadius: "9999px",
                    }}
                  />
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

export default ComparisonTable;
