import { useEffect, useState } from "react";
import { Box, Typography, keyframes } from "@mui/material";
import type { AIStreamStatus } from "../types";

const dotBounce = keyframes`
  0%, 80%, 100% {
    transform: translateY(0) scale(0.78);
    opacity: 0.35;
  }
  40% {
    transform: translateY(-2.5px) scale(1);
    opacity: 1;
  }
`;

const shimmerSweep = keyframes`
  0% {
    background-position: 180% center;
  }
  100% {
    background-position: -180% center;
  }
`;

interface AIThinkingIndicatorProps {
  status: AIStreamStatus | null;
}

/** Sleek single-line reasoning indicator with pulsing wave dots, sweeping shimmer text, and subtle timer. */
export function AIThinkingIndicator({ status }: AIThinkingIndicatorProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 200);
    return () => window.clearInterval(timer);
  }, []);

  const label = status?.label || "Thinking...";
  const showElapsed = elapsedMs >= 600;
  const elapsedLabel = `${(elapsedMs / 1000).toFixed(1)}s`;

  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1.15,
        py: 0.25,
        minWidth: 0,
      }}
    >
      {/* 3 Breathing Coral-to-Ink Dots */}
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.45, flexShrink: 0 }}>
        {[0, 0.16, 0.32].map((delay, idx) => (
          <Box
            key={idx}
            component="span"
            sx={{
              width: 5,
              height: 5,
              borderRadius: "50%",
              bgcolor: idx === 0 ? "#F0522A" : "#141413",
              animation: `${dotBounce} 1.2s ease-in-out ${delay}s infinite`,
            }}
          />
        ))}
      </Box>

      {/* Shimmering Non-Italic Stage Label */}
      <Typography
        component="span"
        variant="body2"
        sx={{
          fontSize: "0.82rem",
          fontWeight: 600,
          lineHeight: 1.35,
          letterSpacing: "-0.01em",
          backgroundImage:
            "linear-gradient(90deg, #57534E 0%, #141413 42%, #F0522A 50%, #141413 58%, #57534E 100%)",
          backgroundSize: "220% 100%",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          animation: `${shimmerSweep} 2.4s ease-in-out infinite`,
        }}
      >
        {label}
      </Typography>

      {/* Subtle Monospace Elapsed Timer */}
      {showElapsed && (
        <Typography
          component="span"
          variant="caption"
          sx={{
            fontSize: "0.7rem",
            fontWeight: 600,
            color: "#8E8A82",
            fontVariantNumeric: "tabular-nums",
            flexShrink: 0,
          }}
        >
          {elapsedLabel}
        </Typography>
      )}
    </Box>
  );
}
