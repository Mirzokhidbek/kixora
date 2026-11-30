import { Box, Typography, IconButton, Tooltip, Badge } from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import RemoveIcon from "@mui/icons-material/Remove";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import CloseIcon from "@mui/icons-material/Close";

interface ChatHeaderProps {
  cartCount: number;
  hasMessages?: boolean;
  openBasketDrawer?: () => void;
  onResetChat: () => void;
  onClose: () => void;
}

export function ChatHeader({
  cartCount,
  hasMessages = false,
  openBasketDrawer,
  onResetChat,
  onClose,
}: ChatHeaderProps) {
  return (
    <Box
      sx={{
        px: 2.2,
        py: 1.75,
        borderBottom: "1px solid rgba(20, 20, 19, 0.07)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        bgcolor: "#FAF8F5",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
        <AutoAwesomeIcon sx={{ fontSize: 22, color: "#F0522A" }} />
        <Box>
          <Typography
            variant="subtitle2"
            sx={{
              fontFamily: '"Outfit", sans-serif',
              fontWeight: 700,
              fontSize: "0.98rem",
              color: "#141413",
              lineHeight: 1.15,
            }}
          >
            Kixora AI Assistant
          </Typography>
          <Typography variant="caption" sx={{ color: "#78756E", fontSize: "0.74rem", display: "block" }}>
            Your personal sneaker guide
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {cartCount > 0 && openBasketDrawer && (
          <Tooltip title="Shopping bag">
            <IconButton
              size="small"
              aria-label="Bag shortcut"
              onClick={openBasketDrawer}
              sx={{
                width: 34,
                height: 34,
                bgcolor: "#FFFFFF",
                color: "#141413",
                border: "1px solid rgba(20, 20, 19, 0.1)",
                "&:hover": { bgcolor: "#F3F1ED" },
              }}
            >
              <Badge badgeContent={cartCount} color="error">
                <ShoppingBagOutlinedIcon sx={{ fontSize: 17 }} />
              </Badge>
            </IconButton>
          </Tooltip>
        )}

        {hasMessages && (
          <Tooltip title="New chat">
            <IconButton
              size="small"
              aria-label="New chat"
              onClick={onResetChat}
              sx={{
                width: 34,
                height: 34,
                bgcolor: "#FFFFFF",
                color: "#4B4842",
                border: "1px solid rgba(20, 20, 19, 0.1)",
                "&:hover": { bgcolor: "#F3F1ED", color: "#141413" },
              }}
            >
              <RestartAltIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        )}

        <Tooltip title="Minimize">
          <IconButton
            size="small"
            aria-label="Minimize assistant"
            onClick={onClose}
            sx={{
              width: 34,
              height: 34,
              bgcolor: "#FFFFFF",
              color: "#141413",
              border: "1px solid rgba(20, 20, 19, 0.1)",
              "&:hover": { bgcolor: "#F3F1ED" },
            }}
          >
            <RemoveIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>

        <Tooltip title="Close">
          <IconButton
            size="small"
            aria-label="Close assistant"
            onClick={onClose}
            sx={{
              width: 34,
              height: 34,
              bgcolor: "#FFFFFF",
              color: "#141413",
              border: "1px solid rgba(20, 20, 19, 0.1)",
              "&:hover": { bgcolor: "#F3F1ED" },
            }}
          >
            <CloseIcon sx={{ fontSize: 17 }} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

export default ChatHeader;
