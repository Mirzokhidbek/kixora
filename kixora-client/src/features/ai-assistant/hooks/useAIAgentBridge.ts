import { useCallback, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import type { AppDispatch, RootState } from "../../../app/store";
import type { CartItem } from "../../../lib/types/cart";
import type { Product } from "../../../lib/types/product";
import { sweetErrorAlert } from "../../../lib/sweetAlert";
import { aiAgentService } from "../api/aiAgentService";
import { resetSessionId, type AIImageAttachment } from "../types";
import {
  addUserMessage,
  appendStreamingToken,
  applyAssistantReply,
  clearActiveShowcase,
  clearPendingConfirmation,
  closeAssistant,
  failStreamingMessage,
  finalizeStreamingMessage,
  openAssistant,
  resetConversation,
  setConfirmationSubmitting,
  setLoading,
  setShowcaseLoading,
  setStreamingStatus,
  startStreamingMessage,
  toggleAssistant,
} from "../slice/aiAssistantSlice";
import { dispatchAIUIAction } from "./dispatchAIUIAction";

export interface UseAIAgentBridgeProps {
  cartItems?: CartItem[];
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => boolean | void;
  onDeleteAll?: () => void;
  openBasketDrawer?: () => void;
  openAuthModal?: () => void;
  triggerOrdersRefresh?: () => void;
}

export function useAIAgentBridge({
  cartItems = [],
  onAdd,
  onDeleteAll,
  openBasketDrawer,
  openAuthModal,
  triggerOrdersRefresh,
}: UseAIAgentBridgeProps = {}) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    isOpen,
    isLoading,
    messages,
    activeShowcase,
    activeComparison,
    pendingConfirmation,
    error,
    streamingStatus,
    isShowcaseLoading,
  } = useSelector((state: RootState) => state.aiAssistant);

  const isSendingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    isSendingRef.current = false;
    dispatch(setStreamingStatus(null));
    dispatch(setLoading(false));
    dispatch(setShowcaseLoading(false));
  }, [dispatch]);

  const scrollToAiShowcase = useCallback(() => {
    let attempts = 0;
    const checkAndScroll = () => {
      const el =
        document.getElementById("ai-showcase-section") ||
        document.getElementById("ai-comparison-section");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (attempts < 10) {
        attempts++;
        requestAnimationFrame(checkAndScroll);
      }
    };
    setTimeout(checkAndScroll, 100);
  }, []);

  const handleUIAction = useCallback(
    (actionType: string, payload: any, threadId: string) => {
      dispatchAIUIAction({
        actionType,
        payload,
        threadId,
        dispatch,
        pathname: location.pathname,
        navigate,
        scrollToAiShowcase,
        onAdd,
        onDeleteAll,
        openBasketDrawer,
        openAuthModal,
        triggerOrdersRefresh,
      });
    },
    [
      dispatch,
      location.pathname,
      navigate,
      onAdd,
      onDeleteAll,
      openAuthModal,
      openBasketDrawer,
      scrollToAiShowcase,
      triggerOrdersRefresh,
    ]
  );

  const sendMessage = useCallback(
    async (text: string, imageAttachment?: AIImageAttachment) => {
      const trimmed = text.trim();
      const hasImage = Boolean(imageAttachment?.imageBase64);
      if ((!trimmed && !hasImage) || isLoading || isSendingRef.current) return;

      const effectiveMessage = trimmed || "Find shoes similar to this photo";
      isSendingRef.current = true;
      dispatch(
        addUserMessage({
          content: effectiveMessage,
          imagePreviewUrl: imageAttachment?.previewUrl,
        })
      );
      dispatch(startStreamingMessage());

      const controller = new AbortController();
      abortControllerRef.current = controller;
      let uiActionHandled = false;

      try {
        await aiAgentService.streamMessage(
          effectiveMessage,
          cartItems,
          location.pathname,
          {
            onStatus: (status) => {
              dispatch(setStreamingStatus(status));
              if (status.stage === "searching") {
                dispatch(setShowcaseLoading(true));
                if (location.pathname !== "/") navigate("/");
                scrollToAiShowcase();
              }
            },
            onUIAction: (actionData) => {
              if (actionData?.ui_action && actionData.ui_action !== "NONE" && !uiActionHandled) {
                uiActionHandled = true;
                dispatch(setShowcaseLoading(false));
                handleUIAction(actionData.ui_action, actionData.ui_payload, actionData.thread_id || "");
              }
            },
            onToken: (delta) => {
              dispatch(appendStreamingToken(delta));
            },
            onDone: (response) => {
              dispatch(finalizeStreamingMessage(response));
              dispatch(setShowcaseLoading(false));
              if (!uiActionHandled) {
                handleUIAction(response.ui_action, response.ui_payload, response.thread_id);
              }
              isSendingRef.current = false;
              abortControllerRef.current = null;
            },
            onError: (errMsg) => {
              dispatch(failStreamingMessage(errMsg));
              dispatch(setShowcaseLoading(false));
              isSendingRef.current = false;
              abortControllerRef.current = null;
            },
          },
          controller.signal,
          imageAttachment
        );
      } catch (err: any) {
        if (err.name === "AbortError" || controller.signal.aborted) return;
        console.error("AI chat error:", err);
        const errMsg =
          err?.response?.data?.chat_message ||
          err?.response?.data?.message ||
          "Failed to connect to the AI service. Please try again later.";
        dispatch(failStreamingMessage(errMsg));
        dispatch(setShowcaseLoading(false));
      } finally {
        isSendingRef.current = false;
      }
    },
    [cartItems, dispatch, handleUIAction, isLoading, location.pathname, navigate, scrollToAiShowcase]
  );

  const submitConfirmation = useCallback(
    async (approved: boolean) => {
      if (!pendingConfirmation || pendingConfirmation.isSubmitting) return;

      dispatch(setConfirmationSubmitting(true));

      try {
        const response = await aiAgentService.confirmAction({
          threadId: pendingConfirmation.threadId,
          approved,
          idempotencyKey: pendingConfirmation.payload.idempotencyKey,
        });

        dispatch(
          applyAssistantReply({
            content: response.chat_message,
            sources: response.sources,
            uiAction: response.ui_action,
          })
        );

        if (response.ui_action !== "SHOW_CONFIRM_MODAL") {
          dispatch(clearPendingConfirmation());
        }
        handleUIAction(response.ui_action, response.ui_payload, response.thread_id);
      } catch (err: any) {
        console.error("AI confirmation error:", err);
        const status = err?.response?.status;
        const errMsg =
          err?.response?.data?.chat_message ||
          err?.response?.data?.message ||
          "An error occurred during confirmation.";
        sweetErrorAlert(errMsg);
        if (status === 403 || status === 404 || status === 409) {
          dispatch(clearPendingConfirmation());
        } else {
          dispatch(setConfirmationSubmitting(false));
        }
      }
    },
    [dispatch, handleUIAction, pendingConfirmation]
  );

  const resetChat = useCallback(() => {
    stopStreaming();
    resetSessionId();
    dispatch(resetConversation());
  }, [dispatch, stopStreaming]);

  return {
    isOpen,
    isLoading,
    messages,
    activeShowcase,
    activeComparison,
    pendingConfirmation,
    error,
    streamingStatus,
    isShowcaseLoading,
    openAssistant: () => dispatch(openAssistant()),
    closeAssistant: () => dispatch(closeAssistant()),
    toggleAssistant: () => dispatch(toggleAssistant()),
    clearShowcase: () => dispatch(clearActiveShowcase()),
    resetChat,
    sendMessage,
    stopStreaming,
    submitConfirmation,
  };
}

export default useAIAgentBridge;
