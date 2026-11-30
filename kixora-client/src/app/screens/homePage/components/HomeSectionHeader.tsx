import { Box, Button, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate } from "react-router-dom";

interface HomeSectionHeaderProps {
  eyebrow: string;
  title: string;
  actionLabel?: string;
  actionTo?: string;
}

/** Shared editorial header strip used across homepage merchandising grids. */
export function HomeSectionHeader({
  eyebrow,
  title,
  actionLabel = "View All",
  actionTo = "/products",
}: HomeSectionHeaderProps) {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        mb: 3.5,
        flexWrap: "wrap",
        gap: 2,
      }}
    >
      <Box>
        <Typography
          variant="caption"
          sx={{
            color: "#6F6D66",
            fontWeight: 700,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontSize: "0.74rem",
            display: "block",
            mb: 0.4,
          }}
        >
          {eyebrow}
        </Typography>
        <Typography
          variant="h3"
          sx={{
            fontFamily: '"Outfit", sans-serif',
            fontWeight: 600,
            color: "#141413",
            fontSize: { xs: "1.85rem", md: "2.45rem" },
            letterSpacing: "-0.03em",
          }}
        >
          {title}
        </Typography>
      </Box>

      <Button
        className="kx-border-draw"
        variant="outlined"
        endIcon={<ArrowForwardIcon sx={{ fontSize: "15px !important" }} />}
        onClick={() => navigate(actionTo)}
        sx={{
          bgcolor: "#FFFFFF",
          borderColor: "rgba(20, 20, 19, 0.1)",
          color: "#141413",
          borderRadius: "9999px",
          px: 2.2,
          py: 0.75,
          fontWeight: 700,
          fontSize: "0.85rem",
          "&:hover": { bgcolor: "#141413", color: "#FFFFFF", borderColor: "#141413" },
        }}
      >
        {actionLabel}
      </Button>
    </Box>
  );
}
