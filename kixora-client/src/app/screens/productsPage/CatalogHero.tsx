import { Box, Typography } from "@mui/material";
import NorthEastIcon from "@mui/icons-material/NorthEast";
import type { Product } from "../../../lib/types/product";
import { handleProductImageError, resolveProductImage } from "../../../lib/image";

interface CatalogHeroProps {
  title: string;
  subtitle: string;
  activeCollectionLabel: string;
  spotlightProduct: Product | null;
  onResetCollection: () => void;
  onOpenSpotlight: (productId: string) => void;
}

/** Editorial category header and featured spotlight card above the catalog grid. */
export function CatalogHero({
  title,
  subtitle,
  activeCollectionLabel,
  spotlightProduct,
  onResetCollection,
  onOpenSpotlight,
}: CatalogHeroProps) {
  return (
    <Box
      sx={{
        mb: { xs: 3.5, md: 5 },
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1.05fr 1.15fr" },
        alignItems: "center",
        gap: { xs: 3, md: 4 },
      }}
    >
      <Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.2 }}>
          <Typography
            component="button"
            type="button"
            onClick={onResetCollection}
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
            Shop
          </Typography>
          <Typography component="span" sx={{ color: "#96938A", fontSize: "0.82rem" }}>
            /
          </Typography>
          <Typography component="span" sx={{ color: "#141413", fontWeight: 600, fontSize: "0.82rem" }}>
            {activeCollectionLabel}
          </Typography>
        </Box>

        <Typography
          variant="h1"
          sx={{
            fontFamily: '"Outfit", sans-serif',
            fontWeight: 600,
            color: "#141413",
            fontSize: { xs: "2.35rem", sm: "3rem", md: "3.7rem" },
            letterSpacing: "-0.04em",
            lineHeight: 1.02,
            mb: 1.6,
          }}
        >
          {title}
        </Typography>

        <Typography
          variant="body1"
          sx={{
            color: "#6F6D66",
            fontSize: { xs: "0.92rem", md: "1rem" },
            lineHeight: 1.55,
            maxWidth: 420,
          }}
        >
          {subtitle}
        </Typography>
      </Box>

      <Box
        sx={{
          position: "relative",
          minHeight: { xs: 170, sm: 220, md: 230 },
          display: { xs: "none", sm: "flex" },
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box
          sx={{
            position: "relative",
            width: { sm: "56%", md: "58%" },
            height: 220,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box
            component="img"
            src="/img/kixora/hero_shoe4.png"
            alt="Kixora Heritage Silhouette"
            sx={{
              position: "absolute",
              left: -10,
              top: 6,
              width: 170,
              height: "auto",
              objectFit: "contain",
              transform: "rotate(-12deg)",
              filter: "drop-shadow(0 16px 22px rgba(20,20,19,0.16))",
              pointerEvents: "none",
            }}
          />
          <Box
            component="img"
            src="/img/kixora/hero_shoe2.png"
            alt="Kixora Street Low"
            sx={{
              position: "absolute",
              right: 10,
              top: 0,
              width: 205,
              height: "auto",
              objectFit: "contain",
              transform: "rotate(6deg)",
              filter: "drop-shadow(0 18px 26px rgba(20,20,19,0.18))",
              pointerEvents: "none",
            }}
          />
          <Box
            component="img"
            src="/img/kixora/hero_shoe1.png"
            alt="Kixora Carbon Tempo"
            sx={{
              position: "relative",
              zIndex: 2,
              mt: 8,
              width: 230,
              height: "auto",
              objectFit: "contain",
              filter: "drop-shadow(0 20px 26px rgba(20,20,19,0.22))",
              pointerEvents: "none",
            }}
          />
        </Box>

        {spotlightProduct && (
          <Box
            onClick={() => onOpenSpotlight(spotlightProduct._id)}
            sx={{
              bgcolor: "#FFFFFF",
              borderRadius: "20px",
              border: "1px solid rgba(20, 20, 19, 0.08)",
              boxShadow: "0 14px 36px rgba(20, 20, 19, 0.09)",
              p: 1.4,
              pr: 1.6,
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              cursor: "pointer",
              width: { sm: 295, md: 315 },
              flexShrink: 0,
              zIndex: 3,
              transition: "transform 0.22s ease, box-shadow 0.22s ease",
              "&:hover": {
                transform: "translateY(-3px)",
                boxShadow: "0 18px 42px rgba(20, 20, 19, 0.13)",
              },
            }}
          >
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: "12px",
                bgcolor: "#ECEAE3",
                overflow: "hidden",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Box
                component="img"
                src={resolveProductImage(spotlightProduct.productImages?.[0])}
                alt={spotlightProduct.productName}
                onError={handleProductImageError}
                sx={{
                  width: "100%",
                  height: "100%",
                  objectFit: /\.png($|\?)/i.test(spotlightProduct.productImages?.[0] || "")
                    ? "contain"
                    : "cover",
                  p: /\.png($|\?)/i.test(spotlightProduct.productImages?.[0] || "") ? 0.6 : 0,
                }}
              />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontFamily: '"Outfit", sans-serif',
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  color: "#141413",
                  lineHeight: 1.25,
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {spotlightProduct.productName}
              </Typography>
              <Typography variant="caption" sx={{ color: "#6F6D66", display: "block", fontSize: "0.72rem" }}>
                Featured Drop
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: "#141413", fontWeight: 700, fontSize: "0.8rem", display: "block", mt: 0.2 }}
              >
                ${Number(spotlightProduct.productPrice).toFixed(2)}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                bgcolor: "#F0522A",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow: "0 4px 14px rgba(240, 82, 42, 0.35)",
              }}
            >
              <NorthEastIcon sx={{ fontSize: 16 }} />
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
