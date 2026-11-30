import { useEffect, useRef } from "react";

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, textarea, select, label, [data-cursor="interactive"]';

/**
 * Smooth GPU-composited cursor-following circle + micro center dot for fine desktop pointers.
 * Expands and highlights on interactive controls while auto-pausing rAF when stationary.
 */
export function CursorFollower() {
  const ringLayerRef = useRef<HTMLDivElement | null>(null);
  const dotLayerRef = useRef<HTMLDivElement | null>(null);
  const ringVisualRef = useRef<HTMLDivElement | null>(null);
  const dotVisualRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isFinePointer =
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(pointer: fine)").matches;

    if (prefersReduced || !isFinePointer) return;

    const ringLayer = ringLayerRef.current;
    const dotLayer = dotLayerRef.current;
    const ringVisual = ringVisualRef.current;
    const dotVisual = dotVisualRef.current;
    if (!ringLayer || !dotLayer || !ringVisual || !dotVisual) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let ringX = targetX;
    let ringY = targetY;
    let dotX = targetX;
    let dotY = targetY;
    let visible = false;
    let lastInteractive = "default";
    let rafId = 0;

    const setOpacity = (nextVisible: boolean) => {
      if (visible === nextVisible) return;
      visible = nextVisible;
      const value = nextVisible ? "1" : "0";
      ringLayer.style.opacity = value;
      dotLayer.style.opacity = value;
    };

    const tick = () => {
      rafId = 0;
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      dotX += (targetX - dotX) * 0.55;
      dotY += (targetY - dotY) * 0.55;

      const settled =
        Math.abs(targetX - ringX) < 0.2 &&
        Math.abs(targetY - ringY) < 0.2 &&
        Math.abs(targetX - dotX) < 0.2 &&
        Math.abs(targetY - dotY) < 0.2;

      if (settled) {
        ringX = targetX;
        ringY = targetY;
        dotX = targetX;
        dotY = targetY;
      }

      ringLayer.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;
      dotLayer.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0)`;

      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        ringX = targetX;
        ringY = targetY;
        dotX = targetX;
        dotY = targetY;
        setOpacity(true);
      }

      const nextInteractive =
        e.target instanceof Element && e.target.closest(INTERACTIVE_SELECTOR)
          ? "interactive"
          : "default";

      if (nextInteractive !== lastInteractive) {
        lastInteractive = nextInteractive;
        ringVisual.setAttribute("data-state", nextInteractive);
        dotVisual.setAttribute("data-state", nextInteractive);
      }

      scheduleTick();
    };

    const handleMouseDown = () => {
      ringVisual.setAttribute("data-pressed", "true");
      dotVisual.setAttribute("data-pressed", "true");
    };

    const handleMouseUp = () => {
      ringVisual.setAttribute("data-pressed", "false");
      dotVisual.setAttribute("data-pressed", "false");
    };

    const handleMouseLeave = () => {
      setOpacity(false);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mousedown", handleMouseDown, { passive: true });
    window.addEventListener("mouseup", handleMouseUp, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave, { passive: true });
    window.addEventListener("blur", handleMouseLeave, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mouseleave", handleMouseLeave);
      window.removeEventListener("blur", handleMouseLeave);
    };
  }, []);

  return (
    <>
      <div
        ref={ringLayerRef}
        className="kx-cursor-layer"
        aria-hidden="true"
        style={{ opacity: 0 }}
      >
        <div ref={ringVisualRef} className="kx-cursor-ring" data-state="default" data-pressed="false" />
      </div>
      <div
        ref={dotLayerRef}
        className="kx-cursor-layer"
        aria-hidden="true"
        style={{ opacity: 0 }}
      >
        <div ref={dotVisualRef} className="kx-cursor-dot" data-state="default" data-pressed="false" />
      </div>
    </>
  );
}
