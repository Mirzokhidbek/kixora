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
import { retrievePopularPicks } from "./selector";
import { HomeSectionHeader } from "./components/HomeSectionHeader";
import {
  resolveProductImage,
  handleProductImageError,
  productImageSrcSet,
} from "../../../lib/image";
import { discountPercent } from "../../../lib/stock";
import { PriceTag } from "../../components/PriceTag";
import { HoverTilt3D } from "../../components/motion/HoverTilt3D";

interface PopularPicksProps {
  onAdd?: (item: any) => void;
}

export function PopularPicks({ onAdd }: PopularPicksProps) {
  const navigate = useNavigate();
  const popularPicks = useSelector(retrievePopularPicks);
  const { toggleWishlist, isInWishlist } = useWishlist();

  const toggleFavorite = (e: React.MouseEvent, product: any) => {
    e.stopPropagation();
    if (product.isSample) return;
    toggleWishlist(product);
  };

  const samplePicks = [
    {
      name: "Nike Dunk Low",
      discount: "-15%",
      price: 134.0,
      oldPrice: 158.0,
      rating: 4.8,
      reviews: "1.2k",
      colors: ["#1e3a8a", "#141413", "#ffffff"],
      image: "/img/kixora/sneakers.jpg",
    },
    {
      name: "Nike Air Force 1",
      discount: "-20%",
      price: 120.0,
      oldPrice: 150.0,
      rating: 4.7,
      reviews: "980",
      colors: ["#141413", "#ffffff", "#6b7280"],
      image: "/img/kixora/slide2.jpg",
    },
    {
      name: "New Balance 530",
      discount: "-12%",
      price: 110.0,
      oldPrice: 125.0,
      rating: 4.6,
      reviews: "856",
      colors: ["#ffffff", "#9ca3af", "#141413"],
      image: "/img/kixora/hero_light2.jpg",
    },
    {
      name: "Nike Air Max Plus",
      discount: "-18%",
      price: 146.0,
      oldPrice: 178.0,
      rating: 4.9,
      reviews: "1.5k",
      colors: ["#dc2626", "#141413", "#F0522A"],
      image: "/img/kixora/hero_light1.jpg",
    },
  ];

  const rawList = Array.isArray(popularPicks) ? popularPicks : [];
  const displayList =
    rawList.length > 0
      ? rawList.slice(0, 4).map((p) => ({
          ...p,
          rating: p.reviewCount ? p.ratingAvg : undefined,
          reviews: p.reviewCount,
        }))
      : samplePicks.map((sample, idx) => ({
          _id: `sample_${idx}`,
          isSample: true,
          productName: sample.name,
          productPrice: sample.price,
          productImages: [sample.image],
          productCollection: "SNEAKERS",
          productLeftCount: 5,
          discount: sample.discount,
          oldPrice: sample.oldPrice,
          rating: sample.rating,
          reviews: sample.reviews,
          colors: sample.colors,
        }));

  return (
    <Box sx={{ py: { xs: 5, md: 7 }, bgcolor: "#F3F2EE" }}>
      <Container maxWidth="lg">
        <HomeSectionHeader eyebrow="BEST SELLERS" title="Popular Picks" />

        {/* 4-Column Tactile Product Grid */}
        <Grid container spacing={2.5}>
          {displayList.map((product: any, idx: number) => {
            const isFav = isInWishlist(product._id);
            const fallbackImg = samplePicks[idx % 4].image;
            const rawPath = product.productImages?.[0];
            const image = resolveProductImage(rawPath, fallbackImg);
            const isCutout = /\.png($|\?)/i.test(rawPath || "") || /\.png($|\?)/i.test(image);
            const isOutOfStock = !product.isSample && (product.productLeftCount ?? 0) <= 0;

            const rawOld: number | undefined = product.productCompareAtPrice ?? product.oldPrice;
            const oldPrice = rawOld && rawOld > product.productPrice ? rawOld : undefined;
            const discountBadge =
              product.discount ||
              (oldPrice ? `-${discountPercent(product.productPrice, oldPrice)}%` : undefined);
            const colors: string[] = Array.isArray(product.colors)
              ? product.colors
              : Array.isArray(product.productColors)
              ? product.productColors.filter((c: string) => !c.startsWith("#"))
              : [];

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
                        "& .kx-pick-img": { transform: "scale(1.06)" },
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
                    {/* Top Badge */}
                    {discountBadge ? (
                      <Box
                        sx={{
                          position: "absolute",
                          top: 10,
                          left: 10,
                          zIndex: 2,
                          px: 1.1,
                          py: 0.3,
                          borderRadius: "9999px",
                          bgcolor: "#F0522A",
                          color: "#FFFFFF",
                          fontSize: "0.68rem",
                          fontWeight: 700,
                        }}
                      >
                        {discountBadge}
                      </Box>
                    ) : product.rating ? (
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
                          {product.rating}
                        </Typography>
                      </Box>
                    ) : null}

                    {/* Wishlist Heart */}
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
                        bgcolor: "rgba(255,255,255,0.88)",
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

                    <CardMedia
                      className="kx-pick-img"
                      component="img"
                      image={image}
                      srcSet={productImageSrcSet(rawPath)}
                      sizes="(max-width: 600px) 50vw, 280px"
                      alt={product.productName}
                      onError={(e) => handleProductImageError(e, fallbackImg)}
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
                        {colors.length > 0
                          ? `${String(product.productCollection || "Sneakers").replace("_", " ")} · ${colors
                              .slice(0, 2)
                              .join(", ")}`
                          : String(product.productCollection || "Sneakers").replace("_", " ")}
                      </Typography>
                    </Box>

                    {/* Price + Stock + Circular Quick Add */}
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.9, flexWrap: "wrap" }}>
                        <PriceTag price={product.productPrice} compareAtPrice={oldPrice} size="small" />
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
