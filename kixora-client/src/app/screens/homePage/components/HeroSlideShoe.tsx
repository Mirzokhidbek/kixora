import { Box } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { HoverTilt3D } from "../../../components/motion/HoverTilt3D";

export interface HeroSlide {
  tag: string;
  title: string;
  desc: string;
  image: string;
}

interface HeroSlideShoeProps {
  slides: HeroSlide[];
  activeSlide: number;
}

export function HeroSlideShoe({ slides, activeSlide }: HeroSlideShoeProps) {
  const navigate = useNavigate();

  return (
    <HoverTilt3D maxTilt={11} lift={1.03} glare={false} borderRadius="24px">
      <Box
        sx={{
          position: "relative",
          width: "100%",
          height: { xs: 220, sm: 280, md: 340 },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {slides.map((slide, idx) => (
          <Box
            key={idx}
            component="img"
            src={slide.image}
            alt={slide.title}
            onError={(e: any) => {
              e.target.src = "/img/kixora/hero_shoe1.png";
            }}
            sx={{
              position: "absolute",
              maxWidth: "100%",
              maxHeight: "100%",
              width: "auto",
              height: "auto",
              objectFit: "contain",
              opacity: idx === activeSlide ? 1 : 0,
              transform:
                idx === activeSlide
                  ? "scale(1.06) translateY(-4px)"
                  : "scale(0.96) translateY(4px)",
              transition:
                "opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1), transform 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
              willChange: "opacity, transform",
              filter: "drop-shadow(0 22px 28px rgba(0, 0, 0, 0.2))",
              pointerEvents: idx === activeSlide ? "auto" : "none",
              cursor: "pointer",
              "&:hover": { transform: "scale(1.1) translateY(-8px)" },
            }}
            onClick={() => navigate("/products")}
          />
        ))}
      </Box>
    </HoverTilt3D>
  );
}

export default HeroSlideShoe;
