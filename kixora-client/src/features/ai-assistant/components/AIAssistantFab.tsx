import { useState } from "react";
import { Box, ButtonBase, Typography, keyframes } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useLocation } from "react-router-dom";

interface AIAssistantFabProps {
  isOpen: boolean;
  onOpen: () => void;
}

const orbPulse = keyframes`
  0%, 100% {
    box-shadow: 0 10px 26px rgba(20, 20, 19, 0.26), 0 0 0 0 rgba(240, 82, 42, 0.35);
  }
  50% {
    box-shadow: 0 12px 30px rgba(20, 20, 19, 0.32), 0 0 0 6px rgba(240, 82, 42, 0);
  }
`;

/** Dual four-point sparkle mark (white in compact resting orb, vivid vermilion-orange when hovered). */
function DualSparkleIcon({ expanded }: { expanded: boolean }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden="true"
      sx={{
        width: 24,
        height: 24,
        flexShrink: 0,
        filter: expanded ? "drop-shadow(0 0 6px rgba(240, 82, 42, 0.35))" : "none",
        transition: "filter 0.3s ease, transform 0.3s ease",
        transform: expanded ? "scale(1.06)" : "scale(1)",
      }}
    >
      <path
        d="M9.5 2L11.6 7.4L17 9.5L11.6 11.6L9.5 17L7.4 11.6L2 9.5L7.4 7.4L9.5 2Z"
        fill={expanded ? "#FF5A1F" : "#FFFFFF"}
      />
      <path
        d="M18.2 13L19.4 16.1L22.5 17.3L19.4 18.5L18.2 21.6L17 18.5L13.9 17.3L17 16.1L18.2 13Z"
        fill={expanded ? "#FF7326" : "#F0522A"}
      />
    </Box>
  );
}

/** Miniature rounded-visor robot head with orange sparkle accent for the hover callout bubble. */
function MiniRobotBadge() {
  return (
    <Box
      component="svg"
      viewBox="0 0 40 38"
      aria-hidden="true"
      sx={{ width: 34, height: 32, flexShrink: 0 }}
    >
      {/* Antenna */}
      <circle cx="19" cy="4.5" r="2.2" fill="#141413" />
      <rect x="18.1" y="6" width="1.8" height="3.5" fill="#141413" />
      {/* Side ear pods */}
      <rect x="3" y="16" width="4" height="7.5" rx="2" fill="#141413" />
      <rect x="31" y="16" width="4" height="7.5" rx="2" fill="#141413" />
      {/* Rounded cream shell */}
      <rect x="6" y="9" width="26" height="22" rx="11" fill="#F8F5F0" stroke="#E5E0D5" strokeWidth="1.2" />
      {/* Dark rounded screen visor */}
      <rect x="10.2" y="13.2" width="17.6" height="13.2" rx="6.6" fill="#141413" />
      {/* Glowing friendly eyes */}
      <ellipse cx="15.5" cy="19.8" rx="1.6" ry="2.3" fill="#FFFFFF" />
      <ellipse cx="22.5" cy="19.8" rx="1.6" ry="2.3" fill="#FFFFFF" />
      {/* Top-right coral sparkle */}
      <path
        d="M32.5 3.5c.25 3.2 1.25 4.2 4.5 4.5-3.25.25-4.25 1.25-4.5 4.5-.25-3.25-1.25-4.25-4.5-4.5 3.25-.25 4.25-1.25 4.5-4.5Z"
        fill="#FF6B1A"
      />
    </Box>
  );
}

