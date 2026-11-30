import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../../../lib/types/product";

interface HomePageState {
  popularPicks: Product[];
  newArrivals: Product[];
}

const initialState: HomePageState = {
  popularPicks: [],
  newArrivals: [],
};

export const homePageSlice = createSlice({
  name: "homePage",
  initialState,
  reducers: {
    setPopularPicks: (state, action: PayloadAction<Product[]>) => {
      state.popularPicks = Array.isArray(action.payload) ? action.payload : [];
    },
    setNewArrivals: (state, action: PayloadAction<Product[]>) => {
      state.newArrivals = Array.isArray(action.payload) ? action.payload : [];
    },
  },
});

export const { setPopularPicks, setNewArrivals } = homePageSlice.actions;

const homePageReducer = homePageSlice.reducer;
export default homePageReducer;
