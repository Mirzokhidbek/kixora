import { Avatar, Box, Chip, Paper, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Person2OutlinedIcon from "@mui/icons-material/Person2Outlined";
import StraightenOutlinedIcon from "@mui/icons-material/StraightenOutlined";
import { useNavigate } from "react-router-dom";
import type { Member } from "../../../lib/types/member";
import type { Product } from "../../../lib/types/product";
import { getImageUrl } from "../../../lib/config";
import type { AIChatMessage, AIStreamStatus } from "../types";
import { FormattedChatText } from "./FormattedChatText";
import { buildContextualQuickReplies } from "./quickReplies";
import { ChatProductCarousel } from "./ChatProductCarousel";
import { AIThinkingIndicator } from "./AIThinkingIndicator";

const STARTER_CHIPS: { label: string; prompt: string; hasRulerIcon?: boolean }[] = [
  { label: "Best for daily wear", prompt: "Best sneakers for daily wear" },
  { label: "Running under $150", prompt: "Black running shoes under $150" },
  { label: "Size guide", prompt: "What EU sizes and sizing policies do you offer?", hasRulerIcon: true },
];

function KixoraBrandAvatar() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 30,
        height: 30,
        borderRadius: "50%",
        bgcolor: "#111111",
        color: "#FFFFFF",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontFamily: '"Outfit", sans-serif',
        fontWeight: 800,
        fontSize: "0.78rem",
        letterSpacing: "-0.04em",
        boxShadow: "0 2px 8px rgba(20, 20, 19, 0.14)",
      }}
    >
      K<Box component="span" sx={{ color: "#F0522A" }}>.</Box>
    </Box>
  );
}

interface ChatMessageListProps {
  messages: AIChatMessage[];
  streamingStatus: AIStreamStatus | null;
  isLoading?: boolean;
  member?: Member | null;
  preferredSize?: number;
  shownProductsCount?: number;
  activeFilters?: Record<string, unknown>;
  primaryProductName?: string;
  onSelectPrompt: (prompt: string) => void;
  onAdd?: (product: Product, quantity?: number, size?: number, color?: string) => boolean | void;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}

