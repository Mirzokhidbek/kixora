import { useRef, useEffect } from "react";
import { Drawer, useMediaQuery, useTheme } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../../app/store";
import type { CartItem } from "../../../lib/types/cart";
import type { Product } from "../../../lib/types/product";
import { useGlobals } from "../../../app/hooks/useGlobals";
import { clearPendingPrompt } from "../slice/aiAssistantSlice";
import { useAIAgentBridge } from "../hooks/useAIAgentBridge";
import { AIAssistantFab } from "./AIAssistantFab";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatInputBar } from "./ChatInputBar";

interface AIAssistantDrawerProps {
  cartItems?: CartItem[];
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => boolean | void;
  onDeleteAll?: () => void;
  openBasketDrawer?: () => void;
  openAuthModal?: () => void;
  triggerOrdersRefresh?: () => void;
}

export function AIAssistantDrawer({
  cartItems = [],
  onAdd,
  onDeleteAll,
  openBasketDrawer,
  openAuthModal,
  triggerOrdersRefresh,
}: AIAssistantDrawerProps) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const dispatch = useDispatch<AppDispatch>();
  const pendingPrompt = useSelector((state: RootState) => state.aiAssistant.pendingPrompt);
  const { authMember } = useGlobals();

  const {
    isOpen,
    isLoading,
    messages,
    activeShowcase,
    streamingStatus,
    openAssistant,
    closeAssistant,
    resetChat,
    sendMessage,
    stopStreaming,
  } = useAIAgentBridge({
    cartItems,
    onAdd,
    onDeleteAll,
    openBasketDrawer,
    openAuthModal,
    triggerOrdersRefresh,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isLoading, streamingStatus]);

  useEffect(() => {
    if (isOpen && pendingPrompt && !isLoading) {
      dispatch(clearPendingPrompt());
      void sendMessage(pendingPrompt);
    }
  }, [isOpen, pendingPrompt, isLoading, dispatch, sendMessage]);

  const cartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);
  const preferredSize = Number(activeShowcase?.filters?.size) || authMember?.memberPreferredSize;

  return (
    <>
      <AIAssistantFab isOpen={isOpen} onOpen={openAssistant} />

      <Drawer
        anchor="right"
        open={isOpen}
        onClose={closeAssistant}
        variant={isDesktop ? "persistent" : "temporary"}
        slotProps={{
          backdrop: {
            sx: {
              backgroundColor: isDesktop ? "transparent" : "rgba(0, 0, 0, 0.4)",
              pointerEvents: isDesktop ? "none" : "auto",
            },
          },
          paper: {
            sx: {
              width: { xs: "100%", sm: 400, md: 410 },
              height: isDesktop ? "calc(100vh - 128px)" : "100%",
              top: isDesktop ? 114 : 0,
              right: isDesktop ? 16 : 0,
              borderRadius: isDesktop ? "24px" : 0,
              border: isDesktop ? "1px solid rgba(20, 20, 19, 0.08)" : "none",
              boxShadow: isDesktop
                ? "0 24px 56px rgba(20, 20, 19, 0.14)"
                : "0 0 25px rgba(20, 20, 19, 0.18)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              bgcolor: "#FAF8F5",
              zIndex: isDesktop ? 1150 : 1350,
            },
          },
        }}
      >
        <ChatHeader
          cartCount={cartCount}
          hasMessages={messages.length > 0}
          openBasketDrawer={openBasketDrawer}
          onResetChat={resetChat}
          onClose={closeAssistant}
        />

        <ChatMessageList
          messages={messages}
          streamingStatus={streamingStatus}
          isLoading={isLoading}
          member={authMember}
          preferredSize={preferredSize}
          shownProductsCount={activeShowcase?.products.length ?? 0}
          activeFilters={activeShowcase?.filters}
          primaryProductName={activeShowcase?.products[0]?.productName}
          onSelectPrompt={(prompt) => void sendMessage(prompt)}
          onAdd={onAdd}
          messagesEndRef={messagesEndRef}
        />

        <ChatInputBar
          isLoading={isLoading}
          onSend={(message, imageAttachment) => void sendMessage(message, imageAttachment)}
          onStop={stopStreaming}
        />
      </Drawer>
    </>
  );
}

export default AIAssistantDrawer;
