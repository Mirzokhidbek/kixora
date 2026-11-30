import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../../../lib/types/product";
import {
  mapAIProductToProduct,
  type AIChatMessage,
  type AIChatResponse,
  type AIComparisonState,
  type AIPendingConfirmation,
  type AIProductDTO,
  type AIShowcaseState,
  type ConfirmActionPayload,
  type SourceRef,
  type UIActionType,
} from "../types";

export interface AIAssistantState {
  isOpen: boolean;
  isLoading: boolean;
  messages: AIChatMessage[];
  activeShowcase: AIShowcaseState | null;
  activeComparison: AIComparisonState | null;
  pendingConfirmation: AIPendingConfirmation | null;
  pendingPrompt: string | null;
  error: string | null;
  streamingStatus: { stage: string; label: string } | null;
  streamingMessageId: string | null;
  isShowcaseLoading: boolean;
}

const initialState: AIAssistantState = {
  isOpen: false,
  isLoading: false,
  messages: [],
  activeShowcase: null,
  activeComparison: null,
  pendingConfirmation: null,
  pendingPrompt: null,
  error: null,
  streamingStatus: null,
  streamingMessageId: null,
  isShowcaseLoading: false,
};

export const aiAssistantSlice = createSlice({
  name: "aiAssistant",
  initialState,
  reducers: {
    openAssistant: (state) => {
      state.isOpen = true;
    },
    closeAssistant: (state) => {
      state.isOpen = false;
    },
    toggleAssistant: (state) => {
      state.isOpen = !state.isOpen;
    },
    addUserMessage: (
      state,
      action: PayloadAction<string | { content: string; imagePreviewUrl?: string }>
    ) => {
      const payload =
        typeof action.payload === "string"
          ? { content: action.payload }
          : action.payload;
      state.messages.push({
        id: `msg_u_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        role: "user",
        content: payload.content,
        imagePreviewUrl: payload.imagePreviewUrl,
        timestamp: Date.now(),
      });
      state.error = null;
    },
    startStreamingMessage: (state, action: PayloadAction<string | undefined>) => {
      const msgId = action.payload || `msg_a_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      state.messages.push({
        id: msgId,
        role: "assistant",
        content: "",
        timestamp: Date.now(),
      });
      state.streamingMessageId = msgId;
      state.streamingStatus = { stage: "routing", label: "Analyzing your request..." };
      state.isLoading = true;
      state.error = null;
    },
    setStreamingStatus: (
      state,
      action: PayloadAction<{ stage: string; label: string } | null>
    ) => {
      state.streamingStatus = action.payload;
    },
    appendStreamingToken: (state, action: PayloadAction<string>) => {
      const delta = action.payload;
      if (!delta) return;
      const target = state.messages.find((m) => m.id === state.streamingMessageId);
      if (target) {
        target.content += delta;
      } else if (state.messages.length > 0) {
        const last = state.messages[state.messages.length - 1];
        if (last.role === "assistant") {
          last.content += delta;
        }
      }
    },
    finalizeStreamingMessage: (state, action: PayloadAction<AIChatResponse>) => {
      const resp = action.payload;
      const attachedProducts =
        (resp.ui_action === "SHOW_PRODUCTS" || resp.ui_action === "COMPARE_PRODUCTS") &&
        Array.isArray(resp.ui_payload?.products)
          ? resp.ui_payload.products.map((p: AIProductDTO) => mapAIProductToProduct(p))
          : undefined;
      const target = state.messages.find((m) => m.id === state.streamingMessageId);
      if (target) {
        target.content = resp.chat_message || target.content;
        target.products = attachedProducts;
        target.sources = resp.sources;
        target.uiAction = resp.ui_action;
      } else {
        state.messages.push({
          id: `msg_a_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          role: "assistant",
          content: resp.chat_message,
          products: attachedProducts,
          sources: resp.sources,
          uiAction: resp.ui_action,
          timestamp: Date.now(),
        });
      }
      state.streamingMessageId = null;
      state.streamingStatus = null;
      state.isLoading = false;
      state.isShowcaseLoading = false;
      state.error = null;
    },
    setShowcaseLoading: (state, action: PayloadAction<boolean>) => {
      state.isShowcaseLoading = action.payload;
    },
    failStreamingMessage: (state, action: PayloadAction<string>) => {
      const target = state.messages.find((m) => m.id === state.streamingMessageId);
      if (target) {
        if (!target.content.trim()) {
          target.content = action.payload;
        }
      }
      state.streamingMessageId = null;
      state.streamingStatus = null;
      state.isLoading = false;
      state.isShowcaseLoading = false;
      state.error = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    applyAssistantReply: (
      state,
      action: PayloadAction<{
        content: string;
        sources?: SourceRef[];
        uiAction?: UIActionType;
      }>
    ) => {
      state.messages.push({
        id: `msg_a_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        role: "assistant",
        content: action.payload.content,
        sources: action.payload.sources,
        uiAction: action.payload.uiAction,
        timestamp: Date.now(),
      });
      state.isLoading = false;
      state.error = null;
    },
    setActiveShowcase: (
      state,
      action: PayloadAction<{
        title: string;
        products: Product[];
        filters?: Record<string, unknown>;
        budgetExceeded?: boolean;
        aiBadges?: Record<string, string>;
      }>
    ) => {
      state.activeShowcase = {
        title: action.payload.title,
        products: action.payload.products,
        filters: action.payload.filters || {},
        budgetExceeded: Boolean(action.payload.budgetExceeded),
        aiBadges: action.payload.aiBadges || {},
      };
      state.activeComparison = null;
    },
    clearActiveShowcase: (state) => {
      state.activeShowcase = null;
    },
    setActiveComparison: (
      state,
      action: PayloadAction<{
        title: string;
        products: Product[];
      }>
    ) => {
      state.activeComparison = {
        title: action.payload.title,
        products: action.payload.products,
      };
      state.activeShowcase = null;
    },
    clearActiveComparison: (state) => {
      state.activeComparison = null;
    },
    setPendingConfirmation: (
      state,
      action: PayloadAction<{
        payload: ConfirmActionPayload;
        threadId: string;
      }>
    ) => {
      state.pendingConfirmation = {
        payload: action.payload.payload,
        threadId: action.payload.threadId,
        isSubmitting: false,
      };
    },
    setConfirmationSubmitting: (state, action: PayloadAction<boolean>) => {
      if (state.pendingConfirmation) {
        state.pendingConfirmation.isSubmitting = action.payload;
      }
    },
    clearPendingConfirmation: (state) => {
      state.pendingConfirmation = null;
    },
    queuePrompt: (state, action: PayloadAction<string>) => {
      const prompt = action.payload.trim();
      state.isOpen = true;
      state.pendingPrompt = prompt || null;
    },
    clearPendingPrompt: (state) => {
      state.pendingPrompt = null;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    resetConversation: (state) => {
      state.messages = [];
      state.pendingConfirmation = null;
      state.pendingPrompt = null;
      state.activeShowcase = null;
      state.activeComparison = null;
      state.streamingStatus = null;
      state.streamingMessageId = null;
      state.isShowcaseLoading = false;
      state.isLoading = false;
      state.error = null;
    },
  },
});

export const {
  openAssistant,
  closeAssistant,
  toggleAssistant,
  addUserMessage,
  startStreamingMessage,
  setStreamingStatus,
  appendStreamingToken,
  finalizeStreamingMessage,
  setShowcaseLoading,
  failStreamingMessage,
  setLoading,
  applyAssistantReply,
  setActiveShowcase,
  clearActiveShowcase,
  setActiveComparison,
  clearActiveComparison,
  setPendingConfirmation,
  setConfirmationSubmitting,
  clearPendingConfirmation,
  queuePrompt,
  clearPendingPrompt,
  setError,
  resetConversation,
} = aiAssistantSlice.actions;

export default aiAssistantSlice.reducer;
