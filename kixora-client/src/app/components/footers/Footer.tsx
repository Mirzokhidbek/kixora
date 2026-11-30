import { useState } from "react";
import {
  Box,
  Container,
  Typography,
  Grid,
  Link,
  IconButton,
  TextField,
  Button,
} from "@mui/material";
import InstagramIcon from "@mui/icons-material/Instagram";
import YouTubeIcon from "@mui/icons-material/YouTube";
import TelegramIcon from "@mui/icons-material/Telegram";
import FacebookIcon from "@mui/icons-material/Facebook";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate } from "react-router-dom";
import SupportService from "../../services/SupportService";
import { sweetErrorAlert, sweetTopSuccessAlert } from "../../../lib/sweetAlert";
import { ScrollDepthSection } from "../motion/ScrollDepthSection";

export function Footer() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      void sweetErrorAlert("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      await new SupportService().subscribe(email.trim());
      setEmail("");
      void sweetTopSuccessAlert("Subscribed! You will hear about new drops first.", 3200);
    } catch (err: any) {
      void sweetErrorAlert(err?.response?.data?.message || "Subscription failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      component="footer"
      sx={{
        bgcolor: "#141413",
        color: "#A6A39B",
        pt: 8.5,
        pb: 5,
        mt: "auto",
        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        position: "relative",
      }}
    >
      <ScrollDepthSection depth={14} tiltDeg={2.2}>
        <Container maxWidth="lg">
        {/* Newsletter Section */}
        <Box
          sx={{
            pb: 6.5,
            mb: 6.5,
            borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", md: "center" },
            gap: 3,
          }}
        >
          <Box sx={{ maxWidth: 460 }}>
            <Typography
              variant="h5"
              sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#FFFFFF", mb: 0.6, letterSpacing: "-0.025em" }}
            >
              Join the Kixora Club
            </Typography>
            <Typography variant="body2" sx={{ color: "#A6A39B" }}>
              Be the first to hear about new drops, limited collaborations, and VIP member events.
            </Typography>
          </Box>

          <Box component="form" noValidate onSubmit={handleSubscribe} sx={{ display: "flex", gap: 1, width: { xs: "100%", sm: "auto" } }}>
            <TextField
              size="small"
              type="email"
              placeholder="Enter your email"
              variant="outlined"
              value={email}
              disabled={submitting}
              onChange={(e) => setEmail(e.target.value)}
              sx={{
                bgcolor: "#1E1E1C",
                borderRadius: "9999px",
                flex: { xs: 1, sm: "none" },
                minWidth: { xs: 0, sm: 280 },
                "& .MuiOutlinedInput-root": {
                  borderRadius: "9999px",
                  "& fieldset": { borderColor: "rgba(255,255,255,0.14)" },
                  "&:hover fieldset": { borderColor: "rgba(255,255,255,0.3)" },
                  color: "#FFFFFF",
                },
                "& input": { color: "#FFFFFF", fontSize: "0.88rem", px: 2.2 },
              }}
            />
            <Button
              className="kx-border-draw"
              type="submit"
              variant="contained"
              disabled={submitting}
              endIcon={<ArrowForwardIcon />}
              sx={{
                bgcolor: "#FFFFFF",
                color: "#141413",
                borderRadius: "9999px",
                px: 3,
                fontWeight: 700,
                fontSize: "0.88rem",
                textTransform: "none",
                flexShrink: 0,
                "&:hover": { bgcolor: "#F0522A", color: "#FFFFFF" },
              }}
            >
              Subscribe
            </Button>
          </Box>
        </Box>

        {/* Links Grid */}
        <Grid container spacing={5} sx={{ mb: 6.5 }}>
          {/* Col 1: Brand & Bio */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Box
              onClick={() => navigate("/")}
              sx={{ display: "inline-flex", alignItems: "baseline", mb: 2, cursor: "pointer" }}
            >
              <Typography
                sx={{
                  fontFamily: '"Outfit", sans-serif',
                  fontWeight: 700,
                  fontSize: "1.75rem",
                  letterSpacing: "-0.04em",
                  color: "#FFFFFF",
                  lineHeight: 1,
                }}
              >
                Kixora
              </Typography>
              <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A", ml: 0.4 }} />
            </Box>

            <Typography variant="body2" sx={{ lineHeight: 1.75, mb: 3, maxWidth: 320, color: "#A6A39B" }}>
              High-performance and luxury lifestyle footwear designed for creators, athletes, and modern tastemakers worldwide.
            </Typography>

            {/* Social Icons */}
            <Box sx={{ display: "flex", gap: 1 }}>
              {[
                { icon: <InstagramIcon fontSize="small" />, url: "https://instagram.com", label: "Instagram" },
                { icon: <TelegramIcon fontSize="small" />, url: "https://t.me", label: "Telegram" },
                { icon: <YouTubeIcon fontSize="small" />, url: "https://youtube.com", label: "YouTube" },
                { icon: <FacebookIcon fontSize="small" />, url: "https://facebook.com", label: "Facebook" },
              ].map((s, idx) => (
                <IconButton
                  key={idx}
                  aria-label={s.label}
                  href={s.url}
                  target="_blank"
                  sx={{
                    color: "#A6A39B",
                    bgcolor: "#1E1E1C",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    p: 1,
                    "&:hover": {
                      color: "#FFFFFF",
                      bgcolor: "#F0522A",
                      borderColor: "#F0522A",
                    },
                    transition: "all 0.2s",
                  }}
                >
                  {s.icon}
                </IconButton>
              ))}
            </Box>
          </Grid>

          {/* Col 2: Shop */}
          <Grid size={{ xs: 6, sm: 4, md: 2.5 }}>
            <Typography variant="subtitle2" sx={{ color: "#FFFFFF", fontWeight: 700, mb: 2.5, letterSpacing: "0.06em" }}>
              SHOP DROPS
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
              <Link onClick={() => navigate("/products")} sx={{ cursor: "pointer", "&:hover": { color: "#FFFFFF" } }} color="inherit" underline="none">
                All Footwear
              </Link>
              <Link onClick={() => navigate("/products?collection=SNEAKERS")} sx={{ cursor: "pointer", "&:hover": { color: "#FFFFFF" } }} color="inherit" underline="none">
                Sneakers
              </Link>
              <Link onClick={() => navigate("/products?collection=RUNNING")} sx={{ cursor: "pointer", "&:hover": { color: "#FFFFFF" } }} color="inherit" underline="none">
                Running &amp; Athletic
              </Link>
              <Link onClick={() => navigate("/products?collection=BOOTS")} sx={{ cursor: "pointer", "&:hover": { color: "#FFFFFF" } }} color="inherit" underline="none">
                High-Top Boots
              </Link>
              <Link onClick={() => navigate("/products?collection=LIMITED_DROP")} sx={{ cursor: "pointer", "&:hover": { color: "#FFFFFF" } }} color="inherit" underline="none">
                Limited Drops
              </Link>
            </Box>
          </Grid>

          {/* Col 3: Support */}
          <Grid size={{ xs: 6, sm: 4, md: 2.5 }}>
            <Typography variant="subtitle2" sx={{ color: "#ffffff", fontWeight: 800, mb: 2.5, letterSpacing: "0.05em" }}>
              CUSTOMER CARE
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
              <Link onClick={() => navigate("/orders")} sx={{ cursor: "pointer", "&:hover": { color: "#ffffff" } }} color="inherit" underline="none">
                Order Tracking
              </Link>
              <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", "&:hover": { color: "#ffffff" } }} color="inherit" underline="none">
                Shipping & Returns
              </Link>
              <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", "&:hover": { color: "#ffffff" } }} color="inherit" underline="none">
                Shoe Size Guide
              </Link>
              <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", "&:hover": { color: "#ffffff" } }} color="inherit" underline="none">
                Product Care
              </Link>
              <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", "&:hover": { color: "#ffffff" } }} color="inherit" underline="none">
                Contact Us
              </Link>
            </Box>
          </Grid>

          {/* Col 4: About */}
          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <Typography variant="subtitle2" sx={{ color: "#ffffff", fontWeight: 800, mb: 2.5, letterSpacing: "0.05em" }}>
              HEADQUARTERS
            </Typography>
            <Typography variant="body2" sx={{ color: "#9ca3af", mb: 1.5, lineHeight: 1.6 }}>
              KIXORA Flagship Store & Concept Lab <br />
              Tashkent, Uzbekistan
            </Typography>
            <Typography variant="body2" sx={{ color: "#ffffff", fontWeight: 700 }}>
              support@kixora.com
            </Typography>
            <Typography variant="body2" sx={{ color: "#9ca3af" }}>
              +998 71 200 88 99
            </Typography>
          </Grid>
        </Grid>

        {/* Bottom Legal Bar */}
        <Box
          sx={{
            pt: 4,
            borderTop: "1px solid #1f2937",
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Typography variant="caption" sx={{ color: "#6b7280" }}>
            &copy; {new Date().getFullYear()} KIXORA Footwear Group. All rights reserved.
          </Typography>
          <Box sx={{ display: "flex", gap: 3 }}>
            <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", color: "#6b7280", "&:hover": { color: "#ffffff" } }} underline="none" variant="caption">
              Privacy Policy
            </Link>
            <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", color: "#6b7280", "&:hover": { color: "#ffffff" } }} underline="none" variant="caption">
              Terms of Service
            </Link>
            <Link onClick={() => navigate("/help")} sx={{ cursor: "pointer", color: "#6b7280", "&:hover": { color: "#ffffff" } }} underline="none" variant="caption">
              Cookie Preferences
            </Link>
          </Box>
        </Box>
        </Container>
      </ScrollDepthSection>
    </Box>
  );
}
