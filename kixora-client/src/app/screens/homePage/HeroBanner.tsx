import { useState, useEffect } from "react";
import { Box, Container, Typography, Button, Grid, IconButton, Chip } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { queuePrompt } from "../../../features/ai-assistant";
import { HeroFeatureBadges } from "./components/HeroFeatureBadges";
import { HeroSlideShoe, HeroSlide } from "./components/HeroSlideShoe";

const HERO_SLIDES: HeroSlide[] = [
  {
    tag: "ATHLETIC INNOVATION",
    title: "Nike Air ZoomX",
    desc: "Ultra lightweight running shoes designed for marathon endurance and explosive energy return.",
    image: "/img/kixora/hero_shoe1.png",
  },
  {
    tag: "STREETWEAR LUXURY",
    title: "Street Low Classic",
    desc: "Clean minimalist silhouettes crafted from premium calfskin leather and cushioned gum sole.",
    image: "/img/kixora/hero_shoe2.png",
  },
  {
    tag: "FLAGSHIP PERFORMANCE",
    title: "Air Jordan 1 Low Mocha",
    desc: "Timeless heritage silhouette engineered with encapsulated Air cushioning and premium leather.",
    image: "/img/kixora/hero_shoe4.png",
  },
];

interface HeroBannerProps {
  onAdd?: (item: any) => void;
}

