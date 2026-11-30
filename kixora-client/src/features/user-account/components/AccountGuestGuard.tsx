import { Box, Button, Container, Grid, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import NorthEastIcon from "@mui/icons-material/NorthEast";
import StraightenOutlinedIcon from "@mui/icons-material/StraightenOutlined";
import { useNavigate } from "react-router-dom";
import { TIERS } from "../../../lib/loyalty";

interface AccountGuestGuardProps {
  onLoginClick?: () => void;
}

const GUEST_PERKS = [
  {
    icon: <StraightenOutlinedIcon sx={{ fontSize: 18, color: "#141413" }} />,
    title: "Saved EU Fit Profile",
    desc: "Pre-selects your size and preferred silhouettes across the store.",
  },
  {
    icon: <LocalShippingOutlinedIcon sx={{ fontSize: 18, color: "#141413" }} />,
    title: "One-Tap Address Book",
    desc: "Store home or work delivery details for instant checkout.",
  },
  {
    icon: <AutoAwesomeOutlinedIcon sx={{ fontSize: 18, color: "#F0522A" }} />,
    title: "Kixora Club Tiers",
    desc: "Unlock Member, Silver, Gold, and Elite drop priority rewards.",
  },
];

const TIER_PREVIEW_WIDTHS = [26, 48, 70, 88];

/** Unauthenticated landing view for `/user` prompting sign-in while previewing perks & tiers. */
export function AccountGuestGuard({ onLoginClick }: AccountGuestGuardProps) {
  const navigate = useNavigate();

  return (
    <Box sx={{ py: { xs: 4, md: 7 }, minHeight: "82vh", bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <Typography
            component="button"
            type="button"
            onClick={() => navigate("/")}
            sx={{
              background: "none",
              border: "none",
              p: 0,
              cursor: "pointer",
              fontFamily: "inherit",
              color: "#6F6D66",
              fontWeight: 600,
              fontSize: "0.82rem",
              "&:hover": { color: "#141413" },
            }}
          >
            Home
          </Typography>
          <Typography component="span" sx={{ color: "#96938A", fontSize: "0.82rem" }}>
            /
          </Typography>
          <Typography component="span" sx={{ color: "#141413", fontWeight: 600, fontSize: "0.82rem" }}>
            Account
          </Typography>
        </Box>

        <Grid container spacing={{ xs: 3, md: 4 }} sx={{ alignItems: "center" }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.8,
                px: 1.5,
                py: 0.45,
                borderRadius: "9999px",
                bgcolor: "#FFFFFF",
                border: "1px solid rgba(20, 20, 19, 0.08)",
                mb: 2,
              }}
            >
              <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A" }} />
              <Typography
                variant="caption"
                sx={{ color: "#141413", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}
              >
                Kixora Club · Account Hub
              </Typography>
            </Box>

            <Typography
              variant="h1"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 600,
                color: "#141413",
                fontSize: { xs: "2.35rem", sm: "3rem", md: "3.55rem" },
                letterSpacing: "-0.04em",
                lineHeight: 1.03,
                mb: 1.8,
              }}
            >
              Member Sign In Required
            </Typography>

            <Typography
              variant="body1"
              sx={{ color: "#6F6D66", fontSize: "0.98rem", lineHeight: 1.6, maxWidth: 460, mb: 3.5 }}
            >
              Sign in to manage your delivery profile, personal EU footwear sizing, saved pairs, and drop order history.
            </Typography>

            <Box sx={{ display: "flex", gap: 1.4, flexWrap: "wrap", mb: 4 }}>
              <Button
                variant="contained"
                size="large"
                endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
                onClick={onLoginClick || (() => navigate("/"))}
                sx={{
                  borderRadius: "9999px",
                  px: 3.4,
                  py: 1.3,
                  fontWeight: 700,
                  bgcolor: "#141413",
                  color: "#FFFFFF",
                  textTransform: "none",
                  boxShadow: "0 6px 18px rgba(20,20,19,0.14)",
                  "&:hover": { bgcolor: "#F0522A", boxShadow: "0 8px 22px rgba(240,82,42,0.28)" },
                }}
              >
                Sign In to Your Account
              </Button>

              <Button
                variant="outlined"
                size="large"
                onClick={() => navigate("/products")}
                sx={{
                  borderRadius: "9999px",
                  px: 3,
                  py: 1.25,
                  fontWeight: 700,
                  bgcolor: "#FFFFFF",
                  borderColor: "rgba(20, 20, 19, 0.12)",
                  color: "#141413",
                  "&:hover": { borderColor: "#141413", bgcolor: "#FAF9F6" },
                }}
              >
                Explore Catalog
              </Button>
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2, maxWidth: 470 }}>
              {GUEST_PERKS.map((perk) => (
                <Box
                  key={perk.title}
                  sx={{
                    bgcolor: "#FFFFFF",
                    border: "1px solid rgba(20, 20, 19, 0.07)",
                    borderRadius: "16px",
                    p: 1.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    boxShadow: "0 2px 10px rgba(20,20,19,0.025)",
                  }}
                >
                  <Box
                    sx={{
                      width: 38,
                      height: 38,
                      borderRadius: "12px",
                      bgcolor: "#ECEAE3",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {perk.icon}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#141413", fontSize: "0.86rem" }}>
                      {perk.title}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#6F6D66", display: "block", lineHeight: 1.35 }}>
                      {perk.desc}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Box
              sx={{
                bgcolor: "#FFFFFF",
                borderRadius: "26px",
                border: "1px solid rgba(20, 20, 19, 0.08)",
                p: 2,
                boxShadow: "0 14px 40px rgba(20, 20, 19, 0.06)",
              }}
            >
              <Box
                sx={{
                  bgcolor: "#ECEAE3",
                  borderRadius: "18px",
                  p: { xs: 3, sm: 4 },
                  position: "relative",
                  minHeight: 240,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  mb: 2,
                }}
              >
                <Box
                  component="img"
                  src="/img/kixora/hero_shoe2.png"
                  alt="Kixora Member Exclusive Footwear"
                  sx={{
                    width: "76%",
                    maxHeight: 200,
                    objectFit: "contain",
                    filter: "drop-shadow(0 20px 26px rgba(20,20,19,0.22))",
                  }}
                />
                <Box
                  onClick={() => navigate("/products?collection=LIMITED_DROP")}
                  sx={{
                    position: "absolute",
                    bottom: 14,
                    right: 14,
                    bgcolor: "#FFFFFF",
                    borderRadius: "9999px",
                    pl: 1.8,
                    pr: 0.7,
                    py: 0.6,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.2,
                    cursor: "pointer",
                    border: "1px solid rgba(20,20,19,0.08)",
                    boxShadow: "0 6px 18px rgba(20,20,19,0.08)",
                    "&:hover": { transform: "translateY(-2px)" },
                    transition: "transform 0.2s ease",
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, color: "#141413" }}>
                    Browse Limited Drops
                  </Typography>
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      bgcolor: "#F0522A",
                      color: "#FFFFFF",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <NorthEastIcon sx={{ fontSize: 14 }} />
                  </Box>
                </Box>
              </Box>

              <Box sx={{ px: 1, py: 1 }}>
                <Typography variant="subtitle2" sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#141413", mb: 1.4 }}>
                  Kixora Club Tiers
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {TIERS.map((t, idx) => {
                    const pct = TIER_PREVIEW_WIDTHS[idx] ?? 88;
                    return (
                      <Box
                        key={t.name}
                        sx={{
                          display: "grid",
                          gridTemplateColumns: "68px 1fr 70px",
                          alignItems: "center",
                          gap: 1.2,
                        }}
                      >
                        <Typography variant="caption" sx={{ fontWeight: 600, color: "#141413" }}>
                          {t.name}
                        </Typography>
                        <Box
                          className="kx-hatched-track"
                          sx={{ height: 7, borderRadius: "9999px", bgcolor: "#F1EFE9", overflow: "hidden" }}
                        >
                          <Box
                            sx={{
                              width: `${pct}%`,
                              height: "100%",
                              borderRadius: "9999px",
                              bgcolor: idx === TIERS.length - 1 ? "#F0522A" : "#141413",
                            }}
                          />
                        </Box>
                        <Typography
                          variant="caption"
                          sx={{ color: "#6F6D66", fontWeight: 600, textAlign: "right", fontVariantNumeric: "tabular-nums" }}
                        >
                          {t.min}+ pts
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
