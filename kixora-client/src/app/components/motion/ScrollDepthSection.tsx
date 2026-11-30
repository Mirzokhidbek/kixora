import { useEffect, useRef, type ReactNode } from "react";
import { Box, type SxProps, type Theme } from "@mui/material";

interface ScrollDepthSectionProps {
  children: ReactNode;
  depth?: number;
  tiltDeg?: number;
  delayMs?: number;
  sx?: SxProps<Theme>;
}

interface ScrollEntry {
  outer: HTMLDivElement;
  inner: HTMLDivElement;
  depth: number;
  tiltDeg: number;
  lastKey: string;
}

const activeEntries = new Set<ScrollEntry>();
let sharedRafId = 0;
let listenersBound = false;

function flushScrollTransforms() {
  sharedRafId = 0;
  const vh = window.innerHeight || 900;
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const docHeight = document.documentElement.scrollHeight || vh;
  const remainingBottom = Math.max(0, docHeight - (scrollY + vh));
  const bottomDamping = Math.min(1, remainingBottom / (vh * 0.22));
  const topDamping = Math.min(1, scrollY / (vh * 0.14));

  activeEntries.forEach((entry) => {
    const rect = entry.outer.getBoundingClientRect();

    // Skip heavy updates when completely outside generous viewport buffer
    if (rect.bottom < -vh * 0.35 || rect.top > vh * 1.35) {
      const farSign = rect.top > vh ? 1 : -1;
      const farKey = `far:${farSign}`;
      if (entry.lastKey !== farKey) {
        const ty = farSign * entry.depth;
        const rx = farSign * entry.tiltDeg;
        entry.inner.style.transform = `perspective(1400px) translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(0.972)`;
        entry.inner.style.opacity = "0.94";
        entry.lastKey = farKey;
      }
      return;
    }

    const center = rect.top + Math.min(rect.height, vh * 0.8) * 0.45;
    const raw = (center - vh * 0.52) / (vh * 0.68);
    const clamped = Math.max(-1, Math.min(1, raw));
    const strength = Math.abs(clamped) < 0.28 ? 0 : (Math.abs(clamped) - 0.28) / 0.72;
    let signed = Math.sign(clamped) * strength;

    // Smoothly damp sections near top rest (Hero) or bottom rest (Footer/bottom banner) to flat 0
    if (signed < 0 && rect.top >= -8 && rect.top < vh * 0.4) {
      signed *= topDamping;
    } else if (remainingBottom < vh * 0.22 && rect.bottom > 40) {
      signed *= bottomDamping;
    }

    if (Math.abs(signed) < 0.008) {
      if (entry.lastKey !== "settled") {
        entry.inner.style.transform = "none";
        entry.inner.style.opacity = "1";
        entry.lastKey = "settled";
      }
      return;
    }

    const ty = signed * entry.depth;
    const rx = signed * entry.tiltDeg;
    const scale = 1 - Math.abs(signed) * 0.026;
    const opacity = 1 - Math.abs(signed) * 0.05;
    const key = `${ty.toFixed(1)}|${rx.toFixed(2)}|${scale.toFixed(4)}`;

    if (entry.lastKey !== key) {
      entry.inner.style.transform = `perspective(1400px) translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      entry.inner.style.opacity = opacity.toFixed(3);
      entry.lastKey = key;
    }
  });
}

function scheduleGlobalFlush() {
  if (!sharedRafId) {
    sharedRafId = window.requestAnimationFrame(flushScrollTransforms);
  }
}

function bindGlobalScrollListeners() {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;
  window.addEventListener("scroll", scheduleGlobalFlush, { passive: true });
  window.addEventListener("resize", scheduleGlobalFlush, { passive: true });
}

function maybeUnbindGlobalScrollListeners() {
  if (!listenersBound || activeEntries.size > 0 || typeof window === "undefined") return;
  if (sharedRafId) {
    window.cancelAnimationFrame(sharedRafId);
    sharedRafId = 0;
  }
  window.removeEventListener("scroll", scheduleGlobalFlush);
  window.removeEventListener("resize", scheduleGlobalFlush);
  listenersBound = false;
}

/**
 * Adds smooth scroll-linked 3D perspective depth (`rotateX`, `translateY`, `scale`) as a section
 * enters/leaves the viewport. Measures an un-transformed outer box and shares a single passive scroll
 * rAF dispatcher across sections to avoid layout feedback loops and scroll stutter.
 */
export function ScrollDepthSection({
  children,
  depth = 18,
  tiltDeg = 3.6,
  delayMs: _delayMs = 0,
  sx,
}: ScrollDepthSectionProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || typeof window === "undefined") return;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      inner.style.transform = "none";
      inner.style.opacity = "1";
      return;
    }

    const entry: ScrollEntry = { outer, inner, depth, tiltDeg, lastKey: "" };
    activeEntries.add(entry);
    bindGlobalScrollListeners();
    scheduleGlobalFlush();

    return () => {
      activeEntries.delete(entry);
      maybeUnbindGlobalScrollListeners();
    };
  }, [depth, tiltDeg]);

  return (
    <Box ref={outerRef} sx={sx}>
      <Box ref={innerRef} className="kx-scroll-3d">
        {children}
      </Box>
    </Box>
  );
}
