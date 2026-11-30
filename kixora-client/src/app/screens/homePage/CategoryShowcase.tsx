import { Box, Container, Typography, Grid, Card } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useNavigate } from "react-router-dom";
import { ProductCollection } from "../../../lib/enums/common.enum";
import { HoverTilt3D } from "../../components/motion/HoverTilt3D";

export function CategoryShowcase() {
  const navigate = useNavigate();

  const categories = [
    {
      title: "Sneakers",
      tagline: "Street & Performance",
      collection: ProductCollection.SNEAKERS,
      image: "/img/kixora/sneakers.jpg",
    },
    {
      title: "Running",
      tagline: "Ultra Lightweight Foam",
      collection: ProductCollection.RUNNING,
      image: "/img/kixora/running.jpg",
    },
    {
      title: "Boots",
      tagline: "Tactical & All-Weather",
      collection: ProductCollection.BOOTS,
      image: "/img/kixora/boots.jpg",
    },
    {
      title: "Limited Drop",
      tagline: "Rare Concepts & VIP",
      collection: ProductCollection.LIMITED_DROP,
      image: "/img/kixora/limited.jpg",
    },
  ];

  return (
    <Box sx={{ py: 7, bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", mb: 4, flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography
              variant="caption"
              sx={{
                color: "#6F6D66",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                fontSize: "0.74rem",
              }}
            >
              CURATED COLLECTIONS
            </Typography>
            <Typography
              variant="h3"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 600,
                color: "#141413",
                fontSize: { xs: "1.9rem", md: "2.5rem" },
                letterSpacing: "-0.03em",
                mt: 0.4,
              }}
            >
              Explore Categories
            </Typography>
          </Box>
        </Box>

        <Grid container spacing={2.5}>
          {categories.map((cat, idx) => (
            <Grid key={idx} size={{ xs: 12, sm: 6, md: 3 }}>
              <HoverTilt3D maxTilt={8} lift={1.03} borderRadius="22px">
                <Card
                  onClick={() => navigate(`/products?collection=${cat.collection}`)}
                  sx={{
                    position: "relative",
                    borderRadius: "22px",
                    minHeight: 270,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    p: 2.8,
                    cursor: "pointer",
                    overflow: "hidden",
                    border: "1px solid rgba(20, 20, 19, 0.08)",
                    boxShadow: "0 4px 16px rgba(20, 20, 19, 0.05)",
                    transition: "box-shadow 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
                    "&:hover": {
                      boxShadow: "0 20px 40px rgba(20, 20, 19, 0.18)",
                      "& .cat-bg": {
                        transform: "scale(1.08)",
                      },
                      "& .cat-orb": {
                        bgcolor: "#F0522A",
                        color: "#FFFFFF",
                        transform: "translate(2px, -2px)",
                      },
                    },
                  }}
                >
                {/* Background High-Res Image */}
                <Box
                  className="cat-bg"
                  component="img"
                  src={cat.image}
                  alt={cat.title}
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                    zIndex: 0,
                  }}
                />

                {/* Dark Vignette Overlay for Text Readability */}
                <Box
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    background: "linear-gradient(to top, rgba(20,20,19,0.88) 0%, rgba(20,20,19,0.22) 58%, transparent 100%)",
                    zIndex: 1,
                  }}
                />

                {/* Foreground Content */}
                <Box
                  sx={{
                    position: "relative",
                    zIndex: 2,
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                    gap: 1,
                  }}
                >
                  <Box>
                    <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontWeight: 600, fontSize: "0.75rem" }}>
                      {cat.tagline}
                    </Typography>
                    <Typography
                      variant="h5"
                      sx={{ fontFamily: '"Outfit", sans-serif', fontWeight: 700, color: "#FFFFFF", mt: 0.2 }}
                    >
                      {cat.title}
                    </Typography>
                  </Box>

                  <Box
                    className="cat-orb"
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      bgcolor: "#FFFFFF",
                      color: "#141413",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      transition: "all 0.2s ease",
                    }}
                  >
                    <ArrowForwardIcon sx={{ fontSize: 16 }} />
                  </Box>
                </Box>
                </Card>
              </HoverTilt3D>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
}
