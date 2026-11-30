import { useState } from "react";
import { Box, IconButton, InputBase, Popover } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate } from "react-router-dom";

interface QuickSearchPopoverProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
}

export function QuickSearchPopover({ anchorEl, onClose }: QuickSearchPopoverProps) {
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    onClose();
    navigate(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : "/products");
  };

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      transformOrigin={{ vertical: "top", horizontal: "left" }}
      slotProps={{
        paper: {
          sx: {
            mt: 1.2,
            p: 1.2,
            borderRadius: "18px",
            border: "1px solid rgba(20, 20, 19, 0.1)",
            boxShadow: "0 18px 44px rgba(20, 20, 19, 0.12)",
            width: { xs: "calc(100vw - 32px)", sm: 360 },
            bgcolor: "#FFFFFF",
          },
        },
      }}
    >
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <SearchIcon sx={{ color: "#6F6D66", fontSize: 20, ml: 1 }} />
        <InputBase
          autoFocus
          fullWidth
          placeholder="Search sneakers, running, boots..."
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
          sx={{ fontSize: "0.9rem", fontWeight: 500, py: 0.6 }}
        />
        <IconButton
          type="submit"
          aria-label="Go to catalog search"
          sx={{
            width: 34,
            height: 34,
            bgcolor: "#141413",
            color: "#FFFFFF",
            "&:hover": { bgcolor: "#F0522A" },
          }}
        >
          <ArrowForwardIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>
    </Popover>
  );
}
