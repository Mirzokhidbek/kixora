import { Box, Typography } from "@mui/material";
import AirIcon from "@mui/icons-material/Air";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import ElectricBoltOutlinedIcon from "@mui/icons-material/ElectricBoltOutlined";
import { HoverTilt3D } from "../../../components/motion/HoverTilt3D";

export function HeroFeatureBadges() {
  const featureBadges = [
    {
      icon: <ElectricBoltOutlinedIcon sx={{ fontSize: 17, color: "#111827" }} />,
      title: "LIGHTWEIGHT",
      desc: "Less weight, more speed",
    },
    {
      icon: <AirIcon sx={{ fontSize: 17, color: "#111827" }} />,
      title: "BREATHABLE",
      desc: "Keeps your feet cool",
    },
    {
      icon: <ShieldOutlinedIcon sx={{ fontSize: 17, color: "#111827" }} />,
      title: "DURABLE",
      desc: "Built for the long run",
    },
  ];

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: { xs: "row", md: "column" },
        justifyContent: { xs: "space-between", md: "center" },
        gap: { xs: 1.2, md: 1.6 },
      }}
    >
      {featureBadges.map((badge, idx) => (
        <HoverTilt3D key={idx} maxTilt={9} lift={1.04} borderRadius="16px">
          <Box
            className="kx-border-draw"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.3,
              bgcolor: "#FFFFFF",
              border: "1px solid rgba(20, 20, 19, 0.08)",
              borderRadius: "16px",
              p: { xs: 1, md: 1.35 },
              boxShadow: "0 4px 14px rgba(20, 20, 19, 0.04)",
              transition: "box-shadow 0.25s ease",
              "&:hover": {
                boxShadow: "0 12px 28px rgba(20, 20, 19, 0.09)",
              },
            }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                bgcolor: "#F3F2EE",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {badge.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  color: "#141413",
                  fontSize: "0.72rem",
                  letterSpacing: "0.06em",
                  display: "block",
                  lineHeight: 1.2,
                }}
              >
                {badge.title}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: "#6F6D66",
                  fontSize: "0.7rem",
                  lineHeight: 1.25,
                  display: { xs: "none", sm: "block" },
                }}
              >
                {badge.desc}
              </Typography>
            </Box>
          </Box>
        </HoverTilt3D>
      ))}
    </Box>
  );
}

export default HeroFeatureBadges;