export function HeroBanner({ onAdd: _onAdd }: HeroBannerProps) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [activeSlide, setActiveSlide] = useState(0);
  const [heroQuery, setHeroQuery] = useState("");
  const [promptActive, setPromptActive] = useState(false);

  // Preload all transparent slide assets
  useEffect(() => {
    HERO_SLIDES.forEach((slide) => {
      const img = new Image();
      img.src = slide.image;
    });
  }, []);

  // Auto-play carousel every 4.5 seconds (pauses while user interacts with AI prompt)
  useEffect(() => {
    if (promptActive || heroQuery.trim()) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [promptActive, heroQuery]);

  const currentSlide = HERO_SLIDES[activeSlide];

  const handleHeroAsk = (customPrompt?: string) => {
    const query = (customPrompt ?? heroQuery).trim() || `Tell me about ${currentSlide.title} or bestsellers under $150`;
    dispatch(queuePrompt(query));
    if (!customPrompt) setHeroQuery("");
  };

  const handleNext = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handlePrev = () => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  return (
    <Box sx={{ py: { xs: 2.5, md: 4 }, bgcolor: "#F3F2EE", position: "relative" }}>
      <Container maxWidth="lg">
        {/* Main Editorial Warm-Stone Hero Container */}
        <Box
          sx={{
            bgcolor: "#FFFFFF",
            borderRadius: { xs: "22px", md: "28px" },
            p: { xs: 3, sm: 4.5, md: 5.5 },
            pb: { xs: 6.5, md: 7 },
            position: "relative",
            overflow: "hidden",
            minHeight: { xs: 460, md: 490 },
            display: "flex",
            alignItems: "center",
            border: "1px solid rgba(20, 20, 19, 0.07)",
            boxShadow: "0 12px 36px rgba(20, 20, 19, 0.04)",
            backgroundImage:
              "radial-gradient(circle at 64% 48%, #ECEAE3 0%, rgba(236, 234, 227, 0.55) 42%, #FFFFFF 76%)",
          }}
        >
          {/* Subtle Faded Brand Watermark */}
          <Typography
            sx={{
              position: "absolute",
              top: "48%",
              left: "54%",
              transform: "translate(-50%, -50%)",
              fontSize: { xs: "20vw", md: "11vw" },
              fontWeight: 800,
              fontFamily: '"Outfit", sans-serif',
              color: "rgba(20, 20, 19, 0.03)",
              letterSpacing: "-0.04em",
              userSelect: "none",
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            KIXORA
          </Typography>

          <Grid
            container
            spacing={{ xs: 3, md: 2 }}
            sx={{ alignItems: "center", position: "relative", zIndex: 1, width: "100%" }}
          >
            {/* Left Column: Headline & Action */}
            <Grid size={{ xs: 12, md: 4.5 }}>
              <Box sx={{ maxWidth: 400 }}>
                {/* Pill Tag */}
                <Box
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.8,
                    px: 1.5,
                    py: 0.45,
                    borderRadius: "9999px",
                    bgcolor: "#F3F2EE",
                    border: "1px solid rgba(20, 20, 19, 0.08)",
                    mb: 2,
                  }}
                >
                  <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#F0522A" }} />
                  <Typography
                    variant="caption"
                    sx={{
                      color: "#141413",
                      fontWeight: 700,
                      letterSpacing: "0.09em",
                      fontSize: "0.69rem",
                      textTransform: "uppercase",
                    }}
                  >
                    {currentSlide.tag}
                  </Typography>
                </Box>

                {/* Main Headline */}
                <Typography
                  variant="h1"
                  sx={{
                    fontFamily: '"Outfit", sans-serif',
                    fontSize: { xs: "2.35rem", sm: "2.95rem", md: "3.4rem" },
                    fontWeight: 600,
                    lineHeight: 1.04,
                    letterSpacing: "-0.04em",
                    color: "#141413",
                    mb: 1.8,
                  }}
                >
                  {currentSlide.title}
                </Typography>

                {/* Description */}
                <Typography
                  variant="body1"
                  sx={{
                    color: "#6F6D66",
                    fontSize: { xs: "0.92rem", md: "0.98rem" },
                    lineHeight: 1.58,
                    fontWeight: 400,
                    mb: 3,
                  }}
                >
                  {currentSlide.desc}
                </Typography>

                {/* Streamlined Single CTA + Interactive AI Concierge Bar */}
                <Box
                  onMouseEnter={() => setPromptActive(true)}
                  onMouseLeave={() => setPromptActive(false)}
                  sx={{ display: "flex", flexDirection: "column", gap: 1.5, alignItems: "flex-start" }}
                >
                  <Button
                    className="kx-border-draw kx-border-draw-accent"
                    variant="contained"
                    onClick={() => navigate("/products")}
                    endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
                    sx={{
                      bgcolor: "#141413",
                      color: "#FFFFFF",
                      borderRadius: "9999px",
                      px: { xs: 2.8, sm: 3.4 },
                      py: 1.25,
                      fontWeight: 700,
                      fontSize: "0.88rem",
                      textTransform: "none",
                      boxShadow: "0 4px 14px rgba(20,20,19,0.14)",
                      "&:hover": {
                        bgcolor: "#F0522A",
                        transform: "translateY(-2px)",
                        boxShadow: "0 8px 22px rgba(240, 82, 42, 0.25)",
                      },
                      transition: "all 0.22s ease",
                    }}
                  >
                    Shop Collection
                  </Button>

                  {/* Interactive Type-to-Ask AI Pill */}
                  <Box sx={{ width: "100%", maxWidth: 385 }}>
                    <Box
                      component="form"
                      onSubmit={(e: React.FormEvent) => {
                        e.preventDefault();
                        handleHeroAsk();
                      }}
                      sx={{
                        p: "5px 5px 5px 14px",
                        borderRadius: "9999px",
                        bgcolor: promptActive || heroQuery ? "#FFFFFF" : "#F3F2EE",
                        border:
                          promptActive || heroQuery
                            ? "1.5px solid #141413"
                            : "1px solid rgba(20, 20, 19, 0.09)",
                        boxShadow:
                          promptActive || heroQuery ? "0 8px 24px rgba(20, 20, 19, 0.07)" : "none",
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        width: "100%",
                        transition: "all 0.22s ease",
                      }}
                    >
                      <AutoAwesomeIcon sx={{ color: "#F0522A", fontSize: 16, flexShrink: 0 }} />
                      <Box
                        component="input"
                        type="text"
                        aria-label="Ask Kixora AI for fit, drops, or price"
                        placeholder="Ask Kixora AI about fit, drops, or price..."
                        value={heroQuery}
                        onFocus={() => setPromptActive(true)}
                        onBlur={() => setPromptActive(false)}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setHeroQuery(e.target.value)}
                        maxLength={300}
                        sx={{
                          border: "none",
                          outline: "none",
                          background: "transparent",
                          fontFamily: "inherit",
                          fontSize: "0.8rem",
                          fontWeight: 500,
                          color: "#141413",
                          width: "100%",
                          minWidth: 0,
                          "&::placeholder": {
                            color: "#78756E",
                            opacity: 1,
                          },
                        }}
                      />
                      <Button
                        className="kx-border-draw kx-border-draw-accent"
                        type="submit"
                        variant="contained"
                        size="small"
                        endIcon={<ArrowForwardIcon sx={{ fontSize: "12px !important" }} />}
                        sx={{
                          bgcolor: "#141413",
                          color: "#FFFFFF",
                          borderRadius: "9999px",
                          px: 1.75,
                          py: 0.65,
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          textTransform: "none",
                          boxShadow: "none",
                          flexShrink: 0,
                          whiteSpace: "nowrap",
                          "&:hover": { bgcolor: "#F0522A", boxShadow: "none" },
                        }}
                      >
                        Ask AI
                      </Button>
                    </Box>

                    {/* Interactive Contextual Prompt Suggestions Revealed on Focus / Hover */}
                    <Box
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.65,
                        overflow: "hidden",
                        maxHeight: promptActive || heroQuery ? 76 : 0,
                        opacity: promptActive || heroQuery ? 1 : 0,
                        mt: promptActive || heroQuery ? 1 : 0,
                        transition: "all 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      {[
                        { label: `About ${currentSlide.title}`, prompt: `Tell me about ${currentSlide.title}` },
                        { label: "Best under $150", prompt: "Recommend best sneakers under $150" },
                        { label: "Size & shipping", prompt: "What EU sizes and shipping policy do you offer?" },
                      ].map((chip) => (
                        <Chip
                          key={chip.label}
                          label={chip.label}
                          size="small"
                          clickable
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleHeroAsk(chip.prompt);
                          }}
                          sx={{
                            height: 26,
                            fontSize: "0.72rem",
                            fontWeight: 600,
                            bgcolor: "#FFFFFF",
                            color: "#141413",
                            border: "1px solid rgba(20, 20, 19, 0.11)",
                            borderRadius: "9999px",
                            "&:hover": {
                              bgcolor: "#141413",
                              color: "#FFFFFF",
                              borderColor: "#141413",
                            },
                          }}
                        />
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Grid>

            {/* Center Column: Transparent 3D Floating Shoe */}
            <Grid size={{ xs: 12, md: 4.8 }}>
              <HeroSlideShoe slides={HERO_SLIDES} activeSlide={activeSlide} />
            </Grid>

            {/* Right Column: Triple Feature Badges */}
            <Grid size={{ xs: 12, md: 2.7 }}>
              <HeroFeatureBadges />
            </Grid>
          </Grid>

          {/* Bottom Left Controls: Dots + Arrows */}
          <Box
            sx={{
              position: "absolute",
              bottom: { xs: 14, md: 18 },
              left: { xs: 18, md: 36 },
              display: "flex",
              alignItems: "center",
              gap: 2,
              zIndex: 2,
            }}
          >
            {/* Dots */}
            <Box sx={{ display: "flex", gap: 0.8 }}>
              {HERO_SLIDES.map((_, idx) => (
                <Box
                  key={idx}
                  onClick={() => setActiveSlide(idx)}
                  sx={{
                    width: idx === activeSlide ? 24 : 7,
                    height: 7,
                    borderRadius: "9999px",
                    bgcolor: idx === activeSlide ? "#141413" : "#D6D3CB",
                    cursor: "pointer",
                    transition: "all 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
                    "&:hover": { bgcolor: idx === activeSlide ? "#141413" : "#96938A" },
                  }}
                />
              ))}
            </Box>

            {/* Micro Arrow Navigation */}
            <Box sx={{ display: "flex", gap: 0.6 }}>
              <IconButton
                className="kx-border-draw"
                size="small"
                aria-label="Previous slide"
                onClick={handlePrev}
                sx={{
                  color: "#141413",
                  border: "1px solid rgba(20, 20, 19, 0.12)",
                  bgcolor: "#FFFFFF",
                  p: 0.6,
                  "&:hover": { bgcolor: "#F3F2EE" },
                }}
              >
                <ArrowBackIosNewIcon sx={{ fontSize: 10 }} />
              </IconButton>
              <IconButton
                className="kx-border-draw"
                size="small"
                aria-label="Next slide"
                onClick={handleNext}
                sx={{
                  color: "#141413",
                  border: "1px solid rgba(20, 20, 19, 0.12)",
                  bgcolor: "#FFFFFF",
                  p: 0.6,
                  "&:hover": { bgcolor: "#F3F2EE" },
                }}
              >
                <ArrowForwardIosIcon sx={{ fontSize: 10 }} />
              </IconButton>
            </Box>
          </Box>

          {/* Bottom Right Slide Numbering */}
          <Box
            sx={{
              position: "absolute",
              bottom: { xs: 14, md: 18 },
              right: { xs: 18, md: 36 },
              zIndex: 2,
            }}
          >
            <Typography
              variant="caption"
              sx={{ color: "#6F6D66", fontWeight: 700, letterSpacing: 1.5, fontSize: "0.78rem" }}
            >
              0{activeSlide + 1} / 0{HERO_SLIDES.length}
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

export default HeroBanner;
