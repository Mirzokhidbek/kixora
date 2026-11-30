import { Box, Container, Typography, Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate } from "react-router-dom";
import { HoverTilt3D } from "../../components/motion/HoverTilt3D";

export function NewArrivalsBanner() {
  const navigate = useNavigate();

  return (
    <Box sx={{ py: 6, pb: 9, bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <HoverTilt3D maxTilt={3.5} lift={1.01} borderRadius="28px">
          <Box
            sx={{
              bgcolor: "#141413",
              color: "#FFFFFF",
              borderRadius: { xs: "22px", md: "28px" },
              p: { xs: 4, sm: 6, md: 7 },
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              alignItems: { xs: "flex-start", md: "center" },
              gap: 3,
              position: "relative",
              overflow: "hidden",
            }}
          >
          {/* Subtle Terracotta Ambient glow */}
          <Box
            sx={{
              position: "absolute",
              top: "-45%",
              right: "-12%",
              width: "46%",
              height: "190%",
              background: "radial-gradient(circle, rgba(240, 82, 42, 0.22) 0%, transparent 68%)",
              filter: "blur(45px)",
              pointerEvents: "none",
            }}
          />

          <Box sx={{ maxWidth: 540, position: "relative", zIndex: 1 }}>
            <Typography
              variant="caption"
              sx={{
                color: "#9ca3af",
                fontWeight: 800,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                fontSize: "0.75rem",
              }}
            >
              LIMITED EDITION DROPS
            </Typography>
            <Typography
              variant="h3"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: { xs: "1.8rem", sm: "2.4rem", md: "2.8rem" },
                letterSpacing: "-0.03em",
                mt: 0.5,
                mb: 1.5,
                lineHeight: 1.1,
              }}
            >
              The latest drops. <br />
              Be the first.
            </Typography>
            <Typography variant="body1" sx={{ color: "#9ca3af", fontSize: "1rem" }}>
              Engineered with aerodynamic carbon plates and cloud-soft foam for maximum rebound and effortless street style.
            </Typography>
          </Box>

          <Button
            className="kx-border-draw"
            variant="contained"
            size="large"
            endIcon={<ArrowForwardIcon />}
            onClick={() => navigate("/products")}
            sx={{
              bgcolor: "#ffffff",
              color: "#000000",
              borderRadius: 9999,
              px: 4,
              py: 1.5,
              fontWeight: 800,
              fontSize: "0.95rem",
              textTransform: "none",
              boxShadow: "0 10px 25px rgba(255,255,255,0.12)",
              flexShrink: 0,
              position: "relative",
              zIndex: 1,
              "&:hover": {
                bgcolor: "#f3f4f6",
                transform: "translateY(-2px)",
              },
              transition: "all 0.2s ease",
            }}
          >
            Shop New Arrivals
          </Button>
          </Box>
        </HoverTilt3D>
      </Container>
    </Box>
  );
}
