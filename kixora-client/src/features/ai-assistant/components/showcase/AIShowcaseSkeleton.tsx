import { useSelector } from "react-redux";
import { Box, Card, CardContent, Container, Grid, Skeleton, Typography } from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import type { RootState } from "../../../../app/store";

export function AIShowcaseSkeleton() {
  const isOpen = useSelector((state: RootState) => state.aiAssistant.isOpen);

  return (
    <Box
      id="ai-showcase-section"
      sx={{
        py: { xs: 4.5, md: 6.5 },
        pr: isOpen ? { md: "426px", lg: "440px" } : 0,
        transition: "padding-right 0.25s ease",
        scrollMarginTop: { xs: "72px", md: "88px" },
        bgcolor: "#F3F2EE",
        borderBottom: "1px solid rgba(20, 20, 19, 0.08)",
      }}
    >
      <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3 } }}>
        <Box sx={{ mb: 3.5 }}>
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              px: 1.4,
              py: 0.4,
              borderRadius: "9999px",
              bgcolor: "#FFFFFF",
              border: "1px solid rgba(20, 20, 19, 0.08)",
              mb: 1.2,
            }}
          >
            <AutoAwesomeIcon sx={{ color: "#F0522A", fontSize: 15 }} />
            <Typography
              variant="caption"
              sx={{
                color: "#141413",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                fontSize: "0.7rem",
              }}
            >
              AI RECOMMENDATIONS
            </Typography>
          </Box>
          <Skeleton variant="text" width={290} height={42} sx={{ borderRadius: 1.5, bgcolor: "#E6E3DC" }} />
          <Skeleton variant="text" width={170} height={22} sx={{ mt: 0.5, borderRadius: 1.5, bgcolor: "#E6E3DC" }} />
        </Box>

        <Grid container spacing={2.5}>
          {[1, 2, 3, 4].map((idx) => (
            <Grid
              key={idx}
              size={
                isOpen
                  ? { xs: 12, sm: 6, md: 6, lg: 4 }
                  : { xs: 12, sm: 6, md: 3 }
              }
            >
              <Card
                elevation={0}
                sx={{
                  bgcolor: "#FFFFFF",
                  borderRadius: "20px",
                  border: "1px solid rgba(20, 20, 19, 0.08)",
                  p: 1.4,
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  overflow: "hidden",
                }}
              >
                <Skeleton
                  variant="rounded"
                  height={200}
                  animation="wave"
                  sx={{ borderRadius: "14px", bgcolor: "#ECEAE3" }}
                />
                <CardContent sx={{ px: 0.8, pt: 1.6, pb: 0.8, flexGrow: 1, display: "flex", flexDirection: "column" }}>
                  <Skeleton variant="text" width="42%" height={18} sx={{ mb: 0.5, bgcolor: "#EFECE6" }} />
                  <Skeleton variant="text" width="88%" height={24} sx={{ bgcolor: "#EFECE6" }} />
                  <Skeleton variant="text" width="35%" height={26} sx={{ mt: 1.4, bgcolor: "#EFECE6" }} />
                  <Skeleton
                    variant="rounded"
                    height={38}
                    animation="wave"
                    sx={{ mt: 1.8, borderRadius: "9999px", bgcolor: "#ECEAE3" }}
                  />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
}

export default AIShowcaseSkeleton;
