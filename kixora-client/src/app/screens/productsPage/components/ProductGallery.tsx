import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { getImageUrl } from "../../../../lib/config";
import { productImageSrcSet } from "../../../../lib/image";

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [activeImgIndex, setActiveImgIndex] = useState<number>(0);
  const rawPath = images[activeImgIndex];
  const mainImageSrc = rawPath ? getImageUrl(rawPath) : "";
  const isCutout = /\.png($|\?)/i.test(rawPath || "") || /\.png($|\?)/i.test(mainImageSrc);

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column-reverse", sm: "row" }, gap: 2 }}>
      {/* Vertical Thumbnail List */}
      {images.length > 1 && (
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "row", sm: "column" },
            gap: 1.2,
            overflowX: { xs: "auto", sm: "visible" },
          }}
        >
          {images.map((img, idx) => (
            <Box
              key={idx}
              onClick={() => setActiveImgIndex(idx)}
              sx={{
                width: { xs: 64, sm: 76 },
                height: { xs: 64, sm: 76 },
                borderRadius: "16px",
                p: 0.75,
                bgcolor: "#FFFFFF",
                border: idx === activeImgIndex ? "2px solid #141413" : "1px solid rgba(20,20,19,0.08)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s",
                "&:hover": { borderColor: "#141413" },
              }}
            >
              <Box
                component="img"
                src={getImageUrl(img, 480)}
                alt={`Angle ${idx + 1}`}
                onError={(e: any) => {
                  e.target.src = "/img/kixora/sneakers.jpg";
                }}
                sx={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "10px" }}
              />
            </Box>
          ))}
        </Box>
      )}

      {/* Large Featured Image View */}
      <Box
        sx={{
          flexGrow: 1,
          bgcolor: "#FFFFFF",
          borderRadius: "24px",
          border: "1px solid rgba(20, 20, 19, 0.07)",
          p: 1.8,
          display: "flex",
        }}
      >
        <Box
          sx={{
            flexGrow: 1,
            bgcolor: "#ECEAE3",
            borderRadius: "18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: { xs: 280, sm: 420 },
            overflow: "hidden",
            position: "relative",
          }}
        >
          {mainImageSrc ? (
            <Box
              component="img"
              src={mainImageSrc}
              srcSet={productImageSrcSet(rawPath)}
              sizes="(max-width: 900px) 90vw, 600px"
              alt={productName}
              onError={(e: any) => {
                e.target.removeAttribute("srcset");
                e.target.src = "/img/kixora/hero.jpg";
              }}
              sx={{
                width: "100%",
                height: "100%",
                maxHeight: 420,
                objectFit: isCutout ? "contain" : "cover",
                p: isCutout ? 4 : 0,
                filter: isCutout ? "drop-shadow(0 18px 28px rgba(20,20,19,0.18))" : "none",
                transition: "transform 0.4s ease",
                "&:hover": { transform: "scale(1.04)" },
              }}
            />
          ) : (
            <Typography variant="body2" sx={{ color: "#6F6D66" }}>
              No image available
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}

export default ProductGallery;
