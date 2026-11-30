/**
 * ============================================================================
 * store.ts - Global Redux Toolkit Store Configuration
 * ============================================================================
 * Combines feature reducers for HomePage, ProductsPage, and OrdersPage slices.
 * Exports RootState and AppDispatch types for type-safe Redux hooks.
 */

import { configureStore } from "@reduxjs/toolkit";
import homePageReducer from "./screens/homePage/slice";
import productsPageReducer from "./screens/productsPage/slice";
import ordersPageReducer from "./screens/ordersPage/slice";
import aiAssistantReducer from "../features/ai-assistant/slice/aiAssistantSlice";

export const store = configureStore({
  reducer: {
    homePage: homePageReducer,
    productsPage: productsPageReducer,
    ordersPage: ordersPageReducer,
    aiAssistant: aiAssistantReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

