import { useRef, useState } from "react";
import { Box, TextField, IconButton, Tooltip, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CloseIcon from "@mui/icons-material/Close";
import StopIcon from "@mui/icons-material/Stop";
import type { AIImageAttachment } from "../types";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  compressImageFile,
  resolveChatSubmitPayload,
} from "../utils/imageCompress";

interface ChatInputBarProps {
  isLoading: boolean;
  onSend: (message: string, imageAttachment?: AIImageAttachment) => void;
  onStop?: () => void;
}

export function ChatInputBar({ isLoading, onSend, onStop }: ChatInputBarProps) {
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<AIImageAttachment | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const attachFile = async (file: File) => {
    setUploadError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setAttachment(compressed);
    } catch (err: any) {
      setUploadError(err?.message || "Could not process the selected image.");
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void attachFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            e.preventDefault();
            void attachFile(pastedFile);
            return;
          }
        }
      }
    }
    const files = e.clipboardData?.files;
    if (files && files.length > 0 && files[0].type.startsWith("image/")) {
      e.preventDefault();
      void attachFile(files[0]);
    }
  };

  const handleSend = () => {
    if (isLoading || isCompressing) return;
    const payload = resolveChatSubmitPayload(input, attachment);
    if (!payload) return;
    onSend(payload.message, payload.imageAttachment);
    setInput("");
    setAttachment(null);
    setUploadError(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = (Boolean(input.trim()) || Boolean(attachment)) && !isLoading && !isCompressing;

  return (
    <Box
      sx={{
        px: 1.8,
        pt: 0.9,
        pb: 1.35,
        borderTop: "1px solid rgba(20, 20, 19, 0.06)",
        bgcolor: "#FAF8F5",
      }}
    >
      {uploadError && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            color: "#dc2626",
            fontSize: "0.74rem",
            mb: 0.75,
            px: 1,
          }}
        >
          {uploadError}
        </Typography>
      )}

      {attachment && (
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 1,
            mb: 1,
            p: 0.6,
            pr: 1,
            borderRadius: "14px",
            bgcolor: "#FFFFFF",
            border: "1px solid rgba(20, 20, 19, 0.1)",
          }}
        >
          <Box
            component="img"
            src={attachment.previewUrl}
            alt="Shoe visual search preview"
            sx={{
              width: 48,
              height: 48,
              borderRadius: "10px",
              objectFit: "cover",
              display: "block",
            }}
          />
          <Typography
            variant="caption"
            sx={{ color: "#141413", fontWeight: 600, fontSize: "0.75rem" }}
          >
            Visual search ready
          </Typography>
          <IconButton
            size="small"
            aria-label="Remove attached photo"
            onClick={() => setAttachment(null)}
            disabled={isLoading}
            sx={{
              width: 22,
              height: 22,
              bgcolor: "#FAF8F5",
              border: "1px solid rgba(20, 20, 19, 0.1)",
              "&:hover": { bgcolor: "#fee2e2", color: "#b91c1c" },
            }}
          >
            <CloseIcon sx={{ fontSize: 13 }} />
          </IconButton>
        </Box>
      )}

      {/* Floating White Pill Input Bar */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.7,
          bgcolor: "#FFFFFF",
          borderRadius: "9999px",
          border: "1px solid rgba(20, 20, 19, 0.12)",
          boxShadow: "0 4px 16px rgba(20, 20, 19, 0.04)",
          pl: 0.85,
          pr: 0.65,
          py: 0.45,
          "&:focus-within": {
            borderColor: "#141413",
            boxShadow: "0 6px 20px rgba(20, 20, 19, 0.08)",
          },
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
          hidden
          onChange={handleFileChange}
        />

        <Tooltip title="Search by shoe photo" arrow>
          <span>
            <IconButton
              aria-label="Search by shoe photo"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || isCompressing}
              sx={{
                width: 34,
                height: 34,
                flexShrink: 0,
                color: attachment ? "#F0522A" : "#4B4842",
                bgcolor: attachment ? "rgba(240, 82, 42, 0.09)" : "transparent",
                "&:hover": {
                  bgcolor: "#F1EEE9",
                  color: "#141413",
                },
              }}
            >
              <AttachFileIcon sx={{ fontSize: 19, transform: "rotate(35deg)" }} />
            </IconButton>
          </span>
        </Tooltip>

        <TextField
          fullWidth
          variant="standard"
          size="small"
          multiline
          maxRows={3}
          placeholder="Ask for shoes, paste/upload a photo, or check policies..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          disabled={isLoading}
          slotProps={{
            input: {
              disableUnderline: true,
              sx: {
                fontSize: "0.84rem",
                color: "#141413",
                p: 0,
                "& .MuiInputBase-input": {
                  p: 0,
                  lineHeight: "20px",
                },
                "& textarea:placeholder-shown": {
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  height: "20px !important",
                },
                "& textarea::placeholder": {
                  fontSize: "0.8rem",
                  color: "#8E8A82",
                  opacity: 1,
                },
              },
            },
            htmlInput: { maxLength: 2000 },
          }}
        />

        {isLoading && onStop ? (
          <Tooltip title="Stop generating" arrow>
            <IconButton
              aria-label="Stop response"
              onClick={onStop}
              sx={{
                bgcolor: "#141413",
                color: "#FFFFFF",
                width: 36,
                height: 36,
                flexShrink: 0,
                boxShadow: "0 0 0 3px rgba(240, 82, 42, 0.16)",
                transition: "all 0.16s ease",
                "&:hover": { bgcolor: "#b91c1c", boxShadow: "0 0 0 3px rgba(185, 28, 28, 0.2)" },
              }}
            >
              <StopIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        ) : (
          <IconButton
            aria-label="Send message"
            onClick={handleSend}
            disabled={!canSend}
            sx={{
              bgcolor: "#111111",
              color: "#FFFFFF",
              width: 36,
              height: 36,
              flexShrink: 0,
              transition: "all 0.16s ease",
              "&:hover": { bgcolor: "#F0522A" },
              "&.Mui-disabled": { bgcolor: "#EAE7E0", color: "#9C988F" },
            }}
          >
            <ArrowForwardIcon sx={{ fontSize: 17 }} />
          </IconButton>
        )}
      </Box>

      {/* Subtle Footer Attribution */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.7, mt: 1 }}>
        <Box
          component="span"
          sx={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            bgcolor: "#10B981",
            display: "inline-block",
          }}
        />
        <Typography variant="caption" sx={{ color: "#78756E", fontSize: "0.71rem", fontWeight: 500 }}>
          Powered by AI
        </Typography>
      </Box>
    </Box>
  );
}

export default ChatInputBar;