export function ChatMessageList({
  messages,
  streamingStatus,
  isLoading = false,
  member,
  preferredSize,
  shownProductsCount = 0,
  activeFilters,
  primaryProductName,
  onSelectPrompt,
  onAdd,
  messagesEndRef,
}: ChatMessageListProps) {
  const navigate = useNavigate();

  const lastMessage = messages[messages.length - 1];
  const showProductQuickReplies =
    !isLoading &&
    lastMessage?.role === "assistant" &&
    Boolean(lastMessage.content) &&
    shownProductsCount > 0 &&
    (lastMessage.uiAction === "SHOW_PRODUCTS" || lastMessage.uiAction === "COMPARE_PRODUCTS");

  const quickReplies = showProductQuickReplies
    ? buildContextualQuickReplies({
        productsCount: shownProductsCount,
        activeFilters,
        primaryProductName,
      })
    : [];

  return (
    <Box
      sx={{
        flexGrow: 1,
        overflowY: "auto",
        px: 2,
        py: 2.2,
        display: "flex",
        flexDirection: "column",
        gap: 2,
        bgcolor: "#FAF8F5",
      }}
    >
      {/* Conversational Welcome Greeting & Pill Suggestions */}
      {messages.length === 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, pt: 0.5 }}>
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.1 }}>
            <KixoraBrandAvatar />
            <Paper
              elevation={0}
              sx={{
                px: 2,
                py: 1.35,
                maxWidth: "82%",
                borderRadius: "18px 18px 18px 6px",
                bgcolor: "#F1EEE9",
                color: "#141413",
              }}
            >
              <Typography variant="body2" sx={{ fontSize: "0.87rem", lineHeight: 1.5, fontWeight: 500 }}>
                Hey! 👋
                <br />
                What are you looking for?
              </Typography>
            </Paper>
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.85, pl: 5 }}>
            {STARTER_CHIPS.map((item) => (
              <Chip
                key={item.label}
                icon={
                  item.hasRulerIcon ? (
                    <StraightenOutlinedIcon sx={{ fontSize: "14px !important", color: "#141413" }} />
                  ) : undefined
                }
                label={item.label}
                clickable
                onClick={() => onSelectPrompt(item.prompt)}
                sx={{
                  height: 32,
                  px: 0.5,
                  bgcolor: "#FFFFFF",
                  border: "1px solid rgba(20, 20, 19, 0.12)",
                  color: "#141413",
                  fontWeight: 600,
                  fontSize: "0.76rem",
                  borderRadius: "9999px",
                  transition: "all 0.15s ease",
                  "&:hover": {
                    bgcolor: "#141413",
                    color: "#FFFFFF",
                    borderColor: "#141413",
                    "& .MuiChip-icon": { color: "#FFFFFF" },
                  },
                }}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* Chat Messages */}
      {messages.map((msg, idx) => {
        const isUser = msg.role === "user";
        const isLatestMessage = idx === messages.length - 1;

        if (isUser) {
          return (
            <Box
              key={msg.id}
              sx={{
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "flex-end",
                gap: 1,
                width: "100%",
              }}
            >
              <Box
                sx={{
                  px: 2.1,
                  py: 1.2,
                  maxWidth: "78%",
                  borderRadius: "20px 20px 6px 20px",
                  bgcolor: "#111111",
                  color: "#FFFFFF",
                  boxShadow: "0 4px 14px rgba(20, 20, 19, 0.1)",
                }}
              >
                {msg.imagePreviewUrl && (
                  <Box
                    component="img"
                    src={msg.imagePreviewUrl}
                    alt="Uploaded shoe query"
                    sx={{
                      display: "block",
                      maxWidth: "100%",
                      maxHeight: 150,
                      borderRadius: 2,
                      objectFit: "cover",
                      mb: msg.content ? 1 : 0,
                      border: "1px solid rgba(255, 255, 255, 0.16)",
                    }}
                  />
                )}
                {msg.content && (
                  <Typography
                    variant="body2"
                    sx={{
                      fontSize: "0.85rem",
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {msg.content}
                  </Typography>
                )}
              </Box>

              <Avatar
                src={member?.memberImage ? getImageUrl(member.memberImage, 480) : undefined}
                sx={{
                  width: 30,
                  height: 30,
                  bgcolor: "#DEDCD6",
                  color: "#141413",
                  flexShrink: 0,
                }}
              >
                <Person2OutlinedIcon sx={{ fontSize: 18 }} />
              </Avatar>
            </Box>
          );
        }

        return (
          <Box
            key={msg.id}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              width: "100%",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.1, width: "100%" }}>
              <KixoraBrandAvatar />

              <Box sx={{ minWidth: 0, flex: 1, maxWidth: "88%" }}>
                <Paper
                  elevation={0}
                  sx={{
                    px: 2,
                    py: 1.35,
                    borderRadius: "18px 18px 18px 6px",
                    bgcolor: "#F1EEE9",
                    color: "#141413",
                    border: "none",
                  }}
                >
                  {msg.content ? (
                    <FormattedChatText content={msg.content} />
                  ) : (
                    <AIThinkingIndicator status={streamingStatus} />
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <Box sx={{ mt: 1.4, pt: 1, borderTop: "1px solid rgba(20, 20, 19, 0.08)" }}>
                      <Typography
                        variant="caption"
                        sx={{
                          color: "#78756E",
                          fontWeight: 700,
                          fontSize: "0.68rem",
                          letterSpacing: "0.05em",
                          textTransform: "uppercase",
                          display: "block",
                          mb: 0.5,
                        }}
                      >
                        Sources:
                      </Typography>
                      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.6 }}>
                        {msg.sources.map((src, sIdx) => (
                          <Chip
                            key={sIdx}
                            size="small"
                            icon={<OpenInNewIcon sx={{ fontSize: "12px !important", color: "#F0522A" }} />}
                            label={src.doc_title || src.source_file}
                            onClick={() => navigate("/help")}
                            sx={{
                              fontSize: "0.68rem",
                              height: 22,
                              bgcolor: "#FFFFFF",
                              border: "1px solid rgba(20, 20, 19, 0.12)",
                              color: "#141413",
                              fontWeight: 600,
                              cursor: "pointer",
                              "&:hover": { borderColor: "#141413" },
                            }}
                          />
                        ))}
                      </Box>
                    </Box>
                  )}
                </Paper>

                {/* Inline Product Carousel Card directly below assistant recommendation text */}
                {msg.products && msg.products.length > 0 && (
                  <ChatProductCarousel
                    products={msg.products}
                    preferredSize={preferredSize}
                    onAdd={onAdd}
                  />
                )}
              </Box>
            </Box>

            {isLatestMessage && quickReplies.length > 0 && (
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 0.75,
                  mt: 1,
                  pl: 5,
                  maxWidth: "95%",
                }}
              >
                {quickReplies.map((reply) => (
                  <Chip
                    key={reply}
                    label={reply}
                    size="small"
                    clickable
                    onClick={() => onSelectPrompt(reply)}
                    sx={{
                      height: 28,
                      fontSize: "0.74rem",
                      fontWeight: 600,
                      bgcolor: "#FFFFFF",
                      color: "#141413",
                      border: "1px solid rgba(20, 20, 19, 0.12)",
                      borderRadius: "9999px",
                      transition: "all 0.15s ease",
                      "&:hover": {
                        bgcolor: "#141413",
                        color: "#FFFFFF",
                        borderColor: "#141413",
                      },
                    }}
                  />
                ))}
              </Box>
            )}
          </Box>
        );
      })}

      <div ref={messagesEndRef} />
    </Box>
  );
}

export default ChatMessageList;
