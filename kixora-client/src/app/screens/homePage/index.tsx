import { useMemo, useCallback, useEffect } from "react";
import { Box } from "@mui/material";
import { useDispatch } from "react-redux";
import type { Dispatch } from "@reduxjs/toolkit";

import { HeroBanner } from "./HeroBanner";
import { AIShowcase } from "../../../features/ai-assistant";
import { PopularPicks } from "./PopularPicks";
import { ValuePropsBar } from "./ValuePropsBar";
import { CategoryShowcase } from "./CategoryShowcase";
import { NewArrivals } from "./NewArrivals";
import { BrandVideo } from "./BrandVideo";
import { NewArrivalsBanner } from "./NewArrivalsBanner";
import { ScrollDepthSection } from "../../components/motion/ScrollDepthSection";

import ProductService from "../../services/ProductService";
import { useCatalogFreshness } from "../../hooks/useCatalogFreshness";
import { setPopularPicks, setNewArrivals } from "./slice";

interface HomePageProps {
  onAdd?: (item: any) => void;
}

const actionDispatch = (dispatch: Dispatch) => ({
  setPopularPicks: (data: any) => dispatch(setPopularPicks(data)),
  setNewArrivals: (data: any) => dispatch(setNewArrivals(data)),
});

export function HomePage({ onAdd }: HomePageProps) {
  const dispatch = useDispatch();
  const { setPopularPicks, setNewArrivals } = useMemo(
    () => actionDispatch(dispatch),
    [dispatch]
  );

  const loadHomeCatalog = useCallback(() => {
    const productService = new ProductService();

    productService
      .getProducts({ page: 1, limit: 8, order: "productViews" })
      .then((data) => setPopularPicks(data))
      .catch((err) => console.log("Popular shoes fetch error:", err));

    productService
      .getProducts({ page: 1, limit: 8, order: "createdAt" })
      .then((data) => setNewArrivals(data))
      .catch((err) => console.log("New shoes fetch error:", err));
  }, [setPopularPicks, setNewArrivals]);

  useEffect(() => {
    loadHomeCatalog();
  }, [loadHomeCatalog]);

  useCatalogFreshness(loadHomeCatalog);

  return (
    <Box sx={{ width: "100%", overflowX: "clip", bgcolor: "#F3F2EE" }}>
      <ScrollDepthSection depth={14} tiltDeg={2.6}>
        <HeroBanner onAdd={onAdd} />
      </ScrollDepthSection>

      {/* Dynamic AI Agent Footwear Showcase (stays unskewed for crisp scroll-to & layout measurement) */}
      <AIShowcase onAdd={onAdd} />

      <ScrollDepthSection depth={22} tiltDeg={4.2}>
        <PopularPicks onAdd={onAdd} />
      </ScrollDepthSection>

      <ScrollDepthSection depth={24} tiltDeg={4.2}>
        <NewArrivals onAdd={onAdd} />
      </ScrollDepthSection>

      <ScrollDepthSection depth={18} tiltDeg={3.5}>
        <ValuePropsBar />
      </ScrollDepthSection>

      <ScrollDepthSection depth={26} tiltDeg={4.5}>
        <CategoryShowcase />
      </ScrollDepthSection>

      <ScrollDepthSection depth={24} tiltDeg={4}>
        <BrandVideo />
      </ScrollDepthSection>

      <ScrollDepthSection depth={20} tiltDeg={3.5}>
        <NewArrivalsBanner />
      </ScrollDepthSection>
    </Box>
  );
}
