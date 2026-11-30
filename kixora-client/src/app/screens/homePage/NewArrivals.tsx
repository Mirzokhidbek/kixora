import { useSelector } from "react-redux";
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardMedia,
  CardContent,
  IconButton,
  Button,
} from "@mui/material";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import AddIcon from "@mui/icons-material/Add";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { useWishlist } from "../../hooks/useWishlist";
import { useNavigate } from "react-router-dom";
import { retrieveNewArrivals } from "./selector";
import { getImageUrl } from "../../../lib/config";
import { productImageSrcSet } from "../../../lib/image";
import { PriceTag } from "../../components/PriceTag";
import { HoverTilt3D } from "../../components/motion/HoverTilt3D";
import { HomeSectionHeader } from "./components/HomeSectionHeader";

interface NewArrivalsProps {
  onAdd?: (item: any) => void;
}

export function NewArrivals({ onAdd }: NewArrivalsProps) {
  const navigate = useNavigate();
  const newArrivals = useSelector(retrieveNewArrivals);
  const { toggleWishlist, isInWishlist } = useWishlist();

  const toggleFavorite = (e: React.MouseEvent, product: any) => {
    e.stopPropagation();
    if (product.isSample) return;
    toggleWishlist(product);
  };

  const sampleArrivals = [
    {
      name: "Givenchy Luxury Runner",
      collection: "LIMITED_DROP",
      price: 135.0,
      rating: 4.9,
      reviews: "940",
      image: "/img/kixora/hero_light1.jpg",
    },
    {
      name: "Nike Air Jordan 1 Low",
      collection: "CASUAL",
      price: 149.0,
      rating: 4.9,
      reviews: "1.4k",
      image: "/img/kixora/slide1.jpg",
    },
    {
      name: "New Balance 530 Metallic",
      collection: "SNEAKERS",
      price: 130.0,
      rating: 4.8,
      reviews: "820",
      image: "/img/kixora/hero_light2.jpg",
    },
    {
      name: "Nike Dunk Low Retro",
      collection: "BOOTS",
      price: 134.0,
      rating: 4.8,
      reviews: "1.1k",
      image: "/img/kixora/sneakers.jpg",
    },
  ];

  const rawList = Array.isArray(newArrivals) ? newArrivals : [];
  const list: any[] =
    rawList.length > 0
      ? rawList.slice(0, 4)
      : sampleArrivals.map((sample, idx) => ({
          _id: `arrival_${idx}`,
          isSample: true,
          productName: sample.name,
          productPrice: sample.price,
          productImages: [sample.image],
          productCollection: sample.collection,
          productLeftCount: 5,
          ratingAvg: sample.rating,
          reviewCount: sample.reviews,
        }));

  return (
    <Box sx={{ py: { xs: 5, md: 7 }, bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <HomeSectionHeader eyebrow="LATEST DROPS" title="New Arrivals" />

        {/* 4-Column Responsive Grid */}
        <Grid container spacing={2.5}>
          {list.slice(0, 4).map((product) => {
            const isFav = isInWishlist(product._id);
            const rawPath = product.productImages?.[0];
            const image = getImageUrl(rawPath);
            const isCutout = /\.png($|\?)/i.test(rawPath || "") || /\.png($|\?)/i.test(image);
            const isOutOfStock = !product.isSample && (product.productLeftCount ?? 0) <= 0;

            return (
              <Grid key={product._id} size={{ xs: 12, sm: 6, md: 3 }}>
                <HoverTilt3D maxTilt={6.5} lift={1.022} borderRadius="20px">
                  <Card
                    onClick={() => navigate(product.isSample ? "/products" : `/products/${product._id}`)}
                    sx={{
                      bgcolor: "#FFFFFF",
                      borderRadius: "20px",
                      border: "1px solid rgba(20, 20, 19, 0.07)",
                      boxShadow: "0 2px 10px rgba(20, 20, 19, 0.025)",
                      p: 1.4,
                      cursor: "pointer",
                      transition: "box-shadow 0.28s ease, border-color 0.28s ease",
                      display: "flex",
                      flexDirection: "column",
                      height: "100%",
                      position: "relative",
                      opacity: isOutOfStock ? 0.66 : 1,
                      "&:hover": {
                        boxShadow: "0 18px 36px rgba(20, 20, 19, 0.1)",
                        borderColor: "rgba(20, 20, 19, 0.18)",
                        "& .kx-arrival-img": { transform: "scale(1.06)" },
                      },
                    }}
                  >
                  {/* Nested Warm-Stone Product Frame */}
                  <Box
                    className={isOutOfStock ? "kx-hatched-overlay" : undefined}
                    sx={{
                      position: "relative",
                      bgcolor: "#ECEAE3",
                      borderRadius: "14px",
                      aspectRatio: "5 / 4",
                      width: "100%",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {product.reviewCount ? (
                      <Box
                        sx={{
                          position: "absolute",
                          top: 10,
                          left: 10,
                          zIndex: 2,
                          px: 1,
                          py: 0.3,
                          borderRadius: "9999px",
                          bgcolor: "rgba(255,255,255,0.88)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 0.3,
                        }}
                      >
                        <StarRoundedIcon sx={{ fontSize: 13, color: "#F59E0B" }} />
                        <Typography component="span" sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#141413" }}>
                          {Number(product.ratingAvg || 0).toFixed(1)}
                        </Typography>
                      </Box>
                    ) : null}

                    {/* Top Wishlist Button */}
                    <IconButton
                      size="small"
                      aria-label={isFav ? "Remove from wishlist" : "Add to wishlist"}
                      onClick={(e) => toggleFavorite(e, product)}
                      sx={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        zIndex: 2,
                        width: 32,
                        height: 32,
                        bgcolor: "rgba(255, 255, 255, 0.88)",
                        border: "1px solid rgba(20, 20, 19, 0.08)",
                        "&:hover": { bgcolor: "#FFFFFF" },
                      }}
                    >
                      {isFav ? (
                        <FavoriteIcon sx={{ color: "#F0522A", fontSize: 16 }} />
                      ) : (
                        <FavoriteBorderIcon sx={{ color: "#6F6D66", fontSize: 16 }} />
                      )}
                    </IconButton>

                    {image ? (
                      <CardMedia
                        className="kx-arrival-img"
                        component="img"
                        image={image}
                        srcSet={productImageSrcSet(rawPath)}
                        sizes="(max-width: 600px) 50vw, 300px"
                        alt={product.productName}
                        onError={(e: any) => {
                          e.target.removeAttribute("srcset");
                          e.target.src = "/img/kixora/running.jpg";
                        }}
                        sx={{
                          width: isCutout ? "88%" : "100%",
                          height: isCutout ? "88%" : "100%",
                          objectFit: isCutout ? "contain" : "cover",
                          objectPosition: "center",
                          p: isCutout ? 1 : 0,
                          filter: isCutout ? "drop-shadow(0 12px 18px rgba(20,20,19,0.16))" : "none",
                          transition: "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      />
                    ) : (
                      <Typography variant="body2" sx={{ color: "#6F6D66" }}>
                        KIXORA
                      </Typography>
                    )}
                  </Box>

                  {/* Card Content */}
                  <CardContent
                    sx={{
                      px: 0.8,
                      pt: 1.6,
                      pb: "6px !important",
                      flexGrow: 1,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <Box>
                      <Typography
                        variant="subtitle1"
                        sx={{
                          fontFamily: '"Outfit", sans-serif',
                          fontWeight: 700,
                          color: "#141413",
                          lineHeight: 1.3,
                          fontSize: "0.98rem",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {product.productName}
                      </Typography>

                      <Typography
                        variant="caption"
                        sx={{
                          color: "#6F6D66",
                          fontWeight: 500,
                          fontSize: "0.76rem",
                          display: "block",
                          mt: 0.3,
                          mb: 1.6,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {String(product.productCollection || "RUNNING").replace("_", " ")} &middot; New Season
                      </Typography>
                    </Box>

                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.9, flexWrap: "wrap" }}>
                        <PriceTag price={product.productPrice} compareAtPrice={product.productCompareAtPrice} size="small" />
                        <Typography variant="caption" sx={{ color: "#6F6D66", fontWeight: 600, fontSize: "0.72rem" }}>
                          {isOutOfStock ? "Out of stock" : "In stock"}
                        </Typography>
                      </Box>

                      <Button
                        className={isOutOfStock ? undefined : "kx-border-draw kx-border-draw-accent"}
                        aria-label="Add"
                        disabled={isOutOfStock}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (product.isSample) navigate("/products");
                          else onAdd?.(product);
                        }}
                        sx={{
                          width: 36,
                          height: 36,
                          minWidth: 36,
                          p: 0,
                          borderRadius: "50%",
                          bgcolor: isOutOfStock ? "transparent" : "#141413",
                          color: "#FFFFFF",
                          border: isOutOfStock ? "1.5px solid #D5D2CA" : "none",
                          boxShadow: "none",
                          "&:hover": {
                            bgcolor: isOutOfStock ? "transparent" : "#F0522A",
                            transform: isOutOfStock ? "none" : "scale(1.06)",
                          },
                        }}
                      >
                        {!isOutOfStock && <AddIcon sx={{ fontSize: 18 }} />}
                      </Button>
                    </Box>
                  </CardContent>
                  </Card>
                </HoverTilt3D>
              </Grid>
            );
          })}
        </Grid>
      </Container>
    </Box>
  );
}
