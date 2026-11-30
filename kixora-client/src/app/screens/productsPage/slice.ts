import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../../../lib/types/product";

interface ProductsPageState {
  chosenProduct: Product | null;
  products: Product[];
}

const initialState: ProductsPageState = {
  chosenProduct: null,
  products: [],
};

export const productsPageSlice = createSlice({
  name: "productsPage",
  initialState,
  reducers: {
    setChosenProduct: (state, action: PayloadAction<Product | null>) => {
      state.chosenProduct = action.payload;
    },
    setProducts: (state, action: PayloadAction<Product[]>) => {
      state.products = Array.isArray(action.payload) ? action.payload : [];
    },
  },
});

export const { setChosenProduct, setProducts } = productsPageSlice.actions;

const productsPageReducer = productsPageSlice.reducer;
export default productsPageReducer;
