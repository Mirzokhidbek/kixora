/**
 * ============================================================================
 * ValuePropsBar.tsx - Clean Trust & Benefits Bar (Matching Mockup)
 * ============================================================================
 * 4-column horizontal features row: Free Shipping, Secure Payments, Easy Returns, 24/7 Support.
 */

import { Box, Container, Grid, Typography } from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import GppGoodOutlinedIcon from "@mui/icons-material/GppGoodOutlined";
import CachedOutlinedIcon from "@mui/icons-material/CachedOutlined";
import HeadsetMicOutlinedIcon from "@mui/icons-material/HeadsetMicOutlined";
import { STORE_INFO } from "../../../lib/storeInfo";
import { HoverTilt3D } from "../../components/motion/HoverTilt3D";

export function ValuePropsBar() {
  const perks = [
    {
      icon: <LocalShippingOutlinedIcon sx={{ fontSize: 24, color: "#111827" }} />,
      title: "Free Shipping",
      desc: `On orders over $${STORE_INFO.freeDeliveryFrom}`,
    },
    {
      icon: <GppGoodOutlinedIcon sx={{ fontSize: 24, color: "#111827" }} />,
      title: "Easy Payment",
      desc: STORE_INFO.paymentNote,
    },
    {
      icon: <CachedOutlinedIcon sx={{ fontSize: 24, color: "#111827" }} />,
      title: "Easy Returns",
      desc: `${STORE_INFO.returnDays} days return policy`,
    },
    {
      icon: <HeadsetMicOutlinedIcon sx={{ fontSize: 24, color: "#111827" }} />,
      title: "Customer Support",
      desc: STORE_INFO.supportNote,
    },
  ];

  return (
    <Box sx={{ py: { xs: 3, md: 4 }, bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <HoverTilt3D maxTilt={2.8} lift={1.008} borderRadius="22px">
          <Box
            sx={{
              bgcolor: "#FFFFFF",
              borderRadius: "22px",
              border: "1px solid rgba(20, 20, 19, 0.07)",
              p: { xs: 2.5, md: 3 },
              boxShadow: "0 4px 18px rgba(20, 20, 19, 0.035)",
            }}
          >
            <Grid container spacing={2.5} sx={{ alignItems: "center" }}>
              {perks.map((perk, idx) => (
                <Grid
                  key={idx}
                  size={{ xs: 6, md: 3 }}
                  sx={{
                    borderRight: { md: idx < 3 ? "1px solid rgba(20, 20, 19, 0.08)" : "none" },
                    px: { md: 2 },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.6,
                      py: 0.5,
                      borderRadius: "14px",
                      transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
                      "&:hover": {
                        transform: "translateY(-2px)",
                        "& .perk-icon-orb": {
                          bgcolor: "#141413",
                          color: "#FFFFFF",
                          transform: "rotate(-6deg) scale(1.06)",
                          "& svg": { color: "#FFFFFF" },
                        },
                      },
                    }}
                  >
                    <Box
                      className="perk-icon-orb"
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        bgcolor: "#F3F2EE",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        transition: "all 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      {perk.icon}
                    </Box>
                    <Box>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: 700,
                          color: "#141413",
                          fontSize: "0.88rem",
                          lineHeight: 1.25,
                          mb: 0.2,
                        }}
                      >
                        {perk.title}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: "#6F6D66",
                          fontSize: "0.76rem",
                          display: "block",
                          lineHeight: 1.25,
                        }}
                      >
                        {perk.desc}
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>
        </HoverTilt3D>
      </Container>
    </Box>
  );
}