export function AIAssistantFab({ isOpen, onOpen }: AIAssistantFabProps) {
  const location = useLocation();
  const [hovered, setHovered] = useState(false);

  if (isOpen) return null;

  const bubblePrompt = location.pathname.startsWith("/products/")
    ? "Ask me anything about this product!"
    : location.pathname.startsWith("/products")
    ? "Ask me to find your size & fit!"
    : "Ask me anything about our shoes!";

  const handleTriggerClick = () => {
    setHovered(false);
    onOpen();
  };

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: { xs: 72, sm: 28 },
        right: { xs: 16, sm: 28 },
        zIndex: 1300,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        pointerEvents: "none",
      }}
    >
      {/* Floating Speech Bubble Callout (reveals smoothly on hover/focus) */}
      <Box
        aria-hidden={!hovered}
        sx={{
          position: "relative",
          mb: 1.5,
          mr: { xs: 0, sm: 0.4 },
          px: 1.8,
          py: 1.05,
          bgcolor: "#FFFFFF",
          borderRadius: "9999px",
          border: "1px solid rgba(20, 20, 19, 0.08)",
          boxShadow: "0 12px 32px rgba(20, 20, 19, 0.11)",
          display: "flex",
          alignItems: "center",
          gap: 1.2,
          maxWidth: { xs: "calc(100vw - 32px)", sm: 268 },
          opacity: hovered ? 1 : 0,
          transform: hovered ? "translateY(0) scale(1)" : "translateY(10px) scale(0.92)",
          transformOrigin: "bottom right",
          transition: "opacity 0.26s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)",
          "&::after": {
            content: '""',
            position: "absolute",
            bottom: -6,
            right: { xs: 20, sm: 88 },
            width: 12,
            height: 12,
            bgcolor: "#FFFFFF",
            borderRight: "1px solid rgba(20, 20, 19, 0.08)",
            borderBottom: "1px solid rgba(20, 20, 19, 0.08)",
            transform: "rotate(45deg)",
          },
        }}
      >
        <MiniRobotBadge />
        <Typography
          variant="caption"
          sx={{
            color: "#4B4842",
            fontWeight: 500,
            fontSize: "0.78rem",
            lineHeight: 1.25,
            pr: 0.4,
          }}
        >
          {bubblePrompt}
        </Typography>
      </Box>

      {/* Trigger Anchor + Corner Accent Ticks */}
      <Box sx={{ position: "relative", pointerEvents: "auto" }}>
        {/* Decorative top-left coral ticks shown on hover */}
        <Box
          aria-hidden="true"
          sx={{
            position: "absolute",
            top: -15,
            left: -14,
            pointerEvents: "none",
            opacity: hovered ? 1 : 0,
            transform: hovered ? "scale(1) translate(0, 0)" : "scale(0.65) translate(6px, 6px)",
            transition: "all 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <Box
            sx={{
              width: 11,
              height: 3.5,
              borderRadius: "9999px",
              bgcolor: "#FF5A1F",
              transform: "rotate(28deg) translate(-3px, 8px)",
            }}
          />
          <Box
            sx={{
              width: 10,
              height: 3.5,
              borderRadius: "9999px",
              bgcolor: "#FF5A1F",
              transform: "rotate(66deg) translate(-2px, -6px)",
            }}
          />
        </Box>

        {/* Morphing Interactive Pill Trigger */}
        <ButtonBase
          aria-label="AI Assistant"
          onClick={handleTriggerClick}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          sx={{
            height: 52,
            width: hovered ? { xs: 228, sm: 244 } : 52,
            borderRadius: "9999px",
            bgcolor: hovered ? "#FFFFFF" : "#141413",
            border: hovered
              ? "1.5px solid rgba(255, 255, 255, 0.96)"
              : "1px solid rgba(255, 255, 255, 0.16)",
            boxShadow: hovered
              ? "0 10px 28px rgba(255, 107, 26, 0.32), 0 8px 24px rgba(20, 20, 19, 0.14)"
              : undefined,
            animation: hovered ? "none" : `${orbPulse} 2.8s ease-in-out infinite`,
            display: "flex",
            alignItems: "center",
            justifyContent: hovered ? "space-between" : "center",
            px: hovered ? 1.15 : 0,
            pl: hovered ? 1.8 : 0,
            overflow: "hidden",
            whiteSpace: "nowrap",
            transition:
              "width 0.36s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.25s ease, box-shadow 0.3s ease, padding 0.3s ease",
            "&:active": {
              transform: "scale(0.97)",
            },
          }}
        >
          {/* Left dual-sparkle icon */}
          <DualSparkleIcon expanded={hovered} />

          {/* Expanding Divider, Title & Circular Arrow */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.35,
              opacity: hovered ? 1 : 0,
              maxWidth: hovered ? 190 : 0,
              ml: hovered ? 1.2 : 0,
              overflow: "hidden",
              transition: "opacity 0.22s ease, max-width 0.32s ease, margin-left 0.3s ease",
            }}
          >
            <Box
              component="span"
              sx={{
                width: "1px",
                height: 20,
                bgcolor: "#DFDCD3",
                flexShrink: 0,
              }}
            />

            <Typography
              component="span"
              sx={{
                fontFamily: '"Outfit", sans-serif',
                fontWeight: 700,
                fontSize: "0.98rem",
                letterSpacing: "-0.02em",
                color: "#141413",
              }}
            >
              AI Assistant
            </Typography>

            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                bgcolor: "#141413",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                transition: "transform 0.2s ease, background-color 0.2s ease",
                ".MuiButtonBase-root:hover &": {
                  transform: "translateX(1px)",
                },
              }}
            >
              <ArrowForwardIcon sx={{ fontSize: 18 }} />
            </Box>
          </Box>
        </ButtonBase>
      </Box>
    </Box>
  );
}

export default AIAssistantFab;
