import { useEffect, useRef, type ReactNode } from "react";
import { Box, type SxProps, type Theme } from "@mui/material";

interface HoverTilt3DProps {
  children: ReactNode;
  maxTilt?: number;
  lift?: number;
  glare?: boolean;
  borderRadius?: string | number;
  className?: string;
  sx?: SxProps<Theme>;
}

/**
 * Interactive 3D magnetic cursor-tilt container with soft radial specular sheen and spring reset.
 * Coalesces pointer updates to animation frames and only promotes `will-change` while hovered.
 */
export function HoverTilt3D({
  children,
  maxTilt = 7,
  lift = 1.022,
  glare = true,
  borderRadius = "20px",
  className,
  sx,
}: HoverTilt3DProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const coordsRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    coordsRef.current = { x: e.clientX, y: e.clientY };
    if (rafRef.current) return;

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const node = boxRef.current;
      const pt = coordsRef.current;
      if (!node || !pt) return;

      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (pt.x - rect.left) / rect.width;
      const py = (pt.y - rect.top) / rect.height;

      const rotY = (px - 0.5) * maxTilt * 2;
      const rotX = (0.5 - py) * maxTilt * 2;

      node.style.willChange = "transform";
      node.style.transition = "transform 0.08s ease-out";
      node.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(${lift}, ${lift}, ${lift})`;

      if (glare && glareRef.current) {
        glareRef.current.style.opacity = "1";
        glareRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255, 255, 255, 0.28) 0%, rgba(240, 82, 42, 0.06) 35%, transparent 65%)`;
      }
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const node = boxRef.current;
    if (node) {
      node.style.transition = "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)";
      node.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)";
      node.style.willChange = "auto";
    }
    if (glare && glareRef.current) {
      glareRef.current.style.opacity = "0";
    }
  };

  return (
    <Box
      ref={boxRef}
      className={className}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      sx={[
        {
          position: "relative",
          borderRadius,
          height: "100%",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
      {glare && (
        <Box
          ref={glareRef}
          aria-hidden="true"
          sx={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            opacity: 0,
            transition: "opacity 0.25s ease",
            zIndex: 5,
          }}
        />
      )}
    </Box>
  );
}
