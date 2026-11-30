import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Container,
  Typography,
  Box,
  Grid,
  Button,
  Breadcrumbs,
  Link,
  Tabs,
  Tab,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import { productService } from "../../services/ProductService";
import { setChosenProduct } from "./slice";
import { retrieveChosenProduct } from "./selector";
import { useWishlist } from "../../hooks/useWishlist";
import { ProductReviews } from "./ProductReviews";
import type { ReviewSummary } from "../../../lib/types/review";
import { ProductGallery } from "./components/ProductGallery";
import { ProductInfo } from "./components/ProductInfo";

interface ChosenProductProps {
  onAdd?: (product: any, quantity?: number, size?: number, color?: string) => void;
}

export function ChosenProduct({ onAdd }: ChosenProductProps) {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const product = useSelector(retrieveChosenProduct);
  const { toggleWishlist, isInWishlist } = useWishlist();

  const [activeTab, setActiveTab] = useState<number>(0);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>(null);
  const handleSummaryChange = useCallback((s: ReviewSummary) => setReviewSummary(s), []);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    productService
      .getProduct(productId)
      .then((data) => {
        if (cancelled) return;
        dispatch(setChosenProduct(data));
        setReviewSummary(null);
      })
      .catch((err) => {
        if (!cancelled) console.log("Error loading chosen product:", err);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, dispatch]);

  if (!product) {
    return (
      <Box sx={{ py: 12, minHeight: "70vh", display: "flex", alignItems: "center", bgcolor: "#F3F2EE" }}>
        <Container maxWidth="sm" sx={{ textAlign: "center" }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: "#141413" }}>
            Loading Footwear Details...
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate("/products")}
            sx={{ bgcolor: "#141413", color: "#FFFFFF", fontWeight: 700, borderRadius: "9999px" }}
          >
            Back to Catalog
          </Button>
        </Container>
      </Box>
    );
  }

  const specRows: [string, string][] = (
    [
      ["Collection", product.productCollection ? String(product.productCollection).replace("_", " ") : ""],
      ["Available Sizes (EU)", product.productSizes?.length ? product.productSizes.join(", ") : ""],
      ["Colors", product.productColors?.length ? product.productColors.join(", ") : ""],
      ["Upper Material", product.productMaterial || ""],
      ["Midsole", product.productMidsole || ""],
      ["Outsole", product.productOutsole || ""],
      ["Weight", product.productWeight || ""],
    ] as [string, string][]
  ).filter(([, value]) => value);

  const ratingAvg = reviewSummary?.ratingAvg ?? product.ratingAvg ?? 0;
  const reviewCount = reviewSummary?.reviewCount ?? product.reviewCount ?? 0;
  const images = product.productImages && product.productImages.length > 0 ? product.productImages : [];

  return (
    <Box sx={{ py: { xs: 3.5, md: 5 }, bgcolor: "#F3F2EE", minHeight: "85vh" }}>
      <Container maxWidth="lg">
        {/* Breadcrumb Navigation */}
        <Box sx={{ mb: 3.5, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1.5 }}>
          <Breadcrumbs separator="/" aria-label="breadcrumb">
            <Link
              onClick={() => navigate("/")}
              sx={{ cursor: "pointer", color: "#6F6D66", fontWeight: 600, fontSize: "0.84rem" }}
              underline="hover"
            >
              Home
            </Link>
            <Link
              onClick={() => navigate("/products")}
              sx={{ cursor: "pointer", color: "#6F6D66", fontWeight: 600, fontSize: "0.84rem" }}
              underline="hover"
            >
              Footwear
            </Link>
            <Typography sx={{ color: "#141413", fontWeight: 700, fontSize: "0.84rem" }}>
              {product.productName}
            </Typography>
          </Breadcrumbs>

          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}
            onClick={() => navigate("/products")}
            sx={{
              bgcolor: "#FFFFFF",
              borderColor: "rgba(20,20,19,0.1)",
              color: "#141413",
              fontWeight: 700,
              textTransform: "none",
              fontSize: "0.82rem",
              borderRadius: "9999px",
              px: 2,
              py: 0.6,
            }}
          >
            Back to Catalog
          </Button>
        </Box>

        {/* Main Product Layout */}
        <Grid container spacing={{ xs: 3.5, md: 5 }}>
          {/* Left Column: Multi-Angle Gallery */}
          <Grid size={{ xs: 12, md: 7 }}>
            <ProductGallery images={images} productName={product.productName} />
          </Grid>

          {/* Right Column: Product Details & Buying Actions */}
          <Grid size={{ xs: 12, md: 5 }}>
            <ProductInfo
              key={product._id}
              product={product}
              ratingAvg={ratingAvg}
              reviewCount={reviewCount}
              isFav={isInWishlist(product._id)}
              onToggleWishlist={() => toggleWishlist(product)}
              onSelectReviewsTab={() => setActiveTab(3)}
              onAdd={onAdd}
            />
          </Grid>
        </Grid>

        {/* Tabs: Description / Specifications / Care / Reviews */}
        <Box
          sx={{
            mt: 6,
            p: { xs: 3, md: 4 },
            bgcolor: "#FFFFFF",
            borderRadius: "24px",
            border: "1px solid rgba(20,20,19,0.07)",
          }}
        >
          <Tabs
            value={activeTab}
            onChange={(_, val) => setActiveTab(val)}
            sx={{
              mb: 3,
              "& .MuiTab-root": {
                fontWeight: 800,
                fontSize: "0.95rem",
                textTransform: "none",
                color: "#6b7280",
                "&.Mui-selected": { color: "#000000" },
              },
              "& .MuiTabs-indicator": { bgcolor: "#000000", height: 2 },
            }}
          >
            <Tab label="Description" />
            <Tab label="Specifications" />
            <Tab label="Fit & Care" />
            <Tab label={reviewCount ? `Reviews (${reviewCount})` : "Reviews"} />
          </Tabs>

          {activeTab === 0 && (
            <Typography variant="body1" sx={{ color: "#4b5563", lineHeight: 1.8, maxWidth: 800 }}>
              {product.productDesc || "No description has been added for this product yet."}
            </Typography>
          )}

          {activeTab === 1 && (
            <Box sx={{ maxWidth: 600, display: "flex", flexDirection: "column", gap: 1.5 }}>
              {specRows.map(([label, value], idx) => (
                <Box
                  key={label}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    py: 0.8,
                    borderBottom: idx < specRows.length - 1 ? "1px solid #f3f4f6" : "none",
                  }}
                >
                  <Typography variant="body2" sx={{ color: "#6b7280" }}>{label}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, textAlign: "right" }}>{value}</Typography>
                </Box>
              ))}
            </Box>
          )}

          {activeTab === 2 && (
            <Typography variant="body1" sx={{ color: "#4b5563", lineHeight: 1.8, maxWidth: 800 }}>
              Fits true to size. If you are between sizes or prefer a roomier fit, we recommend ordering one half size up. Clean with a soft brush and lukewarm water. Avoid machine washing and high heat drying.
            </Typography>
          )}

          {activeTab === 3 && (
            <ProductReviews key={product._id} productId={product._id} onSummaryChange={handleSummaryChange} />
          )}
        </Box>
      </Container>
    </Box>
  );
}

export default ChosenProduct;
