import { AIConfirmOrderModal } from "./components/AIConfirmOrderModal";
import { AIAssistantDrawer } from "./components/AIAssistantDrawer";
import { AIShowcase } from "./components/showcase/AIShowcase";
import { AIComparisonView } from "./components/comparison/AIComparisonView";
import { useAIAgentBridge } from "./hooks/useAIAgentBridge";
import { aiAgentService, AIAgentService } from "./api/aiAgentService";
import aiAssistantReducer, {
  aiAssistantSlice,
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
} from "./slice/aiAssistantSlice";

export * from "./types";
export {
  AIAssistantDrawer,
  AIConfirmOrderModal,
  AIShowcase,
  AIComparisonView,
  useAIAgentBridge,
  aiAgentService,
  AIAgentService,
  aiAssistantSlice,
  aiAssistantReducer,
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
};
export default aiAssistantReducer;
